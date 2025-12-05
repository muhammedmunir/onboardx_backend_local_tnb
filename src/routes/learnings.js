// src/routes/learnings.js
const express = require('express');
const router = express.Router();
const Learning = require('../models/Learning');
const Lesson = require('../models/Lesson');
const LearningProgress = require('../models/LearningProgress');
const path = require('path');
const fs = require('fs');
const multer = require('multer');
const util = require('util');

const renameAsync = util.promisify(fs.rename);
const unlinkAsync = util.promisify(fs.unlink);

// Base upload directories
const uploadsDir = path.join(__dirname, '..', 'uploads');
const learningBaseDir = path.join(uploadsDir, 'learning');
const tempDir = path.join(uploadsDir, 'temp');

// Ensure base upload directories exist
fs.mkdirSync(uploadsDir, { recursive: true });
fs.mkdirSync(learningBaseDir, { recursive: true });
fs.mkdirSync(tempDir, { recursive: true });

// Helper to ensure per-learning subdirs exist
function ensureLearningDirs(learningId) {
  const base = path.join(learningBaseDir, learningId);
  const coverDir = path.join(base, 'cover');
  const lessonsDir = path.join(base, 'lessons');
  fs.mkdirSync(coverDir, { recursive: true });
  fs.mkdirSync(lessonsDir, { recursive: true });
  return { base, coverDir, lessonsDir };
}

// Storage config
const storage = multer.diskStorage({
  destination: function (req, file, cb) {
    try {
      // If route includes a learning id (e.g. POST /:id/lessons) we can place directly
      const learningId = req.params && req.params.id ? req.params.id : null;

      if (learningId) {
        // Save directly into the learning folder
        const { coverDir, lessonsDir } = ensureLearningDirs(learningId);
        if (file.fieldname === 'cover' || file.fieldname === 'cover_image') {
          return cb(null, coverDir);
        }
        return cb(null, lessonsDir);
      }

      // Otherwise we are creating a new learning and need temporary storage
      fs.mkdirSync(tempDir, { recursive: true });
      return cb(null, tempDir);
    } catch (err) {
      return cb(err);
    }
  },
  filename: function (req, file, cb) {
    // Sanitize original name and prefix with timestamp for uniqueness
    const safeName = (file.originalname || 'file').replace(/\s+/g, '_').replace(/[^a-zA-Z0-9_\.-]/g, '');
    const filename = `${Date.now()}-${safeName}`;
    cb(null, filename);
  }
});

// Allowed/denied extensions (unchanged)
const allowedLessonExt = [
  '.mp4', '.mov', '.mkv', '.webm', '.avi', '.wmv', '.flv', // Video
  '.pdf', '.docx', '.doc', '.pptx', '.ppt', '.txt', '.xlsx', '.xls', // Document
  '.zip', '.rar', '.7z', // Archives
  '.mp3', '.wav', '.ogg', '.m4a', '.aac', // Audio
  '.jpg', '.jpeg', '.png', '.webp', '.gif', '.bmp' // Images
];
const disallowedExt = ['.exe', '.msi', '.sh', '.bat', '.cmd', '.com', '.vbs', '.js', '.jar', '.py', '.php'];

