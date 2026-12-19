const SUPABASE_URL = 'https://lqicokdqaloyburglpzk.supabase.co';
const SUPABASE_ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImxxaWNva2RxYWxveWJ1cmdscHprIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTI3NTYxOTcsImV4cCI6MjEwODMzMjE5N30.FaGi9heq7HCOC8m1M2aogL3UbE2scDdXVNU9eTgpWWw';

const supabaseClient = supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

const tableBody = document.getElementById('tableBody');
const tableHeaders = document.querySelectorAll('#dataTable th');
const tableHint = document.getElementById('tableHint');
const tableActions = document.getElementById('tableActions');
const addRowBtn = document.getElementById('addRowBtn');

let currentSort = { key: null, direction: 'asc' };
let flatData = [];

async function loadData() {
    const { data, error } = await supabaseClient
        .from('glass_data')
        .select('*')
        .order('id', { ascending: true });

    if (error) {
        console.error('Ошибка загрузки:', error);
        if (tableHint) tableHint.textContent = 'Ошибка загрузки данных. Проверьте подключение.';
        return;
    }

    flatData = data.map(item => ({
        id: item.id,
        refractiveIndex: item.refractive_index,
        abbeNumber: item.abbe_number,
        transmittance: item.transmittance,
        tklr: item.tklr
    }));

    if (currentSort.key && currentSort.key !== 'rowNumber') {
        applySort(currentSort.key, currentSort.direction);
    } else {
        renderTable(flatData);
        updateCharts();
    }
}

function parseValue(input) {
    input = input.trim();
    const num = parseFloat(input.replace(',', '.'));
    return isNaN(num) ? null : num;
}

function renderTable(data) {
    if (!tableBody) return;
    tableBody.innerHTML = '';

    const isAdmin = window.USER_ROLE === 'admin';
    const cellClass = isAdmin ? 'editable' : 'readonly';

    data.forEach((row, displayIndex) => {
        const tr = document.createElement('tr');

        const deleteBtn = isAdmin
            ? `<button class="delete-btn" data-id="${row.id}" title="Удалить">×</button>`
            : '';

        tr.innerHTML = `
            <td class="row-number">
                <span class="row-num-text">${displayIndex + 1}</span>
                ${deleteBtn}
            </td>
            <td class="${cellClass}" data-field="refractiveIndex" data-id="${row.id}">${row.refractiveIndex}</td>
            <td class="${cellClass}" data-field="abbeNumber" data-id="${row.id}">${row.abbeNumber}</td>
            <td class="${cellClass}" data-field="transmittance" data-id="${row.id}">${row.transmittance}</td>
            <td class="${cellClass}" data-field="tklr" data-id="${row.id}">${row.tklr}</td>
        `;
        tableBody.appendChild(tr);
    });

    if (isAdmin) {
        if (tableHint) {
            tableHint.textContent = 'Кликните по заголовку для сортировки. Двойной клик по значению — редактировать. Наведите на номер — появится кнопка удаления.';
        }
        if (tableActions) tableActions.classList.remove('hidden');
        attachEditHandlers();
        attachDeleteHandlers();
    } else {
        if (tableHint) {
            tableHint.textContent = 'Кликните по заголовку для сортировки. Редактирование доступно только администратору.';
        }
        if (tableActions) tableActions.classList.add('hidden');
    }
}

