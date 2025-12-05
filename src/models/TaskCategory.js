// models/TaskCategory.js
const mongoose = require('mongoose');

const TaskCategorySchema = new mongoose.Schema(
  {
    uid: { type: String, required: true },
    name: { type: String, required: true },
  },
  { timestamps: true }
);

module.exports = mongoose.model('TaskCategory', TaskCategorySchema);
