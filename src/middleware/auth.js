// Verifies Firebase token from Authorization: Bearer <token>
const admin = require('firebase-admin');

// initialize firebase-admin once
if (!admin.apps.length) {
    if (process.env.FIREBASE_SERVICE_ACCOUNT_PATH) {
        const sa = require(process.env.FIREBASE_SERVICE_ACCOUNT_PATH);
        admin.initializeApp({ credential: admin.credential.cert(sa) });
    } else if (process.env.FIREBASE_SERVICE_ACCOUNT_JSON) {
        const sa = JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT_JSON);
        admin.initializeApp({ credential: admin.credential.cert(sa) });
    } else {
        console.warn('FIREBASE_SERVICE_ACCOUNT not provided; auth middleware will fail');
    }
}

async function authMiddleware(req, res, next) {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
        return res.status(401).json({ error: 'No token provided' });
    }
    const idToken = authHeader.split('Bearer ')[1];
    try {
        const decoded = await admin.auth().verifyIdToken(idToken);
        req.user = decoded; // contains uid, email, etc.
        next();
    } catch (err) {
        console.error('Firebase token verification error:', err);
        return res.status(401).json({ error: 'Invalid token', details: err.message });
    }
}

module.exports = authMiddleware;