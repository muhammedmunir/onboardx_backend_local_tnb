// src/models/TaskFile.js
const mongoose = require('mongoose');

const taskFileSchema = new mongoose.Schema(
  {
    name: { type: String, required: true },
    file_path: { type: String, required: true },
    file_size: { type: Number, required: true },
    uid: { type: String, required: true }, // owner/user
    created_by_uid: { type: String, required: true }, // who uploaded
    category: { type: String, default: null }, // legacy / human-readable
    section_id: { type: mongoose.Schema.Types.ObjectId, ref: 'TaskSection', default: null }, // optional
    document_id: { type: mongoose.Schema.Types.ObjectId, default: null }, // id of the document-type subdoc
  },
  { timestamps: true }
);

module.exports = mongoose.model('TaskFile', taskFileSchema);