function categorizeFileType(filename, mimetype) {
  const ext = path.extname(filename || '').toLowerCase();
  const mime = (mimetype || '').toLowerCase();

  const videoExt = ['.mp4', '.mov', '.mkv', '.webm', '.avi', '.wmv', '.flv'];
  const videoMimes = ['video/mp4', 'video/quicktime', 'video/x-matroska', 'video/webm', 'video/x-msvideo', 'video/x-ms-wmv', 'video/x-flv'];

  const docExt = ['.pdf', '.docx', '.doc', '.pptx', '.ppt', '.txt', '.xlsx', '.xls'];
  const docMimes = ['application/pdf', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    'application/msword', 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
    'application/vnd.ms-powerpoint', 'text/plain',
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', 'application/vnd.ms-excel'];

  if (videoExt.includes(ext) || videoMimes.includes(mime)) {
    return 'Video';
  }
  if (docExt.includes(ext) || docMimes.includes(mime)) {
    return 'Document';
  }
  if (mime.startsWith('video/')) return 'Video';
  if (mime.startsWith('audio/')) return 'Document';
  if (mime.includes('pdf') || mime.includes('document') || mime.includes('presentation') || mime.includes('sheet')) {
    return 'Document';
  }
  return 'Document';
}

// fileFilter (mostly unchanged)
function fileFilter(req, file, cb) {
  try {
    const mimetype = (file.mimetype || '').toLowerCase();
    const orig = file.originalname || '';
    const ext = path.extname(orig).toLowerCase();

    console.log('Incoming file:', { field: file.fieldname, originalname: orig, mimetype, ext });

    if (ext && disallowedExt.includes(ext)) {
      return cb(new Error('Executable or unsafe file types are not allowed'), false);
    }

    if (file.fieldname === 'cover' || file.fieldname === 'cover_image') {
      const imageMimes = ['image/jpeg', 'image/png', 'image/webp', 'image/gif', 'image/bmp'];
      const imageExt = ['.jpg', '.jpeg', '.png', '.webp', '.gif', '.bmp'];

      if (imageMimes.includes(mimetype) || imageExt.includes(ext)) {
        return cb(null, true);
      }
      return cb(new Error('Only image files are allowed for cover'), false);
    }

    if (ext && allowedLessonExt.includes(ext)) {
      return cb(null, true);
    }

    if (mimetype.startsWith('video/') ||
      mimetype.startsWith('audio/') ||
      mimetype === 'application/pdf' ||
      mimetype.includes('officedocument') ||
      mimetype.includes('presentation') ||
      mimetype.includes('sheet')) {
      return cb(null, true);
    }

    if (mimetype === 'application/octet-stream') {
      if (!ext || !disallowedExt.includes(ext)) {
        return cb(null, true);
      }
      return cb(new Error('Executable or unsafe file types are not allowed'), false);
    }

    console.warn('File type not explicitly allowed, but accepting:', { originalname: orig, mimetype, ext });
    return cb(null, true);
  } catch (err) {
    console.error('fileFilter error', err);
    return cb(new Error('Invalid file'), false);
  }
}

const upload = multer({
  storage,
  limits: { fileSize: 200 * 1024 * 1024 },
  fileFilter
}).any();

// Utility: delete absolute file paths
async function cleanupFiles(paths = []) {
  for (const p of paths) {
    try {
      if (p && fs.existsSync(p)) {
        await unlinkAsync(p);
      }
    } catch (e) {
      console.warn('cleanupFiles failed for', p, e);
    }
  }
}

// -------------------- POST /learnings --------------------
router.post('/', upload, async (req, res) => {
  // All files are placed in tempDir because learning _id belum wujud
  const savedPaths = [];
  try {
    const { title, description, created_by, lessons } = req.body;

    if (!title || !description || !created_by) {
      if (Array.isArray(req.files)) await cleanupFiles(req.files.map(f => f.path));
      return res.status(400).json({ error: 'title, description, and created_by are required' });
    }

    // Parse lessons metadata
    let lessonsMeta = [];
    if (lessons) {
      try {
        lessonsMeta = JSON.parse(lessons);
        if (!Array.isArray(lessonsMeta)) {
          lessonsMeta = [];
        }
      } catch (e) {
        console.error('Error parsing lessons metadata:', e);
        lessonsMeta = [];
      }
    }

    const learning = new Learning({
      title,
      description,
      created_by,
      total_lessons: 0
    });

    // Save learning first to get _id
    await learning.save();

    // Ensure learning directories
    const learningId = learning._id.toString();
    const { base: learningDir, coverDir, lessonsDir } = ensureLearningDirs(learningId);

    // Move files from temp -> learning/<id>/cover or lessons
    const filesArray = Array.isArray(req.files) ? req.files : [];
    for (let i = 0; i < filesArray.length; i++) {
      const f = filesArray[i];
      if (!f || !f.path) continue;

      // Determine destination directory and final path
      let destDir;
      if (f.fieldname === 'cover' || f.fieldname === 'cover_image') {
        destDir = coverDir;
      } else {
        destDir = lessonsDir;
      }

      const destPath = path.join(destDir, f.filename);

      try {
        // Move file from temp to final dir (rename is atomic when same filesystem)
        await renameAsync(f.path, destPath);
        savedPaths.push(destPath);
      } catch (moveErr) {
        console.error('Failed to move file to learning dir', f.path, '->', destPath, moveErr);
        // Try copy + unlink as fallback
        try {
          fs.copyFileSync(f.path, destPath);
          await unlinkAsync(f.path);
          savedPaths.push(destPath);
        } catch (copyErr) {
          console.error('Fallback copy failed', copyErr);
          throw copyErr;
        }
      }
    }

    // After files moved, process cover and lesson docs
    // COVER
    const coverFile = savedPaths.find(p => p.includes(`${path.sep}cover${path.sep}`));
    if (coverFile) {
      // store relative path like 'uploads/learning/<id>/cover/<filename>'
      learning.cover_image_path = path.join('uploads', 'learning', learningId, 'cover', path.basename(coverFile)).replace(/\\/g, '/');
    }

    // LESSON FILES: pick files that live in lessonsDir (in same order as incoming files)
    const lessonFiles = savedPaths.filter(p => p.includes(`${path.sep}lessons${path.sep}`));
    const createdLessonIds = [];

    // Use order of lessonFiles matching filesArray order to align with lessonsMeta
    // Create lesson docs
    let lessonIndexCounter = 0;
    for (let i = 0; i < filesArray.length; i++) {
      const f = filesArray[i];
      if (!f || !f.filename) continue;
      // Skip cover entries
      if (f.fieldname === 'cover' || f.fieldname === 'cover_image') continue;

      // Determine the moved path
      const moved = path.join(lessonsDir, f.filename);
      if (!fs.existsSync(moved)) {
        console.warn('Expected moved file not found', moved);
        continue;
      }

      const meta = lessonsMeta[lessonIndexCounter] || {};
      let contentType = meta.content_type;
      if (!contentType) {
        contentType = categorizeFileType(f.originalname || f.filename, f.mimetype);
      }

      const savedPathRelative = path.join('uploads', 'learning', learningId, 'lessons', f.filename).replace(/\\/g, '/');

      const lessonDoc = new Lesson({
        learning_id: learning._id,
        title: meta.title || (f.originalname || f.filename),
        description: meta.description || '',
        content_type: contentType,
        content_path: savedPathRelative,
        order_index: typeof meta.order_index !== 'undefined' ? Number(meta.order_index) : lessonIndexCounter,
      });

      await lessonDoc.save();
      createdLessonIds.push(lessonDoc._id);
      lessonIndexCounter++;
    }

    if (createdLessonIds.length) {
      learning.lessons = learning.lessons.concat(createdLessonIds);
      learning.total_lessons = learning.lessons.length;
      learning.updated_at = new Date();
      await learning.save();
    }

    // Return populated learning
    const out = await Learning.findById(learning._id)
      .populate({
        path: 'lessons',
        options: { sort: { order_index: 1, created_at: 1 } }
      })
      .lean();

    const publicBase = process.env.STORAGE_PUBLIC_BASE_URL || '';
    if (out.cover_image_path && publicBase) {
      out.cover_image_url = `${publicBase}/${out.cover_image_path}`;
    }

    if (out.lessons && publicBase) {
      out.lessons = out.lessons.map(l => ({
        ...l,
        content_url: l.content_path ? `${publicBase}/${l.content_path}` : undefined
      }));
    }

    return res.json(out);
  } catch (err) {
    console.error('POST /learnings error', err);
    try {
      // Clean up any files we moved/left behind
      if (Array.isArray(req.files) && req.files.length) {
        // Map to actual paths (some may be in temp or moved)
        const paths = req.files.map(f => f.path).filter(Boolean);
        await cleanupFiles(paths);
      }
    } catch (cleanupErr) {
      console.warn('Error cleaning up files after failure', cleanupErr);
    }
    if (err instanceof multer.MulterError) {
      return res.status(400).json({ error: err.message });
    }
    const message = err && err.message ? err.message : 'Failed to create learning';
    return res.status(500).json({ error: message });
  }
});

// -------------------- GET /learnings --------------------
router.get('/', async (req, res) => {
  try {
    const { user_id } = req.query;
    let learnings = await Learning.find()
      .sort({ created_at: -1 })
      .limit(200)
      .populate({
        path: 'lessons',
        options: { sort: { order_index: 1 } }
      })
      .lean();

    if (user_id) {
      const learningIds = learnings.map(l => l._id.toString());

      const userProgress = await LearningProgress.find({
        user_id: user_id,
        learning_id: { $in: learningIds }
      }).lean();

      const progressMap = {};
      userProgress.forEach(p => {
        progressMap[p.learning_id.toString()] = p;
      });

      learnings = learnings.map(learning => {
        const progress = progressMap[learning._id.toString()];
        if (progress) {
          return {
            ...learning,
            progress_percentage: progress.progress_percentage,
            completed_lessons: progress.completed_lessons,
            user_progress: progress
          };
        }
        return learning;
      });
    }

    const publicBase = process.env.STORAGE_PUBLIC_BASE_URL || '';
    learnings = learnings.map(learning => {
      if (learning.cover_image_path && publicBase) {
        learning.cover_image_url = `${publicBase}/${learning.cover_image_path}`;
      }

      if (learning.lessons && publicBase) {
        learning.lessons = learning.lessons.map(lesson => ({
          ...lesson,
          content_url: lesson.content_path ? `${publicBase}/${lesson.content_path}` : undefined
        }));
      }

      return learning;
    });

    res.json(learnings);
  } catch (err) {
    console.error('GET /learnings error', err);
    res.status(500).json({ error: err.message });
  }
});

// -------------------- GET /learnings/:id --------------------
router.get('/:id', async (req, res) => {
  try {
    const id = req.params.id;
    const doc = await Learning.findById(id)
      .populate({
        path: 'lessons',
        options: { sort: { order_index: 1 } }
      })
      .lean();

    if (!doc) {
      return res.status(404).json({ error: 'Learning not found' });
    }

    const publicBase = process.env.STORAGE_PUBLIC_BASE_URL || '';
    if (doc.cover_image_path && publicBase) {
      doc.cover_image_url = `${publicBase}/${doc.cover_image_path}`;
    }

    if (doc.lessons && publicBase) {
      doc.lessons = doc.lessons.map(l => ({
        ...l,
        content_url: l.content_path ? `${publicBase}/${l.content_path}` : undefined
      }));
    }

    res.json(doc);
  } catch (err) {
    console.error('GET /learnings/:id error', err);
    res.status(500).json({ error: err.message });
  }
});

// -------------------- POST /learnings/progress --------------------
router.post('/progress', async (req, res) => {
  try {
    const { user_id, learning_id, completed_lessons } = req.body;

    const learning = await Learning.findById(learning_id);
    if (!learning) {
      return res.status(404).json({ error: 'Learning not found' });
    }

    const totalLessons = learning.total_lessons || 1;
    const progress_percentage = Math.min(100, Math.round((completed_lessons.length / totalLessons) * 100));

    const progress = await LearningProgress.findOneAndUpdate(
      { user_id, learning_id },
      {
        completed_lessons,
        progress_percentage,
        updated_at: new Date()
      },
      { upsert: true, new: true }
    );

    res.json(progress);
  } catch (err) {
    console.error('POST /learnings/progress error', err);
    res.status(500).json({ error: err.message });
  }
});

// -------------------- GET /learnings/:id/progress --------------------
router.get('/:id/progress', async (req, res) => {
  try {
    const { user_id } = req.query;
    const learningId = req.params.id;

    if (!user_id) {
      return res.status(400).json({ error: 'user_id is required' });
    }

    const progress = await LearningProgress.findOne({
      user_id: user_id,
      learning_id: learningId
    });

    res.json(progress || {
      user_id,
      learning_id: learningId,
      completed_lessons: [],
      progress_percentage: 0
    });
  } catch (err) {
    console.error('GET /learnings/:id/progress error', err);
    res.status(500).json({ error: err.message });
  }
});

// -------------------- PUT /learnings/progress/:id --------------------
router.put('/progress/:id', async (req, res) => {
  try {
    const { user_id, learning_id, completed_lessons, progress_percentage } = req.body;
    const progressId = req.params.id;

    const validatedProgress = Math.min(100, Math.max(0, progress_percentage));

    const progress = await LearningProgress.findByIdAndUpdate(
      progressId,
      {
        user_id,
        learning_id,
        completed_lessons,
        progress_percentage: validatedProgress,
        updated_at: new Date()
      },
      { new: true }
    );

    if (!progress) {
      return res.status(404).json({ error: 'Progress not found' });
    }

    res.json(progress);
  } catch (err) {
    console.error('PUT /learnings/progress/:id error', err);
    res.status(500).json({ error: err.message });
  }
});

// -------------------- POST /learnings/:id/lessons --------------------
router.post('/:id/lessons', upload, async (req, res) => {
  const savedPaths = [];
  try {
    const id = req.params.id;
    const learning = await Learning.findById(id);

    if (!learning) {
      // cleanup any uploaded files (they were saved in learning/<id>/... by storage)
      if (Array.isArray(req.files)) await cleanupFiles(req.files.map(f => f.path));
      return res.status(404).json({ error: 'Learning not found' });
    }

    const filesArray = Array.isArray(req.files) ? req.files : [];
    filesArray.forEach(f => {
      if (f && f.path) savedPaths.push(f.path);
    });

    if (!filesArray.length) {
      return res.status(400).json({ error: 'No files uploaded' });
    }

    // Parse lessons metadata
    let lessonsMeta = [];
    if (req.body.lessons) {
      try {
        lessonsMeta = JSON.parse(req.body.lessons);
        if (!Array.isArray(lessonsMeta)) {
          lessonsMeta = [];
        }
      } catch (e) {
        console.error('Error parsing lessons metadata:', e);
        lessonsMeta = [];
      }
    }

    const createdLessonIds = [];
    for (let i = 0; i < filesArray.length; i++) {
      const f = filesArray[i];

      // Skip if cover file (but if learning has no cover we set it)
      if (f.fieldname === 'cover' || f.fieldname === 'cover_image') {
        if (!learning.cover_image_path) {
          learning.cover_image_path = path.join('uploads', 'learning', id, 'cover', f.filename).replace(/\\/g, '/');
          await learning.save();
        }
        continue;
      }

      const meta = lessonsMeta[i] || {};
      let contentType = meta.content_type;
      if (!contentType) {
        contentType = categorizeFileType(f.originalname, f.mimetype);
      }

      const savedPath = path.join('uploads', 'learning', id, 'lessons', f.filename).replace(/\\/g, '/');

      const lessonDoc = new Lesson({
        learning_id: learning._id,
        title: meta.title || (f.originalname || f.filename),
        description: meta.description || '',
        content_type: contentType,
        content_path: savedPath,
        order_index: typeof meta.order_index !== 'undefined' ? Number(meta.order_index) : learning.lessons.length + createdLessonIds.length,
      });

      await lessonDoc.save();
      createdLessonIds.push(lessonDoc._id);
    }

    if (createdLessonIds.length) {
      learning.lessons = learning.lessons.concat(createdLessonIds);
      learning.total_lessons = learning.lessons.length;
      learning.updated_at = new Date();
      await learning.save();
    }

    const out = await Learning.findById(learning._id)
      .populate({
        path: 'lessons',
        options: { sort: { order_index: 1, created_at: 1 } }
      })
      .lean();

    const publicBase = process.env.STORAGE_PUBLIC_BASE_URL || '';
    if (out.cover_image_path && publicBase) {
      out.cover_image_url = `${publicBase}/${out.cover_image_path}`;
    }

    if (out.lessons && publicBase) {
      out.lessons = out.lessons.map(l => ({
        ...l,
        content_url: l.content_path ? `${publicBase}/${l.content_path}` : undefined
      }));
    }

    return res.json(out);
  } catch (err) {
    console.error('POST /learnings/:id/lessons error', err);
    try {
      if (Array.isArray(req.files)) await cleanupFiles(req.files.map(f => f.path));
      else await cleanupFiles(savedPaths);
    } catch (cleanupErr) {
      console.warn('Error cleaning up files after failure', cleanupErr);
    }
    if (err instanceof multer.MulterError) {
      return res.status(400).json({ error: err.message });
    }
    const message = err && err.message ? err.message : 'Failed to add lessons';
    return res.status(500).json({ error: message });
  }
});

module.exports = router;
