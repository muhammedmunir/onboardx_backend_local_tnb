const mongoose = require('mongoose');

const lessonSchema = new mongoose.Schema({
  learning_id: { type: mongoose.Schema.Types.ObjectId, ref: 'Learning', required: true },
  title: { type: String, required: true },
  description: { type: String, default: '' },
  content_type: { type: String, enum: ['Document', 'Video'], required: true },
  content_path: { type: String, required: true },
  order_index: { type: Number, default: 0 },
  created_at: { type: Date, default: Date.now }
});

module.exports = mongoose.model('Lesson', lessonSchema);