import express from 'express';
import path from 'path';
import crypto from 'crypto';
import fs from 'fs';
import { sendWelcomeEmail } from './services/emailService.js';
import jwt from 'jsonwebtoken';
import connectDB from './config/db.js';
import { User, Product } from './models.js';

// Connect to the database
await connectDB();

const app = express();
const PORT = process.env.PORT || 3000;

app.use(express.json());

const publicPath = path.join(import.meta.dirname, '../frontend/public');
const viewsPath = path.join(import.meta.dirname, '../frontend/views');
//const usersFile = path.join(import.meta.dirname, 'users.json');

//app.use(express.static(publicPath));

// ---------- HELPERS ----------
function hashPassword(password, salt) {
    return crypto.pbkdf2Sync(password, salt, 210000, 64, 'sha512').toString('hex');
}

// Reads the token cookie and returns the user data, or null if invalid or expired
function getUser(req) {
    const cookie = (req.headers.cookie || '').split('; ').find(c => c.startsWith('token='));
    if (!cookie) return null;
    try {
        return jwt.verify(cookie.slice('token='.length), process.env.JWT_SECRET);
    } catch {
        return null;
    }
}

const isStaff = (role) => role === 'employee' || role === 'admin';

// ---------- MIDDLEWARE ----------
function requireLogin(req, res, next) {
    req.user = getUser(req);
    if (!req.user) return res.redirect('/login');
    next();
}

function requireStaff(req, res, next) {
    if (!isStaff(req.user.role) || req.user.loginAs !== 'staff') return res.redirect('/');
    next();
}

// ---------- PAGES ----------
const sendView = (file) => (req, res) => res.sendFile(path.join(viewsPath, file));

app.get(['/', '/index.html'], requireLogin, sendView('index.html'));
app.get(['/menu', '/menu.html'], requireLogin, sendView('menu.html'));
app.get('/dashboard', requireLogin, requireStaff, sendView('dashboard.html'));
app.get('/login', sendView('login.html'));
app.get('/register', sendView('register.html'));

// CSS, JavaScript and images
app.use(express.static(publicPath));

// ---------- API ----------
app.get('/api/me', requireLogin, (req, res) => {
    res.json(req.user);
});

//--------- Returns all available products--------
 app.get('/api/products', async (req, res) => {
    try {
        const products = await Product.find({ available: true });

        res.status(200).json(products);

    } catch (error) {
        console.error("Error retrieving products:", error.message);

        res.status(500).json({
            message: "Failed to retrieve products"
        });
    }
});


app.post('/register', async (req, res) => {
    const { username, email, password } = req.body;

    if (!username || !email || !password) {
        return res.status(400).json({ message: 'Missing fields' });
    }

    // Always check on the server too
    if (password.length < 8 || !/[A-Z]/.test(password) || !/[^a-zA-Z0-9]/.test(password)) {
        return res.status(400).json({ message: 'Please meet all password requirements.' });
    }

    const salt = crypto.randomBytes(16).toString('hex');

    try {
        // Every new account starts with the "user" role
        await User.create({
            username: String(username),
            email: String(email).toLowerCase(),
            salt,
            hashedPassword: hashPassword(String(password), salt)
        });
    } catch (error) {
        // 11000 is MongoDB's "duplicate value" error
        if (error.code === 11000) {
            return res.status(409).json({ message: 'User already exists' });
        }
        throw error;
    }

// Send a welcome email to the new user
console.log("Registration successful. Sending welcome email...");

    await sendWelcomeEmail(username, email);

    res.status(201).json({ message: 'User registered successfully!' });
});

app.post('/login', async (req, res) => {
    const { email, password, loginAs } = req.body;

    // String() stops people from sending objects as a database query
    const user = await User.findOne({ email: String(email).toLowerCase() });

    if (!user || hashPassword(String(password), user.salt) !== user.hashedPassword) {
        return res.status(401).json({ message: 'Invalid email or password' });
    }

    if (loginAs === 'staff' && !isStaff(user.role)) {
        return res.status(403).json({ message: 'This account does not have staff access.' });
    }

    // Create the JWT (valid for 1 hour)
    const token = jwt.sign(
        { username: user.username, role: user.role, loginAs },
        process.env.JWT_SECRET,
        { expiresIn: '1h' }
    );

    // HttpOnly: browser JavaScript cannot read the token
    res.setHeader('Set-Cookie', `token=${token}; HttpOnly; SameSite=Strict; Path=/; Max-Age=3600`);
    res.json({ redirect: loginAs === 'staff' ? '/dashboard' : '/' });
});

app.post('/logout', (req, res) => {
    // Delete the cookie
    res.setHeader('Set-Cookie', 'token=; HttpOnly; SameSite=Strict; Path=/; Max-Age=0');
    res.json({ message: 'Logged out' });
});

app.listen(PORT, () => {
    console.log(`Server running on http://localhost:${PORT}`);
});
