require('dotenv').config();
const express = require('express');
const cors = require('cors');
const mongoose = require('mongoose');
const connectDB = require('./config/db');
const User = require('./models/User');
const { createRateLimiter } = require('./middleware/rateLimit');

const authRoutes = require('./routes/auth');
const passkeyRoutes = require('./routes/passkey');
const caseRoutes = require('./routes/cases');
const clientRoutes = require('./routes/clients');
const feeRoutes = require('./routes/fees');
const reminderRoutes = require('./routes/reminders');
const documentRoutes = require('./routes/documents');
const handbookRoutes = require('./routes/handbook');
const backupRoutes = require('./routes/backup');
const importRoutes = require('./routes/import');
const adminRoutes = require('./routes/admin');

const app = express();
app.disable('x-powered-by');
app.set('trust proxy', 1);

// Production-grade HTTP security headers
app.use((_req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('Permissions-Policy', 'camera=(), microphone=(self), geolocation=()');
  res.setHeader('Cross-Origin-Resource-Policy', 'same-site');
  if (process.env.NODE_ENV === 'production') {
    res.setHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
  }
  next();
});

const allowedOrigins = [
  'https://courtregister.digenttech.in',
  'https://lawyer-dairy-n4qh.vercel.app',
  'https://lawyer-dairy.vercel.app',
  ...(process.env.CLIENT_URL
    ? process.env.CLIENT_URL.split(',').map((s) => s.trim().replace(/\/$/, ''))
    : [])
];

const LOCAL_LAN_ORIGIN =
  /^https?:\/\/(localhost|127\.0\.0\.1|10\.\d+\.\d+\.\d+|192\.168\.\d+\.\d+|172\.(1[6-9]|2\d|3[0-1])\.\d+\.\d+)(:\d+)?$/;

const VERCEL_PREVIEW_ORIGIN = /^https:\/\/lawyer-dairy(-[a-z0-9-]+)?\.vercel\.app$/i;

const corsOptions = {
  origin: (origin, cb) => {
    if (!origin) return cb(null, true);
    const cleanOrigin = origin.replace(/\/$/, '');
    if (
      allowedOrigins.includes(cleanOrigin) ||
      VERCEL_PREVIEW_ORIGIN.test(cleanOrigin) ||
      (process.env.NODE_ENV !== 'production' && LOCAL_LAN_ORIGIN.test(cleanOrigin))
    ) {
      return cb(null, true);
    }
    return cb(new Error('Not allowed by CORS'));
  },
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization']
};

app.use(cors(corsOptions));
app.options('*', cors(corsOptions));
app.use(express.json({ limit: '2mb' }));

// Rate limiters protecting auth / OTP endpoints from brute force
const authLimiter = createRateLimiter({
  windowMs: 15 * 60 * 1000,
  max: 60,
  message: 'Too many authentication requests. Please wait a few minutes.'
});
const otpLimiter = createRateLimiter({
  windowMs: 15 * 60 * 1000,
  max: 12,
  message: 'Too many OTP requests. Please try again after 15 minutes.'
});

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

// Public non-sensitive landing stats (ONLY total user count vs 200-user free launch cap)
// Cached for 30s in-memory + Cache-Control header so landing bursts never hit MongoDB repeatedly
const FREE_TRIAL_LIMIT = 200;
let publicStatsCache = { data: null, expiresAt: 0 };
app.get('/api/public/stats', async (_req, res) => {
  try {
    if (publicStatsCache.data && publicStatsCache.expiresAt > Date.now()) {
      res.setHeader('Cache-Control', 'public, max-age=30');
      return res.status(200).json(publicStatsCache.data);
    }
    await connectDB();
    const totalUsers = await User.countDocuments({});
    const freeSlotsLeft = Math.max(0, FREE_TRIAL_LIMIT - totalUsers);
    const data = {
      totalUsers,
      freeTrialLimit: FREE_TRIAL_LIMIT,
      freeSlotsLeft,
      freeTrialOpen: freeSlotsLeft > 0
    };
    publicStatsCache = { data, expiresAt: Date.now() + 30 * 1000 };
    res.setHeader('Cache-Control', 'public, max-age=30');
    res.status(200).json(data);
  } catch (err) {
    res.status(503).json({ message: 'Stats temporarily unavailable' });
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

app.use('/api/auth/send-signup-otp', otpLimiter);
app.use('/api/auth/verify-signup-otp', otpLimiter);
app.use('/api/auth/forgot-password', otpLimiter);
app.use('/api/auth/verify-otp', otpLimiter);
app.use('/api/auth/reset-password', otpLimiter);
app.use('/api/auth/passkey', authLimiter, passkeyRoutes);
app.use('/api/auth', authLimiter, authRoutes);
app.use('/api/cases', caseRoutes);
app.use('/api/clients', clientRoutes);
app.use('/api/fees', feeRoutes);
app.use('/api/reminders', reminderRoutes);
app.use('/api/documents', documentRoutes);
app.use('/api/handbook', handbookRoutes);
app.use('/api/backup', backupRoutes);
app.use('/api/import', importRoutes);
app.use('/api/admin', adminRoutes);

// 404 handler
app.use((_req, res) => {
  res.status(404).json({ message: 'API endpoint not found' });
});

// Central error handler (hides internal stack/DB details in production)
app.use((err, _req, res, _next) => {
  if (process.env.NODE_ENV !== 'production') {
    console.error(err);
  } else {
    console.error('[API Error]', err.name, err.code || '', err.status || 500, err.message);
  }
  if (err.name === 'ValidationError') {
    const msgs = Object.values(err.errors).map((e) => e.message);
    return res.status(400).json({ message: msgs.join('. ') });
  }
  if (err.name === 'CastError') {
    return res.status(400).json({ message: 'Invalid ID or parameter format' });
  }
  if (err.code === 11000) {
    return res.status(409).json({ message: 'Duplicate record already exists' });
  }
  if (err.type === 'entity.too.large') {
    return res.status(413).json({ message: 'Request payload too large' });
  }
  if (err.message === 'Not allowed by CORS') {
    return res.status(403).json({ message: 'CORS origin denied' });
  }
  const status = err.status || 500;
  const safeMessage =
    status >= 500 && process.env.NODE_ENV === 'production'
      ? 'Internal server error'
      : err.message || 'Internal server error';
  res.status(status).json({ message: safeMessage });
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
