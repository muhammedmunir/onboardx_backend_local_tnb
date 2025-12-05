const mongoose = require('mongoose');

const learningProgressSchema = new mongoose.Schema({
  user_id: { type: String, required: true }, // Firebase UID
  learning_id: { type: mongoose.Schema.Types.ObjectId, ref: 'Learning', required: true },
  completed_lessons: [{ type: Number }], // Array of lesson indices
  progress_percentage: { type: Number, default: 0, min: 0, max: 100 },
  created_at: { type: Date, default: Date.now },
  updated_at: { type: Date, default: Date.now }
});

// Compound index to ensure one progress record per user per learning
learningProgressSchema.index({ user_id: 1, learning_id: 1 }, { unique: true });

module.exports = mongoose.model('LearningProgress', learningProgressSchema);