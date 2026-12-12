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
const migrate = require('./utils/migrate');

if (!process.env.JWT_SECRET) { console.error('JWT_SECRET is not set. Add it to backend/.env (see .env.example).'); process.exit(1); }

const app = express();
app.set('trust proxy', 1);
app.use(helmet());
app.use(cors({ origin: (process.env.CLIENT_URL || 'http://localhost:5173').split(',').map((s) => s.trim()) }));
app.use(express.json({ limit: '4mb' }));
if (process.env.NODE_ENV !== 'test') app.use(morgan('dev'));

app.get('/api/health', (req, res) => res.json({ ok: true, database: mongoose.connection.readyState === 1 ? 'connected' : 'disconnected', email: mailConfigured() ? 'configured' : 'not configured' }));
app.use('/api', routes);
app.use(notFound);
app.use(errorHandler);

const PORT = process.env.PORT || 5000;
connectDB()
  .then(() => migrate())
  .then(() => app.listen(PORT, () => console.log(`Waypoint API running on http://localhost:${PORT}  (email: ${mailConfigured() ? 'ON' : 'OFF - set MAIL_USER/MAIL_PASS'})`)))
  .catch((err) => { console.error(`Database connection failed: ${err.message}`); process.exit(1); });
