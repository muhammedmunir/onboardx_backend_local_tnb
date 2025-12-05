const mongoose = require('mongoose');

const TeamSchema = new mongoose.Schema({
  no_team: { type: Number, required: true, unique: true },
  work_team: { type: String, required: true },
  work_place: { type: String, required: true }, // sekarang string ID Office
  created_at: { type: Date, default: Date.now },
  updated_at: { type: Date, default: Date.now },
  tower: { type: String },
  level: { type: String }
});

// Index untuk query yang efisien
TeamSchema.index({ no_team: 1 });
TeamSchema.index({ work_place: 1 });

module.exports = mongoose.model('Team', TeamSchema);