// routes/folders.js
const express = require('express');
const Folder = require('../models/Folder');
const File = require('../models/File');
const fs = require('fs');
const path = require('path');
const router = express.Router();

/* =====================================================
   Utility: Ensure root folder exists for each user
===================================================== */
async function ensureUserRoot(uid) {
  if (!uid) throw new Error('Missing uid');

  let root = await Folder.findOne({
    $or: [{ created_by_uid: uid }, { uid }],
    parent_folder_id: null,
    name: 'root',
  });

  if (!root) {
    const data = {
      name: 'root',
      parent_folder_id: null,
      created_by_uid: uid,
      uid: uid,
      isRoot: true,
    };
    root = new Folder(data);
    await root.save();
    console.log(`📁 Auto-created root folder for ${uid}`);
  }

  return root;
}

/* =====================================================
   Recursive delete helper
===================================================== */
async function deleteFolderRecursive(folderId, uid) {
  // delete subfolders
  const subfolders = await Folder.find({ parent_folder_id: folderId });
  for (const sub of subfolders) {
    await deleteFolderRecursive(sub._id, uid);
  }

  // delete files inside folder
  const files = await File.find({ folder_id: folderId, uid });
  for (const file of files) {
    const absPath = path.join(__dirname, '..', file.file_path);
    if (fs.existsSync(absPath)) fs.unlinkSync(absPath);
    await File.deleteOne({ _id: file._id });
  }

  // delete folder itself
  await Folder.deleteOne({ _id: folderId });
}

/* =====================================================
   GET: List folders under a parent
===================================================== */
router.get('/', async (req, res) => {
  try {
    const { uid, parent_folder_id } = req.query;
    if (!uid) return res.status(400).json({ message: 'Missing uid' });

    const root = await ensureUserRoot(uid);
    const parentId = parent_folder_id || root._id.toString();

    const folders = await Folder.find({
      $or: [{ created_by_uid: uid }, { uid }],
      parent_folder_id: parentId,
      name: { $ne: 'root' },
    }).sort({ name: 1 }).lean();

    return res.status(200).json(folders);
  } catch (error) {
    console.error('❌ Failed to fetch folders:', error);
    res.status(500).json([]);
  }
});

/* =====================================================
   POST: Create a new folder
===================================================== */
router.post('/', async (req, res) => {
  try {
    const { name, uid, parent_folder_id } = req.body;
    if (!name || !uid) return res.status(400).json({ error: 'name and uid required' });

    const root = await ensureUserRoot(uid);
    const parentId = parent_folder_id || root._id;

    const newFolder = new Folder({
      name: name.trim(),
      parent_folder_id: parentId,
      created_by_uid: uid,
      uid: uid,
    });

    await newFolder.save();
    console.log(`📁 Created new folder: ${name}`);
    res.status(201).json(newFolder);
  } catch (error) {
    console.error('❌ Failed to create folder:', error);
    res.status(500).json({ error: 'Failed to create folder' });
  }
});

/* =====================================================
   DELETE: Folder (recursive)
===================================================== */
router.delete('/:id', async (req, res) => {
  try {
    const { uid } = req.query;
    const folder = await Folder.findById(req.params.id);
    if (!folder) return res.status(404).json({ error: 'Folder not found' });

    // prevent root deletion
    if (folder.isRoot) {
      return res.status(400).json({ error: 'Cannot delete root folder' });
    }

    if (folder.uid !== uid) {
      return res.status(403).json({ error: 'Unauthorized to delete this folder' });
    }

    await deleteFolderRecursive(folder._id, uid);
    console.log(`🗑️ Folder deleted recursively: ${folder.name}`);
    res.status(200).json({ message: 'Folder deleted successfully' });
  } catch (error) {
    console.error('❌ Folder deletion failed:', error);
    res.status(500).json({ error: 'Failed to delete folder' });
  }
});

/* =====================================================
   Root endpoints
===================================================== */
router.get('/root/:uid', async (req, res) => {
  try {
    const { uid } = req.params;
    const root = await ensureUserRoot(uid);
    res.status(200).json(root);
  } catch (error) {
    console.error('❌ Failed to fetch root folder:', error);
    res.status(500).json({ error: 'Failed to fetch root folder' });
  }
});

router.post('/root', async (req, res) => {
  try {
    const { uid } = req.body;
    if (!uid) return res.status(400).json({ error: 'uid required' });

    const root = await ensureUserRoot(uid);
    res.status(201).json(root);
  } catch (error) {
    console.error('❌ Failed to create root folder:', error);
    res.status(500).json({ error: 'Failed to create root folder' });
  }
});

module.exports = router;
