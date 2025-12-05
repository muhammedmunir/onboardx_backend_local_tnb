const mongoose = require('mongoose');

const learningSchema = new mongoose.Schema({
  title: { type: String, required: true },
  description: { type: String, required: true },
  created_by: { type: String, required: true }, // Firebase UID
  cover_image_path: { type: String },
  total_lessons: { type: Number, default: 0 },
  lessons: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Lesson' }],
  created_at: { type: Date, default: Date.now },
  updated_at: { type: Date, default: Date.now }
});

module.exports = mongoose.model('Learning', learningSchema);