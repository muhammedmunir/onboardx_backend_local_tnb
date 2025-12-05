// server.js (partial)
require('dotenv').config();
const express = require('express');
const morgan = require('morgan');
const cors = require('cors');
const connectDB = require('./config/db');
const routes = require('./routes');
const path = require('path'); // <-- add this

const app = express();
const PORT = process.env.PORT || 4000;

// connect DB
connectDB();

app.use(cors());
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true }));
app.use(morgan('dev'));

// Serve uploads folder (so files at src/uploads/... are accessible at /uploads/...)
app.use('/uploads', express.static(path.join(__dirname, 'uploads')));

app.get('/', (req, res) => res.json({ ok: true, msg: 'OnboardX Backend API',
  timestamp: new Date().toISOString() }));

app.use('/api', routes);

app.use((err, req, res, next) => {
  console.error('Express error handler:', err && err.message ? err.message : err);
  // Multer errors often come here; return JSON instead of HTML
  const status = err && err.status ? err.status : 400;
  res.status(status).json({ error: err.message || 'Server error' });
});

app.listen(PORT, () => console.log(`Server running on port ${PORT}`));