function attachEditHandlers() {
    const cells = document.querySelectorAll('#dataTable td.editable');

    cells.forEach(cell => {
        cell.addEventListener('dblclick', function() {
            if (this.isContentEditable) return;

            this.contentEditable = 'true';
            this.focus();

            const range = document.createRange();
            range.selectNodeContents(this);
            const sel = window.getSelection();
            sel.removeAllRanges();
            sel.addRange(range);
        });

        cell.addEventListener('keypress', function(e) {
            const charCode = e.which ? e.which : e.keyCode;
            if (charCode !== 8 && charCode !== 46 && charCode !== 44 && (charCode < 48 || charCode > 57)) {
                e.preventDefault(); 
            }
        });

        cell.addEventListener('focus', function() {
            this.style.backgroundColor = '#fff9c4';
            this.style.outline = '2px solid #16a085';
        });

        cell.addEventListener('blur', async function() {
            this.style.backgroundColor = '';
            this.style.outline = '';
            this.contentEditable = 'false';

            const id = parseInt(this.dataset.id);
            const field = this.dataset.field;
            const row = flatData.find(r => r.id === id);
            if (!row) return;

            const rawValue = this.textContent.trim();

            if (rawValue === '') {
                alert('Ошибка: Поле не может быть пустым. Введите число.');
                this.textContent = row[field];
                return;
            }

            const parsed = parseFloat(rawValue.replace(',', '.'));
            if (isNaN(parsed)) {
                alert('Ошибка: Необходимо ввести числовое значение.');
                this.textContent = row[field];
                return;
            }

            if (parsed < 0) {
                alert('Ошибка: Значение не может быть отрицательным.');
                this.textContent = row[field];
                return;
            }

            const dbField =
                field === 'refractiveIndex' ? 'refractive_index' :
                field === 'abbeNumber' ? 'abbe_number' :
                field;

            const { error } = await supabaseClient
                .from('glass_data')
                .update({ [dbField]: parsed })
                .eq('id', id);

            if (error) {
                console.error('Ошибка обновления:', error);
                alert('Не удалось сохранить изменения в базе данных.');
                this.textContent = row[field];
            }
        });

        cell.addEventListener('keydown', function(e) {
            if (e.key === 'Enter') {
                e.preventDefault();
                this.blur();
            }
            if (e.key === 'Escape') {
                const id = parseInt(this.dataset.id);
                const field = this.dataset.field;
                const row = flatData.find(r => r.id === id);
                this.textContent = row[field];
                this.blur();
            }
        });
    });
}

function attachDeleteHandlers() {
    const buttons = document.querySelectorAll('.row-number .delete-btn');
    buttons.forEach(btn => {
        btn.addEventListener('click', async function(e) {
            e.stopPropagation();

            const id = parseInt(this.dataset.id);
            if (!confirm('Удалить эту запись?')) return;

            const { error } = await supabaseClient
                .from('glass_data')
                .delete()
                .eq('id', id);

            if (error) {
                console.error('Ошибка удаления:', error);
                alert('Не удалось удалить запись.');
            }
        });
    });
}

function attachAddHandler() {
    if (!addRowBtn) return;
    addRowBtn.addEventListener('click', async function() {
        const { error } = await supabaseClient
            .from('glass_data')
            .insert([{
                refractive_index: 1.50,
                abbe_number: 50,
                transmittance: 0.95,
                tklr: 0.8
            }]);

        if (error) {
            console.error('Ошибка добавления:', error);
            alert('Не удалось добавить запись.');
        }
    });
}

function applySort(key, direction) {
    const sorted = [...flatData].sort((a, b) => {
        const valA = a[key];
        const valB = b[key];
        return direction === 'asc' ? valA - valB : valB - valA;
    });
    renderTable(sorted);
    updateSortIcons(key, direction);
    updateCharts();
}

function sortTable(key, type, keepDirection) {
    if (key === 'rowNumber') return;

    if (keepDirection === true) {
        currentSort.key = key;
    } else {
        if (currentSort.key === key) {
            currentSort.direction = currentSort.direction === 'asc' ? 'desc' : 'asc';
        } else {
            currentSort.key = key;
            currentSort.direction = 'asc';
        }
    }

    applySort(currentSort.key, currentSort.direction);
}

function updateSortIcons(activeKey, direction) {
    tableHeaders.forEach(th => {
        th.classList.remove('sort-asc', 'sort-desc');
        if (th.dataset.key === activeKey) {
            th.classList.add(direction === 'asc' ? 'sort-asc' : 'sort-desc');
        }
    });
}

tableHeaders.forEach(th => {
    th.addEventListener('click', () => {
        sortTable(th.dataset.key, th.dataset.type);
    });
});

attachAddHandler();

supabaseClient
    .channel('glass_data_changes')
    .on('postgres_changes', { event: '*', schema: 'public', table: 'glass_data' }, (payload) => {
        console.log('Изменение в БД:', payload);
        loadData();
    })
    .subscribe();

loadData();

