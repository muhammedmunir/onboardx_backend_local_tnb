const express = require('express');
const router = express.Router();
const Office = require('../models/Office');

// create office
router.post('/', async (req, res) => {
  try {
    // Validate required fields
    const { work_place, lat, lng } = req.body;
    if (!work_place || lat === undefined || lng === undefined) {
      return res.status(400).json({ 
        error: 'work_place, lat, and lng are required fields' 
      });
    }

    const office = new Office(req.body);
    await office.save();
    res.json(office);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// get all offices
router.get('/', async (req, res) => {
  try {
    const offices = await Office.find();
    res.json(offices);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// get single office by ID
router.get('/:id', async (req, res) => {
  try {
    const office = await Office.findById(req.params.id);
    if (!office) return res.status(404).json({ error: 'Office not found' });
    res.json(office);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// update office
router.put('/:id', async (req, res) => {
  try {
    const office = await Office.findByIdAndUpdate(
      req.params.id,
      { ...req.body, updated_at: new Date() },
      { new: true }
    );
    if (!office) return res.status(404).json({ error: 'Office not found' });
    res.json(office);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// delete office
router.delete('/:id', async (req, res) => {
  try {
    const office = await Office.findByIdAndDelete(req.params.id);
    if (!office) return res.status(404).json({ error: 'Office not found' });
    res.json({ message: 'Office deleted successfully' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;