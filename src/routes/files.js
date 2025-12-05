// routes/files.js
const express = require('express');
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const File = require('../models/File');
const router = express.Router();

/* =====================================================
   ⚙️ Multer setup with nested folder structure
===================================================== */
const uploadDir = path.join(__dirname, '..', 'uploads');
if (!fs.existsSync(uploadDir)) fs.mkdirSync(uploadDir);

const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    const { uid } = req.body;
    if (!uid) return cb(new Error('Missing uid'));

    // Build nested directory structure:
    // uploads/{uid}/document_manager/files/
    const userDir = path.join(uploadDir, uid, 'document_manager', 'files');

    fs.mkdirSync(userDir, { recursive: true });
    cb(null, userDir);
  },
  filename: (req, file, cb) => {
    cb(null, `${Date.now()}_${file.originalname}`);
  },
});

const upload = multer({ storage });

/* =====================================================
   GET: List files in a folder
===================================================== */
router.get('/', async (req, res) => {
  try {
    const { uid, parent_folder_id } = req.query;
    if (!uid) return res.status(400).json({ message: 'Missing uid' });

    const files = await File.find({
      $or: [{ created_by_uid: uid }, { uid }],
      folder_id: parent_folder_id,
    })
      .sort({ name: 1 })
      .lean();

    res.status(200).json(files);
  } catch (error) {
    console.error('❌ Failed to fetch files:', error);
    res.status(500).json([]);
  }
});

/* =====================================================
   POST: Upload file
===================================================== */
router.post('/upload', upload.single('file'), async (req, res) => {
  try {
    const { uid, folder_id } = req.body;
    if (!req.file || !uid)
      return res.status(400).json({ error: 'Missing file or uid' });

    // File storage path relative to project
    const relativePath = path.join(
      'uploads',
      uid,
      'document_manager',
      'files',
      req.file.filename
    );

    const newFile = new File({
      name: req.file.originalname,
      file_path: relativePath.replace(/\\/g, '/'),
      file_size: req.file.size,
      uid,
      folder_id: folder_id || null,
      created_by_uid: uid,
    });

    await newFile.save();
    console.log(`📄 Uploaded: ${newFile.name} → ${relativePath}`);
    res.status(201).json(newFile);
  } catch (error) {
    console.error('❌ Upload failed:', error);
    res.status(500).json({ error: 'Upload failed' });
  }
});

/* =====================================================
   GET: Download file
===================================================== */
router.get('/:id/download', async (req, res) => {
  try {
    const file = await File.findById(req.params.id);
    if (!file) return res.status(404).json({ error: 'File not found' });

    const absPath = path.join(__dirname, '..', file.file_path);
    if (!fs.existsSync(absPath))
      return res.status(404).json({ error: 'File missing on disk' });

    res.download(absPath, file.name);
  } catch (error) {
    console.error('❌ Download failed:', error);
    res.status(500).json({ error: 'Download failed' });
  }
});

/* =====================================================
   DELETE: Remove file (DB + Disk)
===================================================== */
router.delete('/:id', async (req, res) => {
  try {
    const { uid } = req.query;
    const file = await File.findById(req.params.id);
    if (!file) return res.status(404).json({ error: 'File not found' });

    // Verify ownership
    if (file.uid !== uid && file.created_by_uid !== uid)
      return res.status(403).json({ error: 'Unauthorized to delete this file' });

    const absPath = path.join(__dirname, '..', file.file_path);
    if (fs.existsSync(absPath)) {
      fs.unlinkSync(absPath);
      console.log(`🗑️ Deleted file: ${absPath}`);
    }

    await File.deleteOne({ _id: file._id });
    res.status(200).json({ message: 'File deleted successfully' });
  } catch (error) {
    console.error('❌ File deletion failed:', error);
    res.status(500).json({ error: 'Failed to delete file' });
  }
});

module.exports = router;
