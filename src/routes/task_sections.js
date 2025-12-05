/**
 * routes/task_sections.js
 *
 * FINAL VERSION — supports:
 *  - /api/task_manager/sections/...     (sections, document types)
 *  - /api/task_templates/...            (templates: upload, list, download)
 *
 * Merged for Option A (clean + matches Flutter)
 *
 * TESTING MODE:
 *  Admin/User permissions are disabled intentionally.
 *  Replace with real auth before deployment.
 */

const express = require("express");
const router = express.Router();
const mongoose = require("mongoose");
const fs = require("fs");
const fsPromises = require("fs").promises;
const path = require("path");
const multer = require("multer");

// MODELS
const TaskSection = require("../models/TaskSection");
const TaskFile = require("../models/TaskFile");
const TaskTemplate = require("../models/TaskTemplate");

/* ------------------------------------------------------
   Helpers
------------------------------------------------------ */

async function removeFileFromDisk(filePath) {
  if (!filePath) return;
  try {
    await fsPromises.access(filePath);
    await fsPromises.unlink(filePath);
  } catch (err) {
    if (err.code !== "ENOENT") console.error("removeFile error:", err);
  }
}

/* ------------------------------------------------------
   TEMPLATE STORAGE
------------------------------------------------------ */

const templateDir = path.join(__dirname, "..", "..", "uploads", "task_templates");
if (!fs.existsSync(templateDir)) fs.mkdirSync(templateDir, { recursive: true });

const storage = multer.diskStorage({
  destination: (_, __, cb) => cb(null, templateDir),
  filename: (_, file, cb) => {
    const safeName = file.originalname.replace(/[^\w.-]/g, "_");
    cb(null, `${Date.now()}-${safeName}`);
  },
});
const upload = multer({ storage });

/* ============================================================================
   TEMPLATES API (EXPOSED AT /api/task_templates)
============================================================================ */

// GET /api/task_templates
router.get("/task_templates", async (req, res) => {
  try {
    const templates = await TaskTemplate.find().sort({ createdAt: -1 });
    res.json({ ok: true, data: templates });
  } catch (err) {
    res.status(500).json({ ok: false, message: err.message });
  }
});

// POST /api/task_templates/upload
// Testing mode: no admin check
router.post("/task_templates/upload", upload.single("file"), async (req, res) => {
  try {
    const { uid, category, description } = req.body;

    if (!uid) return res.status(400).json({ ok: false, message: "Missing uid" });
    if (!req.file) return res.status(400).json({ ok: false, message: "No file uploaded" });

    const template = new TaskTemplate({
      name: req.file.originalname,
      file_path: req.file.path,
      file_size: req.file.size,
      created_by_uid: uid,
      category: category || null,
      description: description || null,
    });

    await template.save();

    res.status(201).json({ ok: true, data: template });
  } catch (err) {
    res.status(500).json({ ok: false, message: err.message });
  }
});

// GET /api/task_templates/:id/download
router.get("/task_templates/:id/download", async (req, res) => {
  try {
    const t = await TaskTemplate.findById(req.params.id);
    if (!t) return res.status(404).json({ ok: false, message: "Template not found" });

    if (!fs.existsSync(t.file_path)) {
      return res.status(404).json({ ok: false, message: "File missing on server" });
    }

    return res.download(t.file_path, t.name);
  } catch (err) {
    res.status(500).json({ ok: false, message: err.message });
  }
});

/* ============================================================================
   SECTIONS API (EXPOSED AT /api/task_manager/sections)
============================================================================ */

// GET /api/task_manager/sections/:uid
router.get("/task_manager/sections/:uid", async (req, res) => {
  try {
    const { uid } = req.params;

    const sections = await TaskSection.find({ uid }).sort({ createdAt: 1 });
    const templates = await TaskTemplate.find().sort({ name: 1 });

    const templateSection = {
      _id: "TEMPLATES",
      name: "Templates",
      isTemplateSection: true,
      documents: [],
      categories: [],
      templates,
    };

    return res.json({
      ok: true,
      data: [templateSection, ...sections],
    });
  } catch (err) {
    res.status(500).json({ ok: false, message: err.message });
  }
});

