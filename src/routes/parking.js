const express = require('express');
const router = express.Router();
const Parking = require('../models/Parking');

// Get parking by office and type
router.get('/:officeId/:type', async (req, res) => {
  try {
    const { officeId, type } = req.params;
    
    const parkingSpots = await Parking.find({ 
      office: officeId, 
      type: type 
    }).lean();

    res.json(parkingSpots);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Get all parking (for admin)
router.get('/', async (req, res) => {
  try {
    const parkingSpots = await Parking.find().lean();
    res.json(parkingSpots);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Create parking spot
router.post('/', async (req, res) => {
  try {
    const parking = new Parking(req.body);
    await parking.save();
    res.json(parking);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Update parking spot
router.put('/:id', async (req, res) => {
  try {
    const parking = await Parking.findByIdAndUpdate(
      req.params.id,
      { ...req.body, updated_at: new Date() },
      { new: true }
    );
    if (!parking) return res.status(404).json({ error: 'Parking not found' });
    res.json(parking);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Delete parking spot
router.delete('/:id', async (req, res) => {
  try {
    const parking = await Parking.findByIdAndDelete(req.params.id);
    if (!parking) return res.status(404).json({ error: 'Parking not found' });
    res.json({ message: 'Parking deleted successfully' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;