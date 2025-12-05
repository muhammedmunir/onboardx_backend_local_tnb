const express = require('express');
const router = express.Router();

router.use('/users', require('./users'));
router.use('/teams', require('./teams'));
router.use('/projects', require('./project'));
router.use('/tasks', require('./tasks'));
router.use('/events', require('./events'));
router.use('/learnings', require('./learnings'));
router.use('/office', require('./office'));
router.use('/parking', require('./parking'));
router.use('/canteen', require('./canteen'));
router.use('/folders', require('./folders'));
router.use('/files', require('./files'));
router.use("/task_manager/files", require("./taskfiles"));
router.use("/", require("./task_sections"));
router.use("/task_categories", require("./task_categories"));

module.exports = router;