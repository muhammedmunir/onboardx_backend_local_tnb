//models/File.js
const mongoose = require('mongoose');

const fileSchema = new mongoose.Schema(
  {
    name: { type: String, required: true },
    file_path: { type: String, required: true },
    file_size: { type: Number, required: true },
    uid: { type: String, required: true },
    created_by_uid: { type: String, required: true },
    folder_id: { type: mongoose.Schema.Types.ObjectId, ref: 'Folder', default: null },
  },
  { timestamps: true }
);

module.exports = mongoose.model('File', fileSchema);
