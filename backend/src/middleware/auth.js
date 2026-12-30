const jwt = require('jsonwebtoken');
const User = require('../models/User');

function getAdminEmails() {
  return String(process.env.ADMIN_EMAILS || '')
    .split(',')
    .map((s) => s.trim().toLowerCase())
    .filter(Boolean);
}

function isAdminEmail(email) {
  if (!email) return false;
  return getAdminEmails().includes(String(email).trim().toLowerCase());
}

function isAdminUser(user) {
  return Boolean(user && (user.role === 'admin' || isAdminEmail(user.email)));
}

function computeSubscriptionInfo(user) {
  const sub = user?.subscription || {};
  const plan = sub.plan || 'lifetime';
  const startDate = sub.startDate ? new Date(sub.startDate) : null;
  const endDate = sub.endDate ? new Date(sub.endDate) : null;

  if (isAdminUser(user) || plan === 'lifetime' || !endDate || Number.isNaN(endDate.getTime())) {
    return {
      plan: isAdminUser(user) ? 'lifetime' : plan,
      startDate,
      endDate: isAdminUser(user) || plan === 'lifetime' ? null : endDate,
      notes: sub.notes || '',
      state: 'lifetime',
      daysRemaining: null
    };
  }

  const todayStart = new Date();
  todayStart.setHours(0, 0, 0, 0);
  const endDay = new Date(endDate);
  endDay.setHours(23, 59, 59, 999);

  const msLeft = endDay.getTime() - Date.now();
  const daysRemaining = Math.ceil(msLeft / (1000 * 60 * 60 * 24));

  let state = 'active';
  if (endDay < todayStart) {
    state = 'expired';
  } else if (daysRemaining <= 7) {
    state = 'expiring_soon';
  }

  return {
    plan,
    startDate,
    endDate,
    notes: sub.notes || '',
    state,
    daysRemaining: state === 'expired' ? Math.min(0, daysRemaining) : Math.max(0, daysRemaining)
  };
}

async function protect(req, res, next) {
  try {
    const authHeader = req.headers.authorization || '';
    const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7) : null;
    if (!token) {
      return res.status(401).json({ message: 'Not authorized, token missing' });
    }
    const decoded = jwt.verify(
      token,
      process.env.JWT_SECRET || 'lawyer_diary_handbook_super_secret_key_2026'
    );
    const user = await User.findById(decoded.id).select('-passwordHash');
    if (!user) {
      return res.status(401).json({ message: 'User no longer exists' });
    }

    // Automatically recognize ADMIN_EMAILS configured in backend env
    if (isAdminEmail(user.email) && user.role !== 'admin') {
      user.role = 'admin';
      await User.findByIdAndUpdate(user._id, { role: 'admin' });
    }

    const admin = isAdminUser(user);
    const isAuthRoute = (req.originalUrl || '').startsWith('/api/auth/');

    if (!admin && user.accountStatus === 'suspended' && !isAuthRoute) {
      return res.status(403).json({
        code: 'ACCOUNT_SUSPENDED',
        message: 'Your account has been suspended. Please contact CourtRegister support.'
      });
    }

    if (!admin && !isAuthRoute) {
      const subInfo = computeSubscriptionInfo(user);
      if (subInfo.state === 'expired') {
        const expText = subInfo.endDate
          ? subInfo.endDate.toLocaleDateString('en-IN', {
              day: '2-digit',
              month: 'short',
              year: 'numeric'
            })
          : 'previously';
        return res.status(403).json({
          code: 'SUBSCRIPTION_EXPIRED',
          message: `Your subscription expired on ${expText}. Please contact CourtRegister support to renew.`
        });
      }
    }

    req.user = user;
    next();
  } catch (err) {
    return res.status(401).json({ message: 'Invalid or expired token' });
  }
}

function requireAdmin(req, res, next) {
  if (!isAdminUser(req.user)) {
    return res.status(403).json({ message: 'Admin access required.' });
  }
  next();
}

module.exports = {
  protect,
  requireAdmin,
  isAdminEmail,
  isAdminUser,
  computeSubscriptionInfo
};
