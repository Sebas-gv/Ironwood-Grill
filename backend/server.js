import express from 'express';
import path from 'path';
import crypto from 'crypto';
import fs from 'fs';
import nodemailer from 'nodemailer';
import connectDB from './config/db.js';

// Connect to the database
await connectDB();

const app = express();
const PORT = 3000;

app.use(express.json());

const publicPath = path.join(import.meta.dirname, '../frontend/public');
const viewsPath = path.join(import.meta.dirname, '../frontend/views');
const usersFile = path.join(import.meta.dirname, 'users.json');

app.use(express.static(publicPath));

// ---------- USERS ----------
function getUsers() {
    return JSON.parse(fs.readFileSync(usersFile, 'utf8'));
}

function saveUsers(users) {
    fs.writeFileSync(usersFile, JSON.stringify(users, null, 2));
}

// ---------- HASH ----------
function hashPassword(password, salt) {
    return crypto.pbkdf2Sync(password, salt, 10, 64, 'sha512').toString('hex');
}

function generateSalt(length) {
    return crypto.randomBytes(length).toString('hex');
}

// ---------- EMAIL ----------


// ---------- SESIOn (IN MEMORY - FOR NOW) ----------
const sessions = new Map(); // token -> { username, email, role, loginAs }

function getCookie(req, name) {
    const cookies = req.headers.cookie || '';
    const match = cookies.split('; ').find(c => c.startsWith(name + '='));
    return match ? match.split('=')[1] : null;
}

function requireLogin(req, res, next) {
    const user = sessions.get(getCookie(req, 'sid'));
    if (!user) return res.redirect('/login');
    req.user = user;
    next();
}

// ---------- ACCESS LEVELS ----------
 // TO DO
//
function requireRole(...allowedRoles) {
    return (req, res, next) => {
        if (!allowedRoles.includes(req.user.role)) {
            return res.status(403).json({ message: 'Forbidden' });
        }
        next();
    };
}

// ---------- PAGES ----------
// If we have a sesion go directly to index
function redirectIfLoggedIn(req, res, next) {
    if (sessions.has(getCookie(req, 'sid'))) return res.redirect('/');
    next();
}

app.get('/', requireLogin, (req, res) => {
    res.sendFile(path.join(viewsPath, 'index.html'));
});

app.get('/login', redirectIfLoggedIn, (req, res) => {
    res.sendFile(path.join(viewsPath, 'login.html'));
});

app.get('/register', redirectIfLoggedIn, (req, res) => {
    res.sendFile(path.join(viewsPath, 'register.html'));
});

// ---------- API ----------
// D
app.get('/api/me', requireLogin, (req, res) => {
    const { username, email, role, loginAs } = req.user;
    res.json({ username, email, role, loginAs });
});

// ---------- REGISTER ----------
app.post('/register', async (req, res) => {

    const { username, email, password } = req.body;

    if (!username || !email || !password) {
        return res.status(400).json({ message: 'Missing fields' });
    }

    const users = getUsers();

    const existingUser = users.find(user =>
        user.username === username || user.email === email
    );

    if (existingUser) {
        return res.status(409).json({ message: 'User already exists' });
    }

    const salt = generateSalt(16);
    const hashedPassword = hashPassword(password, salt);

    // The rol start with user it change manually after
    users.push({ username, email, role: 'user', salt, hashedPassword });
    saveUsers(users);

    await sendWelcomeEmail(username, email);

    res.status(201).json({ message: 'User registered successfully!' });
});

// ---------- LOGIN ----------
app.post('/login', (req, res) => {

    const { email, password, loginAs } = req.body;

    const user = getUsers().find(u => u.email === email);

    if (!user || hashPassword(String(password), user.salt) !== user.hashedPassword) {
        return res.status(401).json({ message: 'Invalid email or password' });
    }

    const chosen = loginAs === 'staff' ? 'staff' : 'customer';

    const token = crypto.randomBytes(32).toString('hex');
    sessions.set(token, {
        username: user.username,
        email: user.email,
        role: user.role,
        loginAs: chosen
    });

    res.setHeader('Set-Cookie', `sid=${token}; HttpOnly; SameSite=Strict; Path=/`);
    res.json({ message: 'Login successful!' });
});

// ---------- LOGOUT ----------
app.post('/logout', (req, res) => {
    sessions.delete(getCookie(req, 'sid'));
    res.setHeader('Set-Cookie', 'sid=; HttpOnly; Path=/; Max-Age=0');
    res.json({ message: 'Logged out' });
});

// ---------- START ----------
app.listen(PORT, () => {
    console.log(`Server is running on port ${PORT}`);
});
