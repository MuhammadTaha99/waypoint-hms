require('dotenv').config();

const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');
const mongoose = require('mongoose');

const connectDB = require('./config/db');
const routes = require('./routes');
const { notFound, errorHandler } = require('./middleware/error');

if (!process.env.JWT_SECRET) {
  throw new Error('JWT_SECRET is not set');
}

const app = express();

app.set('trust proxy', 1);
app.use(helmet());

// Sirf CLIENT_URL se allowed domains lein (comma se alag, aakhir mein "/" na ho)
const isProd = process.env.NODE_ENV === 'production';
const allowedOrigins = [
  ...(isProd ? [] : ['http://localhost:5173']),
  ...(process.env.CLIENT_URL || '')
    .split(',')
    .map((s) => s.trim().replace(/\/+$/, ''))
    .filter(Boolean),
];

app.use(cors({ origin: allowedOrigins }));

// Avatar photos base64 mein jati hain, isliye 4mb rakha hai.
// (Vercel khud bhi ~4.5MB par rok deta hai.)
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

// Health check: ab database ya email ki koi detail bahar nahi jati
app.get('/api/health', (req, res) => {
  res.json({ ok: mongoose.connection.readyState === 1 });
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
    .catch((err) => {
      console.error('Database connection failed:', err.message);
      process.exit(1);
    });
}