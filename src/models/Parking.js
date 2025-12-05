const mongoose = require('mongoose');

const ParkingSchema = new mongoose.Schema({
    office: { type: String, required: true },
    type: { type: String, enum: ['car', 'motor'], required: true },
    zone: { type: String, required: true },
    is_paid: { type: Boolean, default: false },
    lat: { type: Number, required: true },
    lng: { type: Number, required: true },
    created_at: { type: Date, default: Date.now },
    updated_at: { type: Date, default: Date.now }
});

// Index untuk query yang efisien
ParkingSchema.index({ office: 1, type: 1 });
ParkingSchema.index({ lat: 1, lng: 1 });

module.exports = mongoose.model('Parking', ParkingSchema);