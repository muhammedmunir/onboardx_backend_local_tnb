///src/routes/canteen.js
const express = require('express');
const router = express.Router();
const Canteen = require('../models/Canteen');

// Helper function untuk check status buka/tutup berdasarkan waktu sekarang
function getCanteenStatus(openingTime, closingTime) {
  const now = new Date();
  const currentTime = now.getHours().toString().padStart(2, '0') + ':' + 
                     now.getMinutes().toString().padStart(2, '0');
  
  return currentTime >= openingTime && currentTime <= closingTime ? 'open' : 'closed';
}

// GET canteens by office ID
router.get('/office/:officeId', async (req, res) => {
  try {
    const { officeId } = req.params;
    
    const canteens = await Canteen.find({ office: officeId }).lean();
    
    // Add computed status based on current time
    const canteensWithStatus = canteens.map(canteen => ({
      ...canteen,
      status: getCanteenStatus(canteen.opening_time, canteen.closing_time)
    }));
    
    res.json(canteensWithStatus);
  } catch (err) {
    console.error('GET /canteen/office/:officeId error', err);
    res.status(500).json({ error: err.message });
  }
});

// GET all canteens
router.get('/', async (req, res) => {
  try {
    const canteens = await Canteen.find().lean();
    
    // Add computed status based on current time
    const canteensWithStatus = canteens.map(canteen => ({
      ...canteen,
      status: getCanteenStatus(canteen.opening_time, canteen.closing_time)
    }));
    
    res.json(canteensWithStatus);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET canteen by ID
router.get('/:id', async (req, res) => {
  try {
    const canteen = await Canteen.findById(req.params.id).lean();
    if (!canteen) return res.status(404).json({ error: 'Canteen not found' });
    
    // Add computed status
    canteen.status = getCanteenStatus(canteen.opening_time, canteen.closing_time);
    
    res.json(canteen);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// CREATE new canteen
router.post('/', async (req, res) => {
  try {
    const canteen = new Canteen(req.body);
    await canteen.save();
    
    // Add computed status
    const canteenWithStatus = canteen.toObject();
    canteenWithStatus.status = getCanteenStatus(canteen.opening_time, canteen.closing_time);
    
    res.json(canteenWithStatus);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// UPDATE canteen
router.put('/:id', async (req, res) => {
  try {
    const canteen = await Canteen.findByIdAndUpdate(
      req.params.id,
      { ...req.body, updated_at: new Date() },
      { new: true }
    );
    
    if (!canteen) return res.status(404).json({ error: 'Canteen not found' });
    
    // Add computed status
    const canteenWithStatus = canteen.toObject();
    canteenWithStatus.status = getCanteenStatus(canteen.opening_time, canteen.closing_time);
    
    res.json(canteenWithStatus);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// DELETE canteen
router.delete('/:id', async (req, res) => {
  try {
    const canteen = await Canteen.findByIdAndDelete(req.params.id);
    if (!canteen) return res.status(404).json({ error: 'Canteen not found' });
    res.json({ message: 'Canteen deleted successfully' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;