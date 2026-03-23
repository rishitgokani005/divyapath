const express = require('express');
const router = express.Router();
const { Ticket, Alert, Prediction, Traffic, User, ParkingBooking } = require('../models/DataModels');
const { verifyFirebaseToken, loadUserRole, requireAdmin } = require('../middleware/auth');

// ─────────────────────────────────────────────────────────────────────────────
// ADMIN EMAIL HELPER
// Supports two formats in ADMIN_EMAILS inside your .env:
//   1. Exact email  →  ADMIN_EMAILS=someone@gmail.com
//   2. Domain match →  ADMIN_EMAILS=@divyapath.com
//   3. Both together →  ADMIN_EMAILS=@divyapath.com,ceo@gmail.com
//
// Any email whose domain matches @divyapath.com will get ADMIN role.
// ─────────────────────────────────────────────────────────────────────────────
function isAdminEmail(email) {
    if (!email) return false;

    const normalised = email.trim().toLowerCase();
    const domain     = '@' + (normalised.split('@')[1] || '');

    const list = (process.env.ADMIN_EMAILS || '')
        .split(',')
        .map(function (entry) { return entry.trim().toLowerCase(); })
        .filter(Boolean);

    // Matches exact email  (e.g. "ceo@gmail.com")
    // OR domain pattern    (e.g. "@divyapath.com")
    return list.includes(normalised) || list.includes(domain);
}

// ─────────────────────────────────────────────────────────────────────────────
// PUBLIC CONFIG  (Firebase web keys – safe to expose)
// ─────────────────────────────────────────────────────────────────────────────
router.get('/public-config', (req, res) => {
    res.json({
        firebase: {
            apiKey:            'AIzaSyBId6yPj1eQbqR5IwvUlL6wf-n770zKgkg',
            authDomain:        'divyapath-a1046.firebaseapp.com',
            projectId:         'divyapath-a1046',
            storageBucket:     'divyapath-a1046.firebasestorage.app',
            messagingSenderId: '298899796594',
            appId:             '1:298899796594:web:1db326e8926a7e404d48eb',
            measurementId:     'G-V0FFY5SP4G'
        }
    });
});

// ─────────────────────────────────────────────────────────────────────────────
// PREDICTIONS  (public read – no auth required)
// ─────────────────────────────────────────────────────────────────────────────
router.get('/predictions', async (req, res) => {
    try {
        const counts = await Prediction.find();
        if (counts.length === 0) {
            await Prediction.insertMany([
                { temple: 'Somnath',  predictedFootfall: 42000, date: new Date().toISOString().split('T')[0], trend: 'INCREASING' },
                { temple: 'Dwarka',   predictedFootfall: 28000, date: new Date().toISOString().split('T')[0], trend: 'STABLE'     },
                { temple: 'Ambaji',   predictedFootfall: 55000, date: new Date().toISOString().split('T')[0], trend: 'INCREASING' },
                { temple: 'Pavagadh', predictedFootfall: 15000, date: new Date().toISOString().split('T')[0], trend: 'DECREASING' }
            ]);
        }
        res.json(await Prediction.find());
    } catch (err) { res.status(500).json({ error: err.message }); }
});

// ─────────────────────────────────────────────────────────────────────────────
// TRAFFIC  (public read – no auth required)
// ─────────────────────────────────────────────────────────────────────────────
router.get('/traffic', async (req, res) => {
    try {
        const traffic = await Traffic.find();
        if (traffic.length === 0) {
            await Traffic.insertMany([
                { location: 'Somnath Parking A',      vehiclesCurrently: 800, parkingCapacity: 1000, status: 'MODERATE'  },
                { location: 'Somnath Entry Corridor',  vehiclesCurrently: 150, parkingCapacity: 200,  status: 'CONGESTED' },
                { location: 'Dwarka Main Parking',     vehiclesCurrently: 200, parkingCapacity: 500,  status: 'CLEAR'     },
                { location: 'Pavagadh Ropeway base',   vehiclesCurrently: 400, parkingCapacity: 400,  status: 'CONGESTED' }
            ]);
        }
        res.json(await Traffic.find());
    } catch (err) { res.status(500).json({ error: err.message }); }
});

