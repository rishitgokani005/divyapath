const mongoose = require('mongoose');

// Ticket Schema
const TicketSchema = new mongoose.Schema({
    userId: { type: String, required: true },
    name: { type: String, required: true },
    temple: { type: String, required: true },
    timestamp: { type: Date, default: Date.now },
    status: { type: String, enum: ['WAITING', 'ATTENDING', 'COMPLETED'], default: 'WAITING' },
    estimatedWaitTime: { type: Number, default: 45 },
    members: [{ name: String, aadhaar: String }]
});

// Alert Schema
const AlertSchema = new mongoose.Schema({
    type: { type: String, enum: ['MEDICAL', 'FIRE', 'POLICE', 'STAMPEDE'], required: true },
    location: { type: String, required: true },
    description: { type: String },
    timestamp: { type: Date, default: Date.now },
    resolved: { type: Boolean, default: false }
});

// Prediction Schema
const PredictionSchema = new mongoose.Schema({
    temple: { type: String, required: true },
    predictedFootfall: { type: Number, required: true },
    date: { type: String, required: true }, // YYYY-MM-DD
    trend: { type: String, enum: ['INCREASING', 'DECREASING', 'STABLE'], default: 'STABLE' }
});

// Traffic Schema
const TrafficSchema = new mongoose.Schema({
    location: { type: String, required: true },
    vehiclesCurrently: { type: Number, required: true },
    parkingCapacity: { type: Number, required: true },
    status: { type: String, enum: ['CLEAR', 'MODERATE', 'CONGESTED'], default: 'CLEAR' },
    lastUpdated: { type: Date, default: Date.now }
});

// User Storage Schema
const UserSchema = new mongoose.Schema({
    uid: { type: String, required: true, unique: true },
    email: { type: String, required: true },
    name: { type: String },
    mobile: { type: String },
    aadhaar: { type: String },
    role: { type: String, default: 'DEVOTEE' },
    createdAt: { type: Date, default: Date.now }
});

// Parking booking (persisted for devotee + admin ledger)
const ParkingBookingSchema = new mongoose.Schema({
    userId: { type: String, required: true, index: true },
    city: { type: String, required: true },
    vehicleNumber: { type: String, required: true },
    vehicleType: { type: String, required: true },
    status: { type: String, enum: ['CONFIRMED', 'CANCELLED'], default: 'CONFIRMED' },
    timestamp: { type: Date, default: Date.now }
});

const Ticket = mongoose.model('Ticket', TicketSchema);
const Alert = mongoose.model('Alert', AlertSchema);
const Prediction = mongoose.model('Prediction', PredictionSchema);
const Traffic = mongoose.model('Traffic', TrafficSchema);
const User = mongoose.model('User', UserSchema);
const ParkingBooking = mongoose.model('ParkingBooking', ParkingBookingSchema);

module.exports = { Ticket, Alert, Prediction, Traffic, User, ParkingBooking };
