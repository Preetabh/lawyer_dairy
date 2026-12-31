const jwt = require('jsonwebtoken');
const User = require('../models/User');
const { getJwtSecret } = require('../utils/jwt');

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
  const planLabel = typeof sub.planLabel === 'string' ? sub.planLabel.trim() : '';
  const amountPaid = Number.isFinite(Number(sub.amountPaid)) ? Math.max(0, Number(sub.amountPaid)) : 0;
  const startDate = sub.startDate ? new Date(sub.startDate) : null;
  const endDate = sub.endDate ? new Date(sub.endDate) : null;

  if (isAdminUser(user) || plan === 'lifetime' || !endDate || Number.isNaN(endDate.getTime())) {
    return {
      plan: isAdminUser(user) ? 'lifetime' : plan,
      planLabel: isAdminUser(user) ? planLabel || 'Platform Admin' : planLabel,
      amountPaid,
      startDate,
      endDate: isAdminUser(user) || plan === 'lifetime' ? null : endDate,
      notes: sub.notes || '',
      state: 'lifetime',
      daysRemaining: null,
      totalDays: null
    };
  }

  const todayStart = new Date();
  todayStart.setHours(0, 0, 0, 0);
  const endDateStart = new Date(endDate);
  endDateStart.setHours(0, 0, 0, 0);
  const endDay = new Date(endDate);
  endDay.setHours(23, 59, 59, 999);

  let totalDays = null;
  if (startDate && !Number.isNaN(startDate.getTime())) {
    const startDay = new Date(startDate);
    startDay.setHours(0, 0, 0, 0);
    totalDays = Math.max(
      1,
      Math.round((endDateStart.getTime() - startDay.getTime()) / (1000 * 60 * 60 * 24))
    );
  }

  // Calendar-day difference: 0 = expires today, 1..3 = next 3 days, <0 = expired
  const daysRemaining = Math.round(
    (endDateStart.getTime() - todayStart.getTime()) / (1000 * 60 * 60 * 24)
  );

  let state = 'active';
  if (daysRemaining < 0 || endDay < todayStart) {
    state = 'expired';
  } else if (daysRemaining === 0) {
    state = 'expires_today';
  } else if (daysRemaining <= 3) {
    state = 'expiring_3d';
  } else if (daysRemaining <= 7) {
    state = 'expiring_soon';
  }

  return {
    plan,
    planLabel,
    amountPaid,
    startDate,
    endDate,
    notes: sub.notes || '',
    state,
    daysRemaining,
    totalDays
  };
}

async function protect(req, res, next) {
  try {
    const authHeader = req.headers.authorization || '';
    const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7) : null;
    if (!token) {
      return res.status(401).json({ message: 'Not authorized, token missing' });
    }
    const decoded = jwt.verify(token, getJwtSecret());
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

    // Track lastOpenAt (throttled to once every 2 minutes to avoid extra DB writes)
    const nowMs = Date.now();
    const prevOpenMs = user.lastOpenAt ? new Date(user.lastOpenAt).getTime() : 0;
    if (!prevOpenMs || nowMs - prevOpenMs > 2 * 60 * 1000) {
      const nowDate = new Date(nowMs);
      user.lastOpenAt = nowDate;
      User.findByIdAndUpdate(user._id, { lastOpenAt: nowDate }).catch(() => {});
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