// ─────────────────────────────────────────────────────────────────────────────
// ADMIN STATS
// ─────────────────────────────────────────────────────────────────────────────
router.get('/admin/stats', verifyFirebaseToken, loadUserRole, requireAdmin, async (req, res) => {
    try {
        const [userCount, ticketCount, openAlerts, traffic, parkingCount] = await Promise.all([
            User.countDocuments(),
            Ticket.countDocuments(),
            Alert.countDocuments({ resolved: false }),
            Traffic.find().lean(),
            ParkingBooking.countDocuments({ status: 'CONFIRMED' })
        ]);
        res.json({
            users:        userCount,
            tickets:      ticketCount,
            openAlerts,
            trafficSpots: traffic.length,
            parkings:     parkingCount
        });
    } catch (err) { res.status(500).json({ error: err.message }); }
});

// ─────────────────────────────────────────────────────────────────────────────
// PARKING
// ─────────────────────────────────────────────────────────────────────────────
router.post('/parking', verifyFirebaseToken, loadUserRole, async (req, res) => {
    try {
        if (req.dbUser && req.dbUser.role === 'ADMIN') {
            return res.status(403).json({ error: 'Admins cannot create parking entries. Use the devotee portal.' });
        }
        const body          = req.body || {};
        const vehicleNumber = String(body.vehicleNumber || '').trim().toUpperCase();

        if (!vehicleNumber || vehicleNumber.length < 4) {
            return res.status(400).json({ error: 'Valid vehicle number is required' });
        }

        const allowedCities = ['Somnath', 'Dwarka', 'Ambaji', 'Pavagadh'];
        if (!body.city || !allowedCities.includes(body.city)) {
            return res.status(400).json({ error: 'Invalid city' });
        }

        const allowedTypes = ['2-Wheeler', '4-Wheeler', 'Bus/Heavy'];
        if (!body.vehicleType || !allowedTypes.includes(body.vehicleType)) {
            return res.status(400).json({ error: 'Invalid vehicle type' });
        }

        const doc = new ParkingBooking({
            userId:      req.firebaseUser.uid,
            city:        body.city,
            vehicleNumber,
            vehicleType: body.vehicleType
        });
        await doc.save();
        res.status(201).json(doc);
    } catch (err) { res.status(400).json({ error: err.message }); }
});

router.get('/parking/all', verifyFirebaseToken, loadUserRole, requireAdmin, async (req, res) => {
    try {
        const list = await ParkingBooking.find().sort({ timestamp: -1 }).limit(500);
        res.json(list);
    } catch (err) { res.status(500).json({ error: err.message }); }
});

router.get('/parking/:userId', verifyFirebaseToken, loadUserRole, async (req, res) => {
    try {
        const uid = req.params.userId;
        if (uid !== req.firebaseUser.uid && (!req.dbUser || req.dbUser.role !== 'ADMIN')) {
            return res.status(403).json({ error: 'Forbidden' });
        }
        const list = await ParkingBooking.find({ userId: uid, status: 'CONFIRMED' }).sort({ timestamp: -1 });
        res.json(list);
    } catch (err) { res.status(500).json({ error: err.message }); }
});

