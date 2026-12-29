require('dotenv').config();
const express = require('express');
const cors = require('cors');
const mongoose = require('mongoose');
const connectDB = require('./config/db');

const authRoutes = require('./routes/auth');
const caseRoutes = require('./routes/cases');
const clientRoutes = require('./routes/clients');
const feeRoutes = require('./routes/fees');
const reminderRoutes = require('./routes/reminders');
const documentRoutes = require('./routes/documents');
const handbookRoutes = require('./routes/handbook');
const backupRoutes = require('./routes/backup');
const importRoutes = require('./routes/import');

const app = express();

const allowedOrigins = process.env.CLIENT_URL
  ? process.env.CLIENT_URL.split(',').map((s) => s.trim().replace(/\/$/, ''))
  : [];

const LOCAL_LAN_ORIGIN =
  /^https?:\/\/(localhost|127\.0\.0\.1|10\.\d+\.\d+\.\d+|192\.168\.\d+\.\d+|172\.(1[6-9]|2\d|3[0-1])\.\d+\.\d+)(:\d+)?$/;

app.use(
  cors({
    origin: (origin, cb) => {
      if (!origin) return cb(null, true);
      const cleanOrigin = origin.replace(/\/$/, '');
      if (allowedOrigins.includes(cleanOrigin)) return cb(null, true);
      if (process.env.NODE_ENV !== 'production' && LOCAL_LAN_ORIGIN.test(cleanOrigin)) {
        return cb(null, true);
      }
      return cb(new Error('Not allowed by CORS'));
    },
    credentials: true
  })
);
app.use(express.json({ limit: '10mb' }));

function healthPayload() {
  const states = {
    0: 'disconnected',
    1: 'connected',
    2: 'connecting',
    3: 'disconnecting'
  };
  return {
    status: 'ok',
    service: 'CourtRegister API',
    version: 'v1',
    db: states[mongoose.connection.readyState] || 'unknown',
    uptime: Math.round(process.uptime()),
    time: new Date().toISOString()
  };
}

// Health check routes (no auth required)
app.get('/api/v1/health', async (_req, res) => {
  try {
    await connectDB();
    res.status(200).json(healthPayload());
  } catch (err) {
    res.status(503).json({ ...healthPayload(), status: 'degraded', error: err.message });
  }
});

app.get('/api/health', async (_req, res) => {
  try {
    await connectDB();
    res.status(200).json(healthPayload());
  } catch (err) {
    res.status(503).json({ ...healthPayload(), status: 'degraded', error: err.message });
  }
});

app.get('/', (_req, res) => {
  res.json({ status: 'ok', service: 'CourtRegister API', health: '/api/v1/health' });
});

// Ensure MongoDB connection before API routes (serverless-safe cached connection)
app.use('/api', async (_req, _res, next) => {
  try {
    await connectDB();
    next();
  } catch (err) {
    next(err);
  }
});

app.use('/api/auth', authRoutes);
app.use('/api/cases', caseRoutes);
app.use('/api/clients', clientRoutes);
app.use('/api/fees', feeRoutes);
app.use('/api/reminders', reminderRoutes);
app.use('/api/documents', documentRoutes);
app.use('/api/handbook', handbookRoutes);
app.use('/api/backup', backupRoutes);
app.use('/api/import', importRoutes);

// 404 handler
app.use((_req, res) => {
  res.status(404).json({ message: 'API endpoint not found' });
});

// Central error handler
app.use((err, _req, res, _next) => {
  console.error(err);
  if (err.name === 'ValidationError') {
    const msgs = Object.values(err.errors).map((e) => e.message);
    return res.status(400).json({ message: msgs.join('. ') });
  }
  res.status(err.status || 500).json({ message: err.message || 'Internal server error' });
});

const PORT = process.env.PORT || 5001;

if (require.main === module) {
  connectDB()
    .then(() => {
      app.listen(PORT, () => {
        console.log(`CourtRegister API running on http://localhost:${PORT}`);
      });
    })
    .catch((err) => {
      console.error('Failed to connect to MongoDB:', err.message);
      process.exit(1);
    });
}

module.exports = app;
