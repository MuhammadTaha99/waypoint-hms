require('dotenv').config();

const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');
const mongoose = require('mongoose');

const connectDB = require('./config/db');
const routes = require('./routes');
const { mailConfigured } = require('./utils/mailer');
const { notFound, errorHandler } = require('./middleware/error');

if (!process.env.JWT_SECRET) {
  throw new Error('JWT_SECRET is not set');
}

const app = express();

app.set('trust proxy', 1);
app.use(helmet());

const allowedOrigins = [
  'http://localhost:5173',
  'https://waypoint-hms-frontend.vercel.app',
  ...(process.env.CLIENT_URL || '')
    .split(',')
    .map(s => s.trim().replace(/\/+$/, ''))
    .filter(Boolean)
];

app.use(cors({ origin: allowedOrigins }));

app.use(express.json({ limit: '4mb' }));

if (process.env.NODE_ENV !== 'test') {
  app.use(morgan('dev'));
}

// Vercel par har request se pehle database connect karein
let dbPromise;

app.use('/api', async (req, res, next) => {
  try {
    if (!dbPromise) dbPromise = connectDB();
    await dbPromise;
    next();
  } catch (err) {
    dbPromise = null;
    next(err);
  }
});

app.get('/api/health', (req, res) => {
  res.json({
    ok: true,
    database: mongoose.connection.readyState === 1
      ? 'connected'
      : 'disconnected',
    email: mailConfigured() ? 'configured' : 'not configured'
  });
});

app.use('/api', routes);
app.use(notFound);
app.use(errorHandler);

// Export Express app for Vercel
module.exports = app;

// Local development
if (require.main === module) {
  const migrate = require('./utils/migrate');

  connectDB()
    .then(() => migrate())
    .then(() => {
      const PORT = process.env.PORT || 5000;

      app.listen(PORT, () => {
        console.log(`Waypoint API running on port ${PORT}`);
      });
    })
    .catch(err => {
      console.error('Database connection failed:', err.message);
      process.exit(1);
    });
}