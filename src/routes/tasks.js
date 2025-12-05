const express = require('express');
const router = express.Router();
const Task = require('../models/Task');

// GET tasks by user_id or project_id
router.get('/', async (req, res) => {
  try {
    const { user_id, project_id } = req.query;
    let query = {};
    
    if (user_id) {
      query.user_id = user_id;
    }
    
    if (project_id) {
      query.project_id = project_id;
    }
    
    const tasks = await Task.find(query).sort({ created_at: -1 });
    res.json(tasks);
  } catch (err) {
    console.error('Error fetching tasks:', err);
    res.status(500).json({ error: err.message });
  }
});

// POST new task
router.post('/', async (req, res) => {
  try {
    const {
      project_id,
      title,
      description,
      due_date,
      completed,
      user_id
    } = req.body;

    // Validate required fields
    if (!title || !user_id || !project_id) {
      return res.status(400).json({ error: 'Title, project_id and user_id are required' });
    }

    // Parse due_date string to Date object
    let dueDate;
    try {
      dueDate = new Date(due_date);
      if (isNaN(dueDate.getTime())) {
        return res.status(400).json({ error: 'Invalid due date format' });
      }
    } catch (dateError) {
      return res.status(400).json({ error: 'Invalid due date format' });
    }

    const taskData = {
      project_id,
      title,
      description: description || '',
      due_date: dueDate,
      completed: completed || false,
      user_id
    };

    const task = new Task(taskData);
    await task.save();
    
    res.status(201).json(task);
  } catch (err) {
    console.error('Error creating task:', err);
    res.status(500).json({ error: err.message });
  }
});

// UPDATE task by ID
router.put('/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const updateData = req.body;

    // If due_date is provided, parse it
    if (updateData.due_date) {
      updateData.due_date = new Date(updateData.due_date);
      if (isNaN(updateData.due_date.getTime())) {
        return res.status(400).json({ error: 'Invalid due date format' });
      }
    }

    updateData.updated_at = new Date();

    const task = await Task.findByIdAndUpdate(
      id,
      { $set: updateData },
      { new: true, runValidators: true }
    );

    if (!task) {
      return res.status(404).json({ error: 'Task not found' });
    }

    res.json(task);
  } catch (err) {
    console.error('Error updating task:', err);
    res.status(500).json({ error: err.message });
  }
});

// PATCH task by ID (for partial updates like completion status)
router.patch('/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const updateData = req.body;

    updateData.updated_at = new Date();

    const task = await Task.findByIdAndUpdate(
      id,
      { $set: updateData },
      { new: true, runValidators: true }
    );

    if (!task) {
      return res.status(404).json({ error: 'Task not found' });
    }

    res.json(task);
  } catch (err) {
    console.error('Error updating task:', err);
    res.status(500).json({ error: err.message });
  }
});

// DELETE task by ID
router.delete('/:id', async (req, res) => {
  try {
    const { id } = req.params;
    
    const result = await Task.findByIdAndDelete(id);
    
    if (!result) {
      return res.status(404).json({ error: 'Task not found' });
    }
    
    res.json({ message: 'Task deleted successfully' });
  } catch (err) {
    console.error('Error deleting task:', err);
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;