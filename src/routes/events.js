const express = require('express');
const router = express.Router();
const Event = require('../models/Event');

// GET events by user_id
router.get('/', async (req, res) => {
  try {
    const { user_id } = req.query;
    let query = {};
    
    if (user_id) {
      query.user_id = user_id;
    }
    
    const events = await Event.find(query).sort({ date: 1 }).limit(200);
    res.json(events);
  } catch (err) {
    console.error('Error fetching events:', err);
    res.status(500).json({ error: err.message });
  }
});

// POST new event
router.post('/', async (req, res) => {
  try {
    const {
      title,
      start_time,
      end_time,
      location,
      description,
      link,
      date,
      user_id
    } = req.body;

    // Validate required fields
    if (!title || !user_id) {
      return res.status(400).json({ error: 'Title and user_id are required' });
    }

    // Parse date string to Date object
    let eventDate;
    try {
      eventDate = new Date(date);
      if (isNaN(eventDate.getTime())) {
        return res.status(400).json({ error: 'Invalid date format' });
      }
    } catch (dateError) {
      return res.status(400).json({ error: 'Invalid date format' });
    }

    const eventData = {
      title,
      start_time: start_time || '',
      end_time: end_time || '',
      location: location || '',
      description: description || '',
      link: link || '',
      date: eventDate,
      user_id
    };

    const event = new Event(eventData);
    await event.save();
    
    res.status(201).json(event);
  } catch (err) {
    console.error('Error creating event:', err);
    res.status(500).json({ error: err.message });
  }
});

// DELETE event by ID
router.delete('/:id', async (req, res) => {
  try {
    const { id } = req.params;
    
    const result = await Event.findByIdAndDelete(id);
    
    if (!result) {
      return res.status(404).json({ error: 'Event not found' });
    }
    
    res.json({ message: 'Event deleted successfully' });
  } catch (err) {
    console.error('Error deleting event:', err);
    res.status(500).json({ error: err.message });
  }
});

// UPDATE event by ID
router.put('/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const updateData = req.body;

    // If date is provided, parse it
    if (updateData.date) {
      updateData.date = new Date(updateData.date);
      if (isNaN(updateData.date.getTime())) {
        return res.status(400).json({ error: 'Invalid date format' });
      }
    }

    updateData.updated_at = new Date();

    const event = await Event.findByIdAndUpdate(
      id,
      { $set: updateData },
      { new: true, runValidators: true }
    );

    if (!event) {
      return res.status(404).json({ error: 'Event not found' });
    }

    res.json(event);
  } catch (err) {
    console.error('Error updating event:', err);
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;