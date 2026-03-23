const jose = require('jose');
const { getAdmin, isFirebaseAdminReady } = require('../firebaseAdmin');

const FIREBASE_JWKS = jose.createRemoteJWKSet(
    new URL('https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com')
);

function firebaseProjectId() {
    return process.env.FIREBASE_CLIENT_PROJECT_ID || 'divyapath-a1046';
}

async function verifyFirebaseToken(req, res, next) {
    const authHeader = req.headers.authorization || '';
    const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7) : null;
    if (!token) {
        return res.status(401).json({ error: 'Missing Authorization Bearer token' });
    }
    try {
        if (isFirebaseAdminReady()) {
            const decoded = await getAdmin().auth().verifyIdToken(token);
            req.firebaseUser = { uid: decoded.uid, email: decoded.email || null };
            return next();
        }
        const projectId = firebaseProjectId();
        const { payload } = await jose.jwtVerify(token, FIREBASE_JWKS, {
            issuer: `https://securetoken.google.com/${projectId}`,
            audience: projectId
        });
        req.firebaseUser = {
            uid: payload.sub,
            email: payload.email || null
        };
        return next();
    } catch (err) {
        console.warn('[auth] Token verify failed:', err.message);
        return res.status(401).json({ error: 'Invalid or expired token' });
    }
}

async function loadUserRole(req, res, next) {
    const { User } = require('../models/DataModels');
    try {
        const user = await User.findOne({ uid: req.firebaseUser.uid }).lean();
        req.dbUser = user;
        next();
    } catch (e) {
        return res.status(500).json({ error: e.message });
    }
}

function requireAdmin(req, res, next) {
    const role = req.dbUser && req.dbUser.role;
    if (!req.dbUser) {
        return res.status(403).json({ error: 'Complete registration before accessing admin features' });
    }
    if (role !== 'ADMIN') {
        return res.status(403).json({ error: 'Admin access required' });
    }
    next();
}

module.exports = { verifyFirebaseToken, loadUserRole, requireAdmin };
