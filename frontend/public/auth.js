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
        // The button that was clicked: "customer" or "staff"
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
            window.location.href = data.redirect || '/';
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

// ---------- FORGOT PASSWORD ----------
if ($('forgotPasswordForm')) {
    $('forgotPasswordForm').addEventListener('submit', async (event) => {
        event.preventDefault();
        message.textContent = '';

        const email = $('email').value.trim();
        const submitButton = $('forgotPasswordForm').querySelector('button[type="submit"]');
        if (submitButton.disabled) return;

        // Validate the email address
        if (!/^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/.test(email)) {
            message.textContent = 'Please enter a valid email address.';
            return;
        }

        // Prevent multiple submissions
        submitButton.disabled = true;
        submitButton.textContent = 'Sending...';

        try {
            const { ok, data } = await postJSON('/api/forgot-password', { email });

            message.textContent = data.message;

            if (ok) {
                $('forgotPasswordForm').reset();
            }

        } catch (error) {
            console.error('Password reset request error:', error);
            message.textContent = 'Something went wrong. Please try again.';

        } finally {
            submitButton.disabled = false;
            submitButton.textContent = 'Send Reset Link';
        }
    });
}

// ---------- RESET PASSWORD ----------
if ($('resetPasswordForm')) {
    const form = $('resetPasswordForm');
    const submitButton = form.querySelector('button[type="submit"]');

    // Retrieve the token from the URL
    const params = new URLSearchParams(window.location.search);
    const token = params.get('token');

    // Remove the token from the visible URL
    window.history.replaceState(null, '', window.location.pathname);

    const requirementLabels = {
        length: ['lengthRequirement', '8-128 characters'],
        uppercase: ['uppercaseRequirement', 'At least one uppercase letter'],
        symbol: ['symbolRequirement', 'At least one symbol']
    };

    const checkPasswordRequirements = (password) => ({
        length: password.length >= 8 && password.length <= 128,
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

    $('newPassword').addEventListener('input', (event) => {
        renderRequirements(event.target.value);
    });

    // Validate the reset token
    if (!token || !/^[a-f0-9]{64}$/.test(token)) {
        message.textContent = 'Invalid reset link. Please request a new one.';
        submitButton.disabled = true;
    }

    form.addEventListener('submit', async (event) => {
        event.preventDefault();

        if (submitButton.disabled) return;

        message.textContent = '';

        const newPassword = $('newPassword').value;
        const confirmPassword = $('confirmPassword').value;

        // Validate password requirements
        if (!Object.values(checkPasswordRequirements(newPassword)).every(Boolean)) {
            message.textContent = 'Please meet all password requirements.';
            return;
        }

        // Check that both passwords match
        if (newPassword !== confirmPassword) {
            message.textContent = 'Passwords do not match.';
            return;
        }

        submitButton.disabled = true;
        submitButton.textContent = 'Resetting...';

        let resetSuccessful = false;

        try {
            const { ok, data } = await postJSON('/api/reset-password', {
                token,
                newPassword
            });

            message.textContent = data.message;

            if (ok) {
                resetSuccessful = true;
                form.reset();
                renderRequirements('');

                submitButton.textContent = 'Password Reset Successful';

                setTimeout(() => {
                    window.location.href = '/login';
                }, 2000);
            }

        } catch (error) {
            message.textContent = 'Something went wrong. Please try again.';

        } finally {
            if (!resetSuccessful) {
                submitButton.disabled = false;
                submitButton.textContent = 'Reset Password';
            }
        }
    });
}

// ---------- INDEX ----------
if ($('logoutButton')) {
    // The server already protects the page; here we only show the user data.
    fetch('/api/me')
        .then((res) => (res.ok ? res.json() : Promise.reject()))
        .then((user) => {
            if ($('welcome')) $('welcome').textContent = `Welcome, ${user.username}!`;
            if ($('loginAs')) $('loginAs').textContent = `Signed in as ${user.loginAs} (role: ${user.role}).`;
        })
        .catch(() => (window.location.href = '/login'));

    $('logoutButton').addEventListener('click', async () => {
        await fetch('/logout', { method: 'POST' });
        window.location.href = '/login';
    });
}
