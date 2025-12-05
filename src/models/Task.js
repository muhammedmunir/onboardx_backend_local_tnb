const mongoose = require('mongoose');

const TaskSchema = new mongoose.Schema({
  project_id: { type: String, required: true, index: true }, // project ID (bisa ObjectId atau string)
  title: { type: String, required: true },
  description: { type: String, default: '' },
  due_date: { type: Date, required: true },
  completed: { type: Boolean, default: false },
  user_id: { type: String, required: true, index: true }, // firebase uid
  created_at: { type: Date, default: Date.now },
  updated_at: { type: Date, default: Date.now }
});

// Index untuk query yang efisien
TaskSchema.index({ user_id: 1, project_id: 1 });
TaskSchema.index({ user_id: 1, completed: 1 });

module.exports = mongoose.model('Task', TaskSchema);