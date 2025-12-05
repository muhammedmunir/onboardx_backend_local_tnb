// src/routes/users.js
const express = require('express');
const router = express.Router();
const User = require('../models/User');
const auth = require('../middleware/auth');
const Team = require('../models/Team');
const Office = require('../models/Office');

const multer = require('multer');
const path = require('path');
const fs = require('fs').promises; // use promises API
const fsSync = require('fs'); // for sync checks in some places

// ---------- Multer setup for profile uploads ----------
const uploadsDir = path.join(__dirname, '..', 'uploads'); // src/uploads
const profileBaseDir = path.join(uploadsDir, 'profile'); // src/uploads/profile

// Ensure base directories exist
fsSync.mkdirSync(profileBaseDir, { recursive: true });

// storage config (dynamic destination per-user)
const storage = multer.diskStorage({
  destination: async function (req, file, cb) {
    try {
      // Determine uid: prefer authenticated user from auth middleware, else fallback to body.uid
      const uidFromAuth = req.user && req.user.uid ? req.user.uid : null;
      const uidFromBody = req.body && req.body.uid ? String(req.body.uid) : null;
      const uid = uidFromAuth || uidFromBody;

      if (!uid) {
        // If we cannot determine uid, store in 'anonymous' folder to avoid crashing, but caller should provide uid
        const anonDir = path.join(profileBaseDir, 'anonymous');
        fsSync.mkdirSync(anonDir, { recursive: true });
        return cb(null, anonDir);
      }

      const userFolder = path.join(profileBaseDir, uid);
      fsSync.mkdirSync(userFolder, { recursive: true });
      return cb(null, userFolder);
    } catch (err) {
      console.error('Multer destination error', err);
      return cb(err, profileBaseDir);
    }
  },
  filename: function (req, file, cb) {
    const safeName = (file.originalname || 'image').replace(/\s+/g, '_');
    const filename = `${Date.now()}-${safeName}`;
    cb(null, filename);
  }
});

const upload = multer({
  storage,
  limits: { fileSize: 10 * 1024 * 1024 }, // 10MB
  fileFilter: function (req, file, cb) {
    try {
      console.log('Upload incoming file:', { originalname: file.originalname, mimetype: file.mimetype });
      if (file.mimetype && file.mimetype.toLowerCase().startsWith('image/')) {
        return cb(null, true);
      }
      const allowedExt = ['.jpg', '.jpeg', '.png', '.gif', '.webp', '.bmp', '.heic', '.heif'];
      const ext = path.extname(file.originalname || '').toLowerCase();
      if (allowedExt.includes(ext)) return cb(null, true);
      return cb(new Error('Unsupported image format'), false);
    } catch (err) {
      console.error('fileFilter error', err);
      return cb(new Error('Invalid file'), false);
    }
  }
});

// helper: delete a local file if it exists and is local (not an http URL)
async function deleteLocalFileIfExists(relativePath) {
  if (!relativePath) return;
  try {
    if (typeof relativePath !== 'string') return;

    // if it looks like a URL, skip
    if (relativePath.startsWith('http://') || relativePath.startsWith('https://')) return;

    // Build absolute path relative to project root (src/.. + relativePath)
    const absolute = path.resolve(__dirname, '..', relativePath);
    // Only delete if file exists
    if (fsSync.existsSync(absolute)) {
      await fs.unlink(absolute);
      console.log('Deleted old profile file:', absolute);
      // optionally: try to remove empty parent folder (user folder) if empty
      try {
        const dir = path.dirname(absolute);
        const files = await fs.readdir(dir);
        if (files.length === 0) {
          await fs.rmdir(dir);
          console.log('Removed empty user folder:', dir);
        }
      } catch (e) {
        // ignore
      }
    } else {
      console.log('Old profile file not found (skip):', absolute);
    }
  } catch (err) {
    console.error('Failed deleting old file', err);
  }
}

// ---------- Upload endpoint ----------
/**
 * POST /users/upload-profile
 * Authorization: Bearer <idToken>
 * Form data: file=<image>, uid=<firebase uid> (uid optional if auth middleware populates req.user)
 *
 * Stores file in /src/uploads/profile/<uid>/<filename>
 * Updates user's profile_image to 'uploads/profile/<uid>/<filename>'
 */
