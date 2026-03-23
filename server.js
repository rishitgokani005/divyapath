require('dotenv').config();
const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors');
const path = require('path');
const helmet = require('helmet');
const rateLimit = require('express-rate-limit');
const apiRoutes = require('./routes/api');
const { initFirebaseAdmin, isFirebaseAdminReady } = require('./firebaseAdmin');

const app = express();
const PORT = process.env.PORT || 3000;

initFirebaseAdmin();

const allowedOrigins = (process.env.CORS_ORIGINS || '')
    .split(',')
    .map((o) => o.trim())
    .filter(Boolean);

app.use(helmet({
    contentSecurityPolicy: false
}));

// app.use(cors({
//     origin: allowedOrigins.length ? allowedOrigins : true,
//     credentials: true
// }));

app.use(cors({
    origin: '*', // For development, allow all. In production, use your domain.
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization']
}));
const apiLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: Number(process.env.RATE_LIMIT_MAX || 400),
    standardHeaders: true,
    legacyHeaders: false
});

app.use(express.json({ limit: '100kb' }));
app.use(express.urlencoded({ extended: true, limit: '100kb' }));

app.use(express.static(path.join(__dirname, 'public')));

app.use('/api', apiLimiter, apiRoutes);

app.use((req, res) => {
    res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

const mongoUri = process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/divyapath_db';

mongoose.connect(mongoUri)
    .then(() => {
        console.log('Connected to MongoDB');
        if (isFirebaseAdminReady()) {
            console.log('[auth] Firebase Admin SDK — ID token verification');
        } else {
            console.log('[auth] JWKS verification (no service account). Set FIREBASE_CLIENT_PROJECT_ID if tokens fail.');
        }
        app.listen(PORT, () => console.log(`Server running on port ${PORT}`));
    })
    .catch((err) => {
        console.error('MongoDB connection error:', err);
        process.exit(1);
    });