// ─────────────────────────────────────────────────────────────────────────────
// TICKETS / QUEUE
// NOTE: all_mock must be defined BEFORE /:userId so Express doesn't treat
//       the string "all_mock" as a userId parameter.
// ─────────────────────────────────────────────────────────────────────────────
router.post('/tickets', verifyFirebaseToken, loadUserRole, async (req, res) => {
    try {
        if (req.dbUser && req.dbUser.role === 'ADMIN') {
            return res.status(403).json({ error: 'Admins manage passes from the ledger; devotees create bookings.' });
        }
        const body = req.body || {};
        if (body.userId !== req.firebaseUser.uid) {
            return res.status(403).json({ error: 'userId must match signed-in account' });
        }
        if (!body.name || typeof body.name !== 'string' || !body.name.trim()) {
            return res.status(400).json({ error: 'Primary pilgrim name is required' });
        }
        if (!Array.isArray(body.members) || body.members.length < 1) {
            return res.status(400).json({ error: 'At least one member is required' });
        }
        const newTicket = new Ticket({
            userId:            body.userId,
            name:              body.name.trim(),
            temple:            body.temple,
            members:           body.members,
            estimatedWaitTime: typeof body.estimatedWaitTime === 'number' ? body.estimatedWaitTime : 45
        });
        await newTicket.save();
        res.status(201).json(newTicket);
    } catch (err) { res.status(400).json({ error: err.message }); }
});

// all_mock MUST come before /:userId
router.get('/tickets/all_mock', verifyFirebaseToken, loadUserRole, requireAdmin, async (req, res) => {
    try {
        const tickets = await Ticket.find().sort({ timestamp: -1 });
        res.json(tickets);
    } catch (err) { res.status(500).json({ error: err.message }); }
});

router.get('/tickets/:userId', verifyFirebaseToken, loadUserRole, async (req, res) => {
    try {
        const uid = req.params.userId;
        if (uid !== req.firebaseUser.uid && (!req.dbUser || req.dbUser.role !== 'ADMIN')) {
            return res.status(403).json({ error: 'Forbidden' });
        }
        const tickets = await Ticket.find({ userId: uid }).sort({ timestamp: -1 });
        res.json(tickets);
    } catch (err) { res.status(500).json({ error: err.message }); }
});

router.delete('/tickets/:id', verifyFirebaseToken, loadUserRole, async (req, res) => {
    try {
        const ticket = await Ticket.findById(req.params.id);
        if (!ticket) return res.status(404).json({ error: 'Pass not found' });
        const isOwner = ticket.userId === req.firebaseUser.uid;
        const isAdmin = req.dbUser && req.dbUser.role === 'ADMIN';
        if (!isOwner && !isAdmin) {
            return res.status(403).json({ error: 'Forbidden' });
        }
        await Ticket.findByIdAndDelete(req.params.id);
        res.json({ success: true });
    } catch (err) { res.status(500).json({ error: err.message }); }
});

router.patch('/tickets/:id/status', verifyFirebaseToken, loadUserRole, requireAdmin, async (req, res) => {
    try {
        const { status } = req.body || {};
        const allowed = ['WAITING', 'ATTENDING', 'COMPLETED'];
        if (!allowed.includes(status)) {
            return res.status(400).json({ error: 'Invalid status' });
        }
        const ticket = await Ticket.findByIdAndUpdate(req.params.id, { status }, { new: true });
        if (!ticket) return res.status(404).json({ error: 'Pass not found' });
        res.json(ticket);
    } catch (err) { res.status(400).json({ error: err.message }); }
});

// ─────────────────────────────────────────────────────────────────────────────
// ALERTS
// ─────────────────────────────────────────────────────────────────────────────
router.get('/alerts', verifyFirebaseToken, async (req, res) => {
    try {
        const alerts = await Alert.find().sort({ timestamp: -1 });
        res.json(alerts);
    } catch (err) { res.status(500).json({ error: err.message }); }
});

router.post('/alerts', verifyFirebaseToken, async (req, res) => {
    try {
        const body = req.body || {};
        if (!body.type || !body.location) {
            return res.status(400).json({ error: 'type and location are required' });
        }
        const newAlert = new Alert(body);
        await newAlert.save();
        res.status(201).json(newAlert);
    } catch (err) { res.status(400).json({ error: err.message }); }
});