router.post('/upload-profile', auth, upload.single('file'), async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ error: 'No file uploaded' });
    }

    // determine uid
    const uidFromBody = req.body.uid;
    const uid = (req.user && req.user.uid) ? req.user.uid : uidFromBody;

    if (!uid) {
      // remove saved file if we cannot associate it
      try { await fs.unlink(req.file.path); } catch (e) { console.warn('Failed to delete orphaned upload', e); }
      return res.status(400).json({ error: 'No uid provided' });
    }

    const filename = req.file.filename;
    // store as relative path that your GET /profile understands
    // e.g. 'uploads/profile/<uid>/1650000-abc.png'
    const savedPath = path.join('uploads', 'profile', uid.toString(), filename).replace(/\\/g, '/'); // unify slashes

    // BEFORE updating DB, try to find existing user and delete old image if local
    let previousProfileImage = null;
    try {
      const existingUser = await User.findOne({ uid }).lean();
      if (existingUser && existingUser.profile_image) {
        previousProfileImage = existingUser.profile_image;
      }
    } catch (e) {
      console.warn('Could not load existing user to remove old image', e);
    }

    // Update user record with new path
    const updated = await User.findOneAndUpdate(
      { uid },
      { $set: { profile_image: savedPath, updated_at: new Date() } },
      { upsert: false, new: true }
    ).lean();

    // Delete previous image (if local and different from new)
    if (previousProfileImage && previousProfileImage !== savedPath) {
      deleteLocalFileIfExists(previousProfileImage).catch(err => console.warn('deleteLocalFileIfExists error', err));
    }

    // Build publicly accessible URL if STORAGE_PUBLIC_BASE_URL present
    const publicBase = process.env.STORAGE_PUBLIC_BASE_URL || '';
    const profileImageUrl = publicBase ? `${publicBase}/${savedPath}` : undefined;

    return res.json({
      success: true,
      filePath: savedPath,
      profileImageUrl,
      user: updated
    });
  } catch (err) {
    console.error('POST /users/upload-profile error', err);
    return res.status(500).json({ error: err.message || 'Upload failed' });
  }
});

// ---------- existing endpoints (kept as-is, with minor safety changes) ----------
router.post('/sync', auth, async (req, res) => {
  const {
    uid,
    email,
    displayName,
    photoURL,
    full_name,
    username,
    phone_number,
    work_type,
    team_no,
    team_id
  } = req.body;

  try {
    const update = {
      email,
      profile_image: photoURL || undefined,
      full_name: full_name || displayName || undefined,
      username: username || undefined,
      phone_number: phone_number || undefined,
      work_type: work_type || undefined,
      team_no: team_no !== undefined ? Number(team_no) : undefined,
      team_id: team_id || undefined,
      updated_at: new Date()
    };

    Object.keys(update).forEach(k => update[k] === undefined && delete update[k]);

    const user = await User.findOneAndUpdate(
      { uid },
      { $set: update, $setOnInsert: { created_at: new Date(), uid } },
      { upsert: true, new: true }
    );

    res.json({ message: "User synced successfully", user });
  } catch (err) {
    console.error('Error in /users/sync', err);
    res.status(500).json({ error: err.message });
  }
});

router.post('/', async (req, res) => {
  try {
    const data = req.body;
    const user = await User.findOneAndUpdate({ uid: data.uid }, data, { upsert: true, new: true, setDefaultsOnInsert: true });
    res.json(user);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.get('/', async (req, res) => {
  try {
    const users = await User.find().limit(200);
    res.json(users);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.get('/:uid', async (req, res) => {
  try {
    const user = await User.findOne({ uid: req.params.uid });
    if (!user) return res.status(404).json({ error: 'User not found' });
    res.json(user);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET full profile (user + team + office) by firebase uid
router.get('/profile/:uid', async (req, res) => {
  try {
    const uid = req.params.uid;
    const user = await User.findOne({ uid }).lean();
    if (!user) return res.status(404).json({ error: 'User not found' });

    if (user.team_no) {
      const team = await Team.findOne({ no_team: user.team_no }).lean();
      if (team) {
        user.team = team;
        
        // Get office details if work_place exists
        if (team.work_place) {
          const office = await Office.findById(team.work_place).lean();
          if (office) user.team.office_details = office;
        }
      }
    }

    // Build profileImageUrl if profile_image exists
    if (user.profile_image) {
      if (String(user.profile_image).startsWith('http')) {
        user.profileImageUrl = user.profile_image;
      } else {
        const publicBase = process.env.STORAGE_PUBLIC_BASE_URL || '';
        user.profileImageUrl = publicBase ? `${publicBase}/${user.profile_image}` : undefined;
      }
    }

    res.json(user);
  } catch (err) {
    console.error('GET /users/profile/:uid error', err);
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;