const fs = require('fs');
const path = require('path');
const admin = require('firebase-admin');

let initialized = false;

function initFirebaseAdmin() {
    if (initialized) return admin;
    const json = process.env.FIREBASE_SERVICE_ACCOUNT_JSON;
    const credPath = process.env.FIREBASE_SERVICE_ACCOUNT_PATH;
    const hasADC = !!process.env.GOOGLE_APPLICATION_CREDENTIALS;
    try {
        if (json) {
            admin.initializeApp({ credential: admin.credential.cert(JSON.parse(json)) });
            initialized = true;
        } else if (credPath) {
            const abs = path.isAbsolute(credPath) ? credPath : path.join(__dirname, credPath);
            const raw = fs.readFileSync(abs, 'utf8');
            admin.initializeApp({ credential: admin.credential.cert(JSON.parse(raw)) });
            initialized = true;
        } else if (hasADC) {
            admin.initializeApp({ credential: admin.credential.applicationDefault() });
            initialized = true;
        } else {
            console.warn('[auth] Set FIREBASE_SERVICE_ACCOUNT_JSON, FIREBASE_SERVICE_ACCOUNT_PATH, or GOOGLE_APPLICATION_CREDENTIALS — protected API routes need Firebase Admin.');
        }
    } catch (e) {
        console.error('[auth] Firebase Admin init failed:', e.message);
    }
    return admin;
}

function isFirebaseAdminReady() {
    return initialized;
}

module.exports = { initFirebaseAdmin, isFirebaseAdminReady, getAdmin: () => admin };
