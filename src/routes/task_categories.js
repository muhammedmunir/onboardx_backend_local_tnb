/**
 * routes/task_categories.js
 * FINAL VERSION
 */

const express = require('express');
const router = express.Router();
const fs = require('fs');
const path = require('path');
const TaskCategory = require('../models/TaskCategory');

const USER_FILE_MODE = 'user_can_add';

/* Helper */
function ensureUserRootFolder(uid) {
  const root = path.join(__dirname, '..', '..', 'uploads', 'user_files', uid);
  if (!fs.existsSync(root)) fs.mkdirSync(root, { recursive: true });
  return root;
}

/* GET /api/task_categories/:uid */
router.get('/:uid', async (req, res) => {
  try {
    const cats = await TaskCategory.find({ uid }).sort({ createdAt: -1 });
    res.json({ ok: true, data: cats });
  } catch (err) {
    res.status(500).json({ ok: false, message: err.message });
  }
});

/* POST /api/task_categories/create */
router.post('/create', async (req, res) => {
  try {
    const { uid, name } = req.body;
    if (!uid || !name) return res.status(400).json({ ok: false, message: 'Missing fields' });

    const exists = await TaskCategory.findOne({ uid, name });
    if (exists) return res.status(400).json({ ok: false, message: 'Exists' });

    const c = new TaskCategory({ uid, name });
    await c.save();

    try {
      ensureUserRootFolder(uid);
      const folder = path.join(__dirname, '..', '..', 'uploads', 'user_files', uid, name);
      if (!fs.existsSync(folder)) fs.mkdirSync(folder, { recursive: true });
    } catch (err) {
      console.warn('Folder creation failed:', err.message);
    }

    res.status(201).json({ ok: true, data: c });
  } catch (err) {
    res.status(500).json({ ok: false, message: err.message });
  }
});

module.exports = router;
