//models/Folder.js
const mongoose = require('mongoose');

const folderSchema = new mongoose.Schema(
  {
    name: { type: String, required: true },
    uid: { type: String, required: true },
    parent_folder_id: { type: mongoose.Schema.Types.ObjectId, ref: 'Folder', default: null },
    isRoot: { type: Boolean, default: false },
  },
  { timestamps: true }
);

module.exports = mongoose.model('Folder', folderSchema);
