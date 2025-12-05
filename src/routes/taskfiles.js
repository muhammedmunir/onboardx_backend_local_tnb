// routes/taskfiles.js
const express = require('express');
const router = express.Router();
const multer = require('multer');
const fs = require('fs');
const path = require('path');
const mongoose = require('mongoose');

const TaskFile = require('../models/TaskFile');

// BASE UPLOAD DIR (keeps same layout you had originally)
const baseUploadDir = path.join(__dirname, '..', 'uploads', 'taskfiles');
fs.mkdirSync(baseUploadDir, { recursive: true });

// multer writes into baseUploadDir first; we will move into per-uid folder after upload
const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, baseUploadDir),
  filename: (req, file, cb) => {
    const uniqueName = Date.now() + '-' + Math.round(Math.random() * 1e9);
    const ext = path.extname(file.originalname);
    cb(null, uniqueName + ext);
  },
});

const upload = multer({
  storage,
  limits: { fileSize: 50 * 1024 * 1024 } // up to 50 MB
});

// Remove file from disk safely
async function removeFileFromDisk(filePath) {
  if (!filePath) return;
  try {
    if (fs.existsSync(filePath)) fs.unlinkSync(filePath);
  } catch (err) {
    console.error('removeFileFromDisk error', err);
  }
}

/* GET /api/task_manager/files/:uid - list files for user */
router.get('/:uid', async (req, res) => {
  try {
    const { uid } = req.params;
    const files = await TaskFile.find({ uid }).sort({ createdAt: -1 });
    return res.status(200).json({ ok: true, count: files.length, data: files });
  } catch (err) {
    console.error('taskfiles:list', err);
    return res.status(500).json({ ok: false, message: 'Failed to fetch files', error: err.message });
  }
});

/* POST /api/task_manager/files/upload */
router.post('/upload', upload.single('file'), async (req, res) => {
  try {
    const { uid, category, section_id, document_id } = req.body;

    if (!uid) return res.status(400).json({ ok: false, message: 'Missing UID.' });
    if (!req.file) return res.status(400).json({ ok: false, message: 'No file uploaded.' });

    // create per-user folder and move file there
    const userDir = path.join(baseUploadDir, uid);
    fs.mkdirSync(userDir, { recursive: true });

    const oldPath = req.file.path;
    const finalPath = path.join(userDir, path.basename(req.file.path));
    fs.renameSync(oldPath, finalPath);

    /* --------------------------------------------------------
       FUTURE IMPROVEMENT NOTICE:
       (#3) renameSync, mkdirSync, existsSync are sync operations.
       For now harmless, but consider async FS for scalability.
       -------------------------------------------------------- */

    const fileDoc = new TaskFile({
      name: req.file.originalname,
      file_path: finalPath,
      file_size: req.file.size,
      uid,
      created_by_uid: uid,
      category: category || null,

      // Option C — Auto-cast by mongoose (recommended)
      section_id: mongoose.Types.ObjectId.isValid(section_id) ? section_id : null,
      document_id: mongoose.Types.ObjectId.isValid(document_id) ? document_id : null,
    });

    await fileDoc.save();

    return res.status(201).json({ ok: true, message: 'File uploaded successfully', data: fileDoc });
  } catch (err) {
    console.error('taskfiles:upload error', err);

    /* --------------------------------------------------------
       FUTURE IMPROVEMENT NOTICE:
       (#4) Cleanup logic could be expanded to handle partial writes
       or move failures. Current implementation is fine for now.
       -------------------------------------------------------- */

    try {
      if (req.file && req.file.path && fs.existsSync(req.file.path)) {
        fs.unlinkSync(req.file.path);
      }
    } catch (cleanupErr) {
      console.error('cleanup error', cleanupErr);
    }

    return res.status(500).json({ ok: false, message: 'Upload failed', error: err.message });
  }
});

/* PATCH /api/task_manager/files/:uid/files/:fileId */
router.patch('/:uid/files/:fileId', async (req, res) => {
  try {
    const { new_name } = req.body;
    if (!new_name) return res.status(400).json({ ok: false, message: 'Missing new_name' });

    const file = await TaskFile.findById(req.params.fileId);
    if (!file) return res.status(404).json({ ok: false, message: 'File not found' });

    const oldPath = file.file_path;
    const safeName = new_name.replace(/[^\w.\-]/g, '_');
    const newPath = path.join(path.dirname(oldPath), safeName);

    if (fs.existsSync(oldPath)) fs.renameSync(oldPath, newPath);

    file.name = safeName;
    file.file_path = newPath;
    await file.save();

    /* --------------------------------------------------------
       FUTURE IMPROVEMENT NOTICE:
       (#5) Consider adding validation for overwriting existing files,
       conflict checking, and updating file extensions.
       -------------------------------------------------------- */

    return res.status(200).json({ ok: true, message: 'File renamed', data: file });
  } catch (err) {
    console.error('taskfiles:rename', err);
    return res.status(500).json({ ok: false, message: 'Rename failed', error: err.message });
  }
});

/* DELETE /api/task_manager/files/:uid/files/:fileId */
router.delete('/:uid/files/:fileId', async (req, res) => {
  try {
    const file = await TaskFile.findById(req.params.fileId);
    if (!file) return res.status(404).json({ ok: false, message: 'File not found' });

    await removeFileFromDisk(file.file_path);
    await TaskFile.findByIdAndDelete(req.params.fileId);

    /* --------------------------------------------------------
       FUTURE IMPROVEMENT NOTICE:
       (#6) Deleting files could be queued or batched for async processing
       if app grows large. Current approach perfectly fine.
       -------------------------------------------------------- */

    return res.status(200).json({ ok: true, message: 'File deleted' });
  } catch (err) {
    console.error('taskfiles:delete', err);
    return res.status(500).json({ ok: false, message: 'Delete failed', error: err.message });
  }
});

/* GET /api/task_manager/files/:uid/files/:fileId/download */
router.get('/:uid/files/:fileId/download', async (req, res) => {
  try {
    const file = await TaskFile.findById(req.params.fileId);
    if (!file) return res.status(404).json({ ok: false, message: 'File not found' });

    if (!fs.existsSync(file.file_path)) {
      /* --------------------------------------------------------
         FUTURE IMPROVEMENT NOTICE:
         (#7) Missing file = DB divergence. Could auto-clean DB
         or trigger a repair scan. For now we just return 404.
         -------------------------------------------------------- */
      return res.status(404).json({ ok: false, message: 'File missing on disk' });
    }

    return res.download(file.file_path, file.name);
  } catch (err) {
    console.error('taskfiles:download', err);
    return res.status(500).json({ ok: false, message: 'Download failed', error: err.message });
  }
});

module.exports = router;