const ctxRefractive = document.getElementById('chartRefractive').getContext('2d');
window.chartRefractive = new Chart(ctxRefractive, {
    type: 'line',
    data: {
        labels: [],
        datasets: [{
            label: 'Показатель преломления (n_d)',
            data: [],
            borderColor: 'rgba(22, 160, 133, 1)',
            backgroundColor: 'rgba(22, 160, 133, 0.15)',
            borderWidth: 2,
            tension: 0.3,
            fill: true,
            pointRadius: 4,
            pointBackgroundColor: 'rgba(22, 160, 133, 1)'
        }]
    },
    options: {
        responsive: true,
        maintainAspectRatio: false,
        scales: { y: { beginAtZero: false } },
        plugins: { title: { display: true, text: 'Показатель преломления' } }
    }
});

const ctxAbbe = document.getElementById('chartAbbe').getContext('2d');
window.chartAbbe = new Chart(ctxAbbe, {
    type: 'line',
    data: {
        labels: [],
        datasets: [{
            label: 'Число Аббе (V_d)',
            data: [],
            borderColor: 'rgba(155, 89, 182, 1)',
            backgroundColor: 'rgba(155, 89, 182, 0.15)',
            borderWidth: 2,
            tension: 0.3,
            fill: true,
            pointRadius: 4,
            pointBackgroundColor: 'rgba(155, 89, 182, 1)'
        }]
    },
    options: {
        responsive: true,
        maintainAspectRatio: false,
        scales: { y: { beginAtZero: false } },
        plugins: { title: { display: true, text: 'Число Аббе' } }
    }
});

const ctxTransmittance = document.getElementById('chartTransmittance').getContext('2d');
window.chartTransmittance = new Chart(ctxTransmittance, {
    type: 'line',
    data: {
        labels: [],
        datasets: [{
            label: 'Коэффициент пропускания',
            data: [],
            borderColor: 'rgba(230, 126, 34, 1)',
            backgroundColor: 'rgba(230, 126, 34, 0.15)',
            borderWidth: 2,
            tension: 0.3,
            fill: true,
            pointRadius: 4,
            pointBackgroundColor: 'rgba(230, 126, 34, 1)'
        }]
    },
    options: {
        responsive: true,
        maintainAspectRatio: false,
        scales: { y: { beginAtZero: false } },
        plugins: { title: { display: true, text: 'Коэффициент пропускания' } }
    }
});

const ctxTklr = document.getElementById('chartTklr').getContext('2d');
window.chartTklr = new Chart(ctxTklr, {
    type: 'line',
    data: {
        labels: [],
        datasets: [{
            label: 'ТКЛР (×10⁻⁵ 1/К)',
            data: [],
            borderColor: 'rgba(231, 76, 60, 1)',
            backgroundColor: 'rgba(231, 76, 60, 0.15)',
            borderWidth: 2,
            tension: 0.3,
            fill: true,
            pointRadius: 4,
            pointBackgroundColor: 'rgba(231, 76, 60, 1)'
        }]
    },
    options: {
        responsive: true,
        maintainAspectRatio: false,
        scales: { y: { beginAtZero: false } },
        plugins: { title: { display: true, text: 'ТКЛР (×10⁻⁵ 1/К)' } }
    }
});

function updateCharts() {
    const refractiveValues = flatData.map(d => d.refractiveIndex);
    const abbeValues = flatData.map(d => d.abbeNumber);
    const transValues = flatData.map(d => d.transmittance);
    const tklrValues = flatData.map(d => d.tklr);

    if (window.chartRefractive) {
        window.chartRefractive.data.labels = refractiveValues.map((_, i) => i + 1);
        window.chartRefractive.data.datasets[0].data = refractiveValues;
        window.chartRefractive.update();
    }
    if (window.chartAbbe) {
        window.chartAbbe.data.labels = abbeValues.map((_, i) => i + 1);
        window.chartAbbe.data.datasets[0].data = abbeValues;
        window.chartAbbe.update();
    }
    if (window.chartTransmittance) {
        window.chartTransmittance.data.labels = transValues.map((_, i) => i + 1);
        window.chartTransmittance.data.datasets[0].data = transValues;
        window.chartTransmittance.update();
    }
    if (window.chartTklr) {
        window.chartTklr.data.labels = tklrValues.map((_, i) => i + 1);
        window.chartTklr.data.datasets[0].data = tklrValues;
        window.chartTklr.update();
    }
}