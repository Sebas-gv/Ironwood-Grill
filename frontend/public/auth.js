// Un solo script para todas las páginas (login, register e index).
// Cada bloque solo se activa si el elemento existe en la página actual.

const $ = (id) => document.getElementById(id);
const message = $('message');

async function postJSON(url, body) {
    const response = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body)
    });
    return { ok: response.ok, data: await response.json() };
}

// ---------- LOGIN ----------
if ($('loginForm')) {
    $('loginForm').addEventListener('submit', async (event) => {
        event.preventDefault();
        message.textContent = '';

        const email = $('email').value.trim();
        const password = $('password').value;
        // El botón que se presionó: "customer" o "staff"
        const loginAs = event.submitter?.value || 'customer';

        if (!email || !password) {
            message.textContent = 'Please enter your email and password.';
            return;
        }

        try {
            const { ok, data } = await postJSON('/login', { email, password, loginAs });
            if (!ok) {
                message.textContent = data.message;
                return;
            }
            window.location.href = '/';
        } catch (error) {
            message.textContent = 'Something went wrong.';
            console.error(error);
        }
    });
}

// ---------- REGISTER ----------
if ($('registerForm')) {
    const requirementLabels = {
        length: ['lengthRequirement', 'At least 8 characters'],
        uppercase: ['uppercaseRequirement', 'At least one uppercase letter'],
        symbol: ['symbolRequirement', 'At least one symbol']
    };

    const checkPasswordRequirements = (password) => ({
        length: password.length >= 8,
        uppercase: /[A-Z]/.test(password),
        symbol: /[^a-zA-Z0-9]/.test(password)
    });

    const renderRequirements = (password) => {
        const result = checkPasswordRequirements(password);
        for (const [key, [id, text]] of Object.entries(requirementLabels)) {
            $(id).textContent = `${result[key] ? '✓' : '✗'} ${text}`;
            $(id).classList.toggle('ok', result[key]);
        }
    };

    $('password').addEventListener('input', (e) => renderRequirements(e.target.value));

    $('registerForm').addEventListener('submit', async (event) => {
        event.preventDefault();
        message.textContent = '';

        const username = $('username').value.trim();
        const email = $('email').value.trim();
        const password = $('password').value;

        if (!/^[\w .-]{3,30}$/.test(username)) {
            message.textContent = 'Username must be 3-30 characters.';
            return;
        }
        if (!/^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/.test(email)) {
            message.textContent = 'Please enter a valid email address.';
            return;
        }
        if (!Object.values(checkPasswordRequirements(password)).every(Boolean)) {
            message.textContent = 'Please meet all password requirements.';
            return;
        }

        try {
            const { ok, data } = await postJSON('/register', { username, email, password });
            message.textContent = data.message;

            if (ok) {
                $('registerForm').reset();
                renderRequirements('');
                setTimeout(() => (window.location.href = '/login'), 1200);
            }
        } catch (error) {
            console.error('Registration error:', error);
            message.textContent = 'Something went wrong. Please try again.';
        }
    });
}

// ---------- INDEX ----------
if ($('logoutButton')) {
    // El servidor ya protege la página; aquí solo mostramos los datos del usuario.
    fetch('/api/me')
        .then((res) => (res.ok ? res.json() : Promise.reject()))
        .then((user) => {
            $('welcome').textContent = `Welcome, ${user.username}!`;
            $('loginAs').textContent = `Signed in as ${user.loginAs}.`;
        })
        .catch(() => (window.location.href = '/login'));

    $('logoutButton').addEventListener('click', async () => {
        await fetch('/logout', { method: 'POST' });
        window.location.href = '/login';
    });
}
