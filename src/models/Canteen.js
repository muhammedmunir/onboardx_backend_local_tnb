const mongoose = require('mongoose');

const CanteenSchema = new mongoose.Schema({
    name: { type: String, required: true },
    office: { type: String, required: true }, // office ID (sama seperti team.work_place)
    opening_time: { type: String, required: true }, // format: "08:00"
    closing_time: { type: String, required: true }, // format: "17:00"
    description: { type: String },
    status: { type: String, default: 'closed' }, // computed field: 'open' or 'closed'
    created_at: { type: Date, default: Date.now },
    updated_at: { type: Date, default: Date.now }
});

// Index untuk query yang efisien
CanteenSchema.index({ office: 1 });
CanteenSchema.index({ name: 1 });

module.exports = mongoose.model('Canteen', CanteenSchema);