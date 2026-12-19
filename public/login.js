const ADMIN_LOGIN = 'posuok';
const ADMIN_PASSWORD = 'posuokp';

const loginForm = document.getElementById('loginForm');
const errorMessage = document.getElementById('errorMessage');

loginForm.addEventListener('submit', function(event) {
    event.preventDefault();

    const username = document.getElementById('username').value.trim().toLowerCase();
    const password = document.getElementById('password').value.trim();

    if (!username || !password) {
        errorMessage.textContent = 'Заполните все поля!';
        errorMessage.style.color = '#e74c3c';
        return;
    }

    let role;

    if (username === ADMIN_LOGIN) {
        if (password !== ADMIN_PASSWORD) {
            errorMessage.textContent = 'Неверный пароль администратора!';
            errorMessage.style.color = '#e74c3c';
            return;
        }
        role = 'admin';
    } else {
        role = 'user';
    }

    sessionStorage.setItem('loggedInUser', username);
    sessionStorage.setItem('userRole', role);

    errorMessage.textContent = role === 'admin'
        ? 'Вход администратора. Перенаправление...'
        : 'Вход выполнен. Перенаправление...';
    errorMessage.style.color = '#16a085';

    setTimeout(() => {
        window.location.href = 'index.html';
    }, 800);
});