// models/TaskSection.js
const mongoose = require('mongoose');

const CategorySchema = new mongoose.Schema(
  {
    name: { type: String, required: true },
  },
  { timestamps: true }
);

const DocumentTypeSchema = new mongoose.Schema(
  {
    name: { type: String, required: true },
  },
  { timestamps: true }
);

const TaskSectionSchema = new mongoose.Schema(
  {
    uid: { type: String, required: true }, // owner (user or tenant)
    name: { type: String, required: true }, // section title, e.g. "Required Documents"
    documents: { type: [DocumentTypeSchema], default: [] }, // document types inside this section
    categories: { type: [CategorySchema], default: [] }, // categories integrated into section
    isDefault: { type: Boolean, default: false }, // for pre-seeded system sections
  },
  { timestamps: true }
);

module.exports = mongoose.model('TaskSection', TaskSectionSchema);
