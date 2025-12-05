const mongoose = require('mongoose');

const ProjectSchema = new mongoose.Schema({
  title: { type: String, required: true },
  start_date: { type: Date, required: true },
  end_date: { type: Date, required: true },
  user_id: { type: String, required: true, index: true }, // firebase uid dengan index
  created_at: { type: Date, default: Date.now },
  updated_at: { type: Date, default: Date.now }
});

// Index untuk query yang efisien
ProjectSchema.index({ user_id: 1, created_at: -1 });

module.exports = mongoose.model('Project', ProjectSchema);