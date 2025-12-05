const mongoose = require('mongoose');

const UserSchema = new mongoose.Schema({
    uid: { type: String, required: true, unique: true }, // firebase uid
    full_name: { type: String },
    username: { type: String, unique: true, sparse: true },
    email: { type: String, index: true },
    phone_number: { type: String },
    profile_image: { type: String },
    work_type: { type: String },
    team_no: { type: Number }, // keep team relation via team.no_team
    created_at: { type: Date, default: Date.now },
    updated_at: { type: Date, default: Date.now }
});

// Index untuk query yang efisien
UserSchema.index({ uid: 1 });

module.exports = mongoose.model('User', UserSchema);