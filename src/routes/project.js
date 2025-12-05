const express = require('express');
const router = express.Router();
const Project = require('../models/Project');
const Task = require('../models/Task');

// GET projects by user_id
router.get('/', async (req, res) => {
  try {
    const { user_id } = req.query;
    let query = {};
    
    if (user_id) {
      query.user_id = user_id;
    }
    
    const projects = await Project.find(query).sort({ created_at: -1 });
    res.json(projects);
  } catch (err) {
    console.error('Error fetching projects:', err);
    res.status(500).json({ error: err.message });
  }
});

// POST new project
router.post('/', async (req, res) => {
  try {
    const {
      title,
      start_date,
      end_date,
      user_id
    } = req.body;

    // Validate required fields
    if (!title || !user_id) {
      return res.status(400).json({ error: 'Title and user_id are required' });
    }

    // Parse date strings to Date objects
    let startDate, endDate;
    try {
      startDate = new Date(start_date);
      endDate = new Date(end_date);
      
      if (isNaN(startDate.getTime()) || isNaN(endDate.getTime())) {
        return res.status(400).json({ error: 'Invalid date format' });
      }
    } catch (dateError) {
      return res.status(400).json({ error: 'Invalid date format' });
    }

    const projectData = {
      title,
      start_date: startDate,
      end_date: endDate,
      user_id
    };

    const project = new Project(projectData);
    await project.save();
    
    res.status(201).json(project);
  } catch (err) {
    console.error('Error creating project:', err);
    res.status(500).json({ error: err.message });
  }
});

// DELETE project by ID
router.delete('/:id', async (req, res) => {
  try {
    const { id } = req.params;
    
    const result = await Project.findByIdAndDelete(id);
    
    if (!result) {
      return res.status(404).json({ error: 'Project not found' });
    }
    
    res.json({ message: 'Project deleted successfully' });
  } catch (err) {
    console.error('Error deleting project:', err);
    res.status(500).json({ error: err.message });
  }
});

// UPDATE project by ID
router.put('/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const updateData = req.body;

    // If dates are provided, parse them
    if (updateData.start_date) {
      updateData.start_date = new Date(updateData.start_date);
      if (isNaN(updateData.start_date.getTime())) {
        return res.status(400).json({ error: 'Invalid start date format' });
      }
    }

    if (updateData.end_date) {
      updateData.end_date = new Date(updateData.end_date);
      if (isNaN(updateData.end_date.getTime())) {
        return res.status(400).json({ error: 'Invalid end date format' });
      }
    }

    updateData.updated_at = new Date();

    const project = await Project.findByIdAndUpdate(
      id,
      { $set: updateData },
      { new: true, runValidators: true }
    );

    if (!project) {
      return res.status(404).json({ error: 'Project not found' });
    }

    res.json(project);
  } catch (err) {
    console.error('Error updating project:', err);
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;