router.put('/alerts/:id/resolve', verifyFirebaseToken, loadUserRole, requireAdmin, async (req, res) => {
    try {
        const alert = await Alert.findByIdAndUpdate(req.params.id, { resolved: true }, { new: true });
        if (!alert) return res.status(404).json({ error: 'Alert not found' });
        res.json(alert);
    } catch (err) { res.status(400).json({ error: err.message }); }
});

// ─────────────────────────────────────────────────────────────────────────────
// USERS
// ─────────────────────────────────────────────────────────────────────────────

// GET single user
// Also auto-promotes an existing DEVOTEE to ADMIN at login time
// if their email now qualifies via ADMIN_EMAILS in .env
router.get('/users/:uid', verifyFirebaseToken, loadUserRole, async (req, res) => {
    try {
        if (req.params.uid !== req.firebaseUser.uid && (!req.dbUser || req.dbUser.role !== 'ADMIN')) {
            return res.status(403).json({ error: 'Forbidden' });
        }

        let user = await User.findOne({ uid: req.params.uid });
        if (!user) return res.status(404).json({ message: 'User not found' });

        // Auto-promote: if email qualifies but role is still DEVOTEE, upgrade now.
        // This handles users who registered BEFORE ADMIN_EMAILS was set in .env.
        if (user.role !== 'ADMIN' && isAdminEmail(user.email)) {
            user = await User.findOneAndUpdate(
                { uid: user.uid },
                { role: 'ADMIN' },
                { new: true }
            );
        }

        res.json(user);
    } catch (err) { res.status(500).json({ error: err.message }); }
});

// POST create or update user profile
// Role is assigned at registration time using isAdminEmail()
router.post('/users', verifyFirebaseToken, async (req, res) => {
    try {
        const body = { ...(req.body || {}) };

        if (body.uid !== req.firebaseUser.uid) {
            return res.status(403).json({ error: 'uid must match signed-in account' });
        }
        if (!body.email || typeof body.email !== 'string') {
            return res.status(400).json({ error: 'email is required' });
        }

        let user      = await User.findOne({ uid: body.uid });
        const isNew   = !user;

        if (isNew) {
            // Assign ADMIN role if email matches ADMIN_EMAILS in .env, otherwise DEVOTEE
            body.role = isAdminEmail(body.email) ? 'ADMIN' : 'DEVOTEE';
        }

        if (user) {
            // Prevent an existing admin from accidentally demoting themselves via profile update
            if (user.role === 'ADMIN' && body.role && body.role !== 'ADMIN') {
                return res.status(403).json({ error: 'Cannot demote admin via self-service' });
            }
            delete body.role; // role changes for existing users go through PATCH /users/:uid
            user = await User.findOneAndUpdate({ uid: body.uid }, body, { new: true });
        } else {
            user = new User(body);
            await user.save();
        }

        res.status(isNew ? 201 : 200).json(user);
    } catch (err) { res.status(500).json({ error: err.message }); }
});

// GET all users  (admin only)
router.get('/users', verifyFirebaseToken, loadUserRole, requireAdmin, async (req, res) => {
    try {
        const users = await User.find().sort({ createdAt: -1 });
        res.json(users);
    } catch (err) { res.status(500).json({ error: err.message }); }
});

// PATCH update user role  (admin only)
router.patch('/users/:uid', verifyFirebaseToken, loadUserRole, requireAdmin, async (req, res) => {
    try {
        const { role } = req.body || {};
        if (!role || !['DEVOTEE', 'ADMIN'].includes(role)) {
            return res.status(400).json({ error: 'role must be DEVOTEE or ADMIN' });
        }
        if (req.params.uid === req.firebaseUser.uid && role !== 'ADMIN') {
            return res.status(400).json({ error: 'Cannot remove your own admin access' });
        }
        const user = await User.findOneAndUpdate({ uid: req.params.uid }, { role }, { new: true });
        if (!user) return res.status(404).json({ error: 'User not found' });
        res.json(user);
    } catch (err) { res.status(500).json({ error: err.message }); }
});

module.exports = router;