// POST /api/task_manager/sections/create
router.post("/task_manager/sections/create", async (req, res) => {
  try {
    const { uid, name } = req.body;

    if (!uid || !name)
      return res.status(400).json({ ok: false, message: "uid + name required" });

    const exists = await TaskSection.findOne({ uid, name });
    if (exists)
      return res.status(400).json({ ok: false, message: "Section already exists" });

    const section = new TaskSection({ uid, name });
    await section.save();

    res.status(201).json({ ok: true, data: section });
  } catch (err) {
    res.status(500).json({ ok: false, message: err.message });
  }
});

// PATCH /api/task_manager/sections/:id
router.patch("/task_manager/sections/:id", async (req, res) => {
  try {
    const { name } = req.body;
    const { id } = req.params;

    if (!name) return res.status(400).json({ ok: false, message: "Missing name" });
    if (!mongoose.isValidObjectId(id))
      return res.status(400).json({ ok: false, message: "Invalid ID" });

    const section = await TaskSection.findById(id);
    if (!section) return res.status(404).json({ ok: false, message: "Not found" });

    section.name = name;
    await section.save();

    res.json({ ok: true, data: section });
  } catch (err) {
    res.status(500).json({ ok: false, message: err.message });
  }
});

// DELETE /api/task_manager/sections/:id
router.delete("/task_manager/sections/:id", async (req, res) => {
  try {
    const { id } = req.params;

    if (!mongoose.isValidObjectId(id))
      return res.status(400).json({ ok: false, message: "Invalid ID" });

    const section = await TaskSection.findById(id);
    if (!section) return res.status(404).json({ ok: false, message: "Not found" });

    const files = await TaskFile.find({ section_id: id });

    await Promise.all(files.map((f) => removeFileFromDisk(f.file_path)));
    await TaskFile.deleteMany({ section_id: id });

    await section.deleteOne();

    res.json({ ok: true, message: "Section removed" });
  } catch (err) {
    res.status(500).json({ ok: false, message: err.message });
  }
});

/* ============================================================================
   DOCUMENT TYPE ROUTES
============================================================================ */

// POST /api/task_manager/sections/:sectionId/documents
router.post("/task_manager/sections/:sectionId/documents", async (req, res) => {
  try {
    const { name } = req.body;
    const { sectionId } = req.params;

    if (!name) return res.status(400).json({ ok: false, message: "Name required" });

    const section = await TaskSection.findById(sectionId);
    if (!section) return res.status(404).json({ ok: false, message: "Section not found" });

    const exists = section.documents.find((d) => d.name === name);
    if (exists)
      return res.status(400).json({ ok: false, message: "Document type exists" });

    const doc = section.documents.create({ name });
    section.documents.push(doc);
    await section.save();

    res.status(201).json({ ok: true, data: doc });
  } catch (err) {
    res.status(500).json({ ok: false, message: err.message });
  }
});

// DELETE /api/task_manager/sections/:sectionId/documents/:docId
router.delete("/task_manager/sections/:sectionId/documents/:docId", async (req, res) => {
  try {
    const { sectionId, docId } = req.params;

    const section = await TaskSection.findById(sectionId);
    if (!section)
      return res.status(404).json({ ok: false, message: "Section not found" });

    const files = await TaskFile.find({ document_id: docId });
    await Promise.all(files.map((f) => removeFileFromDisk(f.file_path)));
    await TaskFile.deleteMany({ document_id: docId });

    section.documents.pull({ _id: docId });
    await section.save();

    res.json({ ok: true, message: "Document type deleted" });
  } catch (err) {
    res.status(500).json({ ok: false, message: err.message });
  }
});

module.exports = router;
