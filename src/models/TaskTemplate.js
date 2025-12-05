// models/TaskTemplate.js
const mongoose = require('mongoose');

const TaskTemplateSchema = new mongoose.Schema(
  {
    name: { type: String, required: true },
    file_path: { type: String, required: true },
    file_size: { type: Number, required: true },
    category: { type: String, default: null },
    description: { type: String, default: null },
    created_by_uid: { type: String, required: true },
  },
  { timestamps: true }
);

module.exports = mongoose.model('TaskTemplate', TaskTemplateSchema);
