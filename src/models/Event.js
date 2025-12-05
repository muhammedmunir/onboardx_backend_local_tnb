const mongoose = require('mongoose');

const EventSchema = new mongoose.Schema({
  title: { type: String, required: true },
  start_time: { type: String },
  end_time: { type: String },
  location: { type: String },
  description: { type: String },
  link: { type: String },
  date: { type: Date, required: true },
  user_id: { type: String, required: true, index: true }, // firebase uid dengan index
  created_at: { type: Date, default: Date.now },
  updated_at: { type: Date, default: Date.now }
});

// Index untuk query yang efisien
EventSchema.index({ user_id: 1, date: 1 });

module.exports = mongoose.model('Event', EventSchema);