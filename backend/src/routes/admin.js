const express = require('express');
const bcrypt = require('bcryptjs');
const mongoose = require('mongoose');
const User = require('../models/User');
const Case = require('../models/Case');
const Client = require('../models/Client');
const FeeTransaction = require('../models/FeeTransaction');
const Reminder = require('../models/Reminder');
const CaseDocument = require('../models/CaseDocument');
const HandbookNote = require('../models/HandbookNote');
const PasswordResetOtp = require('../models/PasswordResetOtp');
const EmailVerificationOtp = require('../models/EmailVerificationOtp');
const SiteVisit = require('../models/SiteVisit');
const { deleteFromCloudinary } = require('../utils/cloudinary');
const { protect, requireAdmin, isAdminUser, computeSubscriptionInfo } = require('../middleware/auth');

const router = express.Router();
router.use(protect, requireAdmin);

const ALLOWED_PLANS = [
  'trial',
  'monthly',
  'bimonthly',
  'quarterly',
  'halfyearly',
  'yearly',
  'lifetime',
  'custom'
];

function buildMap(rows, mapper) {
  const map = new Map();
  for (const r of rows) {
    map.set(String(r._id), mapper(r));
  }
  return map;
}

async function aggregateUsageMaps() {
  const [caseRows, clientRows, remRows, feeRows, docRows, noteRows] = await Promise.all([
    Case.aggregate([
      {
        $group: {
          _id: '$owner',
          total: { $sum: 1 },
          active: {
            $sum: { $cond: [{ $ne: ['$status', 'Disposed'] }, 1, 0] }
          },
          disposed: {
            $sum: { $cond: [{ $eq: ['$status', 'Disposed'] }, 1, 0] }
          },
          agreedFee: { $sum: { $ifNull: ['$agreedFee', 0] } }
        }
      }
    ]),
    Client.aggregate([{ $group: { _id: '$owner', count: { $sum: 1 } } }]),
    Reminder.aggregate([
      {
        $group: {
          _id: '$owner',
          total: { $sum: 1 },
          pending: { $sum: { $cond: ['$completed', 0, 1] } }
        }
      }
    ]),
    FeeTransaction.aggregate([
      {
        $group: {
          _id: '$owner',
          count: { $sum: 1 },
          collectedFee: { $sum: { $ifNull: ['$amount', 0] } }
        }
      }
    ]),
    CaseDocument.aggregate([
      {
        $group: {
          _id: '$owner',
          count: { $sum: 1 },
          bytes: { $sum: { $ifNull: ['$size', 0] } }
        }
      }
    ]),
    HandbookNote.aggregate([{ $group: { _id: '$owner', count: { $sum: 1 } } }])
  ]);

  return {
    cases: buildMap(caseRows, (r) => r),
    clients: buildMap(clientRows, (r) => r.count),
    reminders: buildMap(remRows, (r) => r),
    fees: buildMap(feeRows, (r) => r),
    docs: buildMap(docRows, (r) => r),
    notes: buildMap(noteRows, (r) => r.count)
  };
}

function formatAdminUser(u, maps) {
  const key = String(u._id);
  const c = maps.cases.get(key) || { total: 0, active: 0, disposed: 0, agreedFee: 0 };
  const rem = maps.reminders.get(key) || { total: 0, pending: 0 };
  const fee = maps.fees.get(key) || { count: 0, collectedFee: 0 };
  const doc = maps.docs.get(key) || { count: 0, bytes: 0 };
  const sub = computeSubscriptionInfo(u);

  return {
    id: u._id,
    name: u.name,
    email: u.email,
    phone: u.phone || '',
    barCouncilNo: u.barCouncilNo || '',
    chamberAddress: u.chamberAddress || '',
    avatarUrl: u.avatarUrl || '',
    emailVerified: u.emailVerified !== false,
    role: isAdminUser(u) ? 'admin' : u.role || 'user',
    accountStatus: u.accountStatus || 'active',
    createdAt: u.createdAt || null,
    lastLoginAt: u.lastLoginAt || null,
    lastOpenAt: u.lastOpenAt || null,
    subscription: {
      plan: sub.plan,
      planLabel: sub.planLabel,
      amountPaid: sub.amountPaid,
      startDate: sub.startDate,
      endDate: sub.endDate,
      notes: sub.notes,
      totalDays: sub.totalDays
    },
    subscriptionState: sub.state,
    daysRemaining: sub.daysRemaining,
    counts: {
      casesTotal: c.total || 0,
      casesActive: c.active || 0,
      casesDisposed: c.disposed || 0,
      clients: maps.clients.get(key) || 0,
      reminders: rem.total || 0,
      remindersPending: rem.pending || 0,
      documents: doc.count || 0,
      documentsBytes: doc.bytes || 0,
      feeTxns: fee.count || 0,
      handbookNotes: maps.notes.get(key) || 0,
      agreedFee: c.agreedFee || 0,
      collectedFee: fee.collectedFee || 0
    }
  };
}

function lastSixMonthsBuckets() {
  const now = new Date();
  const buckets = [];
  for (let i = 5; i >= 0; i--) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
    const label = d.toLocaleDateString('en-IN', { month: 'short' });
    buckets.push({
      key,
      label,
      year: d.getFullYear(),
      month: d.getMonth(),
      signups: 0,
      activeLogins: 0,
      casesAdded: 0,
      feesCollected: 0
    });
  }
  return buckets;
}

function monthKeyOf(value) {
  if (!value) return null;
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return null;
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}

function istDateKey(date = new Date()) {
  const ist = new Date(date.getTime() + 5.5 * 60 * 60 * 1000);
  return ist.toISOString().slice(0, 10);
}

function decodePageKey(k) {
  if (k === 'home') return '/';
  return k.replace(/__/g, '/');
}

function lastNDaysKeys(n = 7) {
  const keys = [];
  const now = new Date();
  for (let i = n - 1; i >= 0; i--) {
    const d = new Date(now.getTime() - i * 86400000);
    const key = istDateKey(d);
    const ist = new Date(d.getTime() + 5.5 * 60 * 60 * 1000);
    const label = ist.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
    keys.push({ key, label });
  }
  return keys;
}

// GET /api/admin/overview — platform totals, expiry watchlists, login metrics, site visits, and 6-month charts
router.get('/overview', async (_req, res, next) => {
  try {
    const now = new Date();
    const todayStart = new Date(now);
    todayStart.setHours(0, 0, 0, 0);
    const sevenDaysAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
    const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);
    const buckets = lastSixMonthsBuckets();
    const bucketMap = new Map(buckets.map((b) => [b.key, b]));
    const oldestStart = new Date(buckets[0].year, buckets[0].month, 1);
    const visitKeys30 = lastNDaysKeys(30);
    const visitKeys7 = visitKeys30.slice(-7);
    const todayKey = istDateKey(now);
    const yesterdayKey = istDateKey(new Date(now.getTime() - 86400000));

    const [users, maps, recentCasesForChart, recentFeesForChart, visitDocs] = await Promise.all([
      User.find({}).select('-passwordHash'),
      aggregateUsageMaps(),
      Case.find({ createdAt: { $gte: oldestStart } }).select('createdAt').lean(),
      FeeTransaction.find({ date: { $gte: oldestStart } }).select('date amount').lean(),
      SiteVisit.find({ dateKey: { $gte: visitKeys30[0].key } })
        .select('dateKey totalViews uniqueVisitors pages')
        .lean()
    ]);

    const enriched = users.map((u) => formatAdminUser(u, maps));

    const planBreakdown = {
      trial: 0,
      monthly: 0,
      bimonthly: 0,
      quarterly: 0,
      halfyearly: 0,
      yearly: 0,
      lifetime: 0,
      custom: 0
    };

    for (const u of enriched) {
      const p = u.subscription.plan || 'lifetime';
      if (planBreakdown[p] !== undefined) planBreakdown[p] += 1;

      const sKey = monthKeyOf(u.createdAt);
      if (sKey && bucketMap.has(sKey)) bucketMap.get(sKey).signups += 1;

      const lastActive = u.lastOpenAt || u.lastLoginAt;
      const lKey = monthKeyOf(lastActive);
      if (lKey && bucketMap.has(lKey)) bucketMap.get(lKey).activeLogins += 1;
    }

    for (const c of recentCasesForChart) {
      const cKey = monthKeyOf(c.createdAt);
      if (cKey && bucketMap.has(cKey)) bucketMap.get(cKey).casesAdded += 1;
    }

    for (const f of recentFeesForChart) {
      const fKey = monthKeyOf(f.date);
      if (fKey && bucketMap.has(fKey)) bucketMap.get(fKey).feesCollected += Number(f.amount || 0);
    }

    const expiringTodayList = enriched
      .filter((u) => u.accountStatus === 'active' && u.subscriptionState === 'expires_today')
      .sort((a, b) => a.name.localeCompare(b.name));

    const expiring3DaysList = enriched
      .filter(
        (u) =>
          u.accountStatus === 'active' &&
          (u.subscriptionState === 'expiring_3d')
      )
      .sort((a, b) => (a.daysRemaining ?? 99) - (b.daysRemaining ?? 99));

    const recentLogins = enriched
      .filter((u) => Boolean(u.lastOpenAt || u.lastLoginAt))
      .sort((a, b) => {
        const ta = new Date(a.lastOpenAt || a.lastLoginAt).getTime();
        const tb = new Date(b.lastOpenAt || b.lastLoginAt).getTime();
        return tb - ta;
      })
      .slice(0, 8);

    const lastActiveOf = (u) => {
      const ts = u.lastOpenAt || u.lastLoginAt;
      return ts ? new Date(ts) : null;
    };

    const stats = {
      totalUsers: enriched.length,
      adminCount: enriched.filter((u) => u.role === 'admin').length,
      activeAccounts: enriched.filter((u) => u.accountStatus === 'active').length,
      suspendedAccounts: enriched.filter((u) => u.accountStatus === 'suspended').length,
      activeSubscriptions: enriched.filter(
        (u) =>
          u.accountStatus === 'active' &&
          ['active', 'lifetime', 'expires_today', 'expiring_3d', 'expiring_soon'].includes(
            u.subscriptionState
          )
      ).length,
      expiresToday: expiringTodayList.length,
      expiring3Days: expiring3DaysList.length,
      expiringSoon: enriched.filter((u) =>
        ['expires_today', 'expiring_3d', 'expiring_soon'].includes(u.subscriptionState)
      ).length,
      expiredSubscriptions: enriched.filter((u) => u.subscriptionState === 'expired').length,
      lifetimeUsers: enriched.filter((u) => u.subscriptionState === 'lifetime').length,
      loginsToday: enriched.filter((u) => {
        const d = lastActiveOf(u);
        return d && d >= todayStart;
      }).length,
      loginsLast7Days: enriched.filter((u) => {
        const d = lastActiveOf(u);
        return d && d >= sevenDaysAgo;
      }).length,
      loginsThisMonth: enriched.filter((u) => {
        const d = lastActiveOf(u);
        return d && d >= monthStart;
      }).length,
      inactive7Days: enriched.filter((u) => {
        const d = lastActiveOf(u);
        return !d || d < sevenDaysAgo;
      }).length,
      totalCases: enriched.reduce((s, u) => s + u.counts.casesTotal, 0),
      activeCases: enriched.reduce((s, u) => s + u.counts.casesActive, 0),
      disposedCases: enriched.reduce((s, u) => s + u.counts.casesDisposed, 0),
      totalClients: enriched.reduce((s, u) => s + u.counts.clients, 0),
      totalDocuments: enriched.reduce((s, u) => s + u.counts.documents, 0),
      totalReminders: enriched.reduce((s, u) => s + u.counts.reminders, 0),
      totalAgreedFees: enriched.reduce((s, u) => s + u.counts.agreedFee, 0),
      totalCollectedFees: enriched.reduce((s, u) => s + u.counts.collectedFee, 0)
    };

    const visitMap = new Map(visitDocs.map((v) => [v.dateKey, v]));
    const todayVisit = visitMap.get(todayKey);
    const yesterdayVisit = visitMap.get(yesterdayKey);
    const dailyTrend = visitKeys7.map(({ key, label }) => {
      const row = visitMap.get(key);
      return {
        dateKey: key,
        label,
        unique: row?.uniqueVisitors || 0,
        views: row?.totalViews || 0
      };
    });
    const topPagesToday = todayVisit?.pages
      ? Object.entries(todayVisit.pages)
          .map(([k, views]) => ({ path: decodePageKey(k), views: Number(views) || 0 }))
          .sort((a, b) => b.views - a.views)
          .slice(0, 6)
      : [];

    const traffic = {
      todayUnique: todayVisit?.uniqueVisitors || 0,
      todayViews: todayVisit?.totalViews || 0,
      yesterdayUnique: yesterdayVisit?.uniqueVisitors || 0,
      yesterdayViews: yesterdayVisit?.totalViews || 0,
      last7DaysViews: dailyTrend.reduce((s, d) => s + d.views, 0),
      last7DaysUniqueSum: dailyTrend.reduce((s, d) => s + d.unique, 0),
      last30DaysViews: visitDocs.reduce((s, d) => s + (d.totalViews || 0), 0),
      dailyTrend,
      topPagesToday
    };

    res.json({
      stats,
      traffic,
      monthlyTrends: buckets.map(({ key, label, signups, activeLogins, casesAdded, feesCollected }) => ({
        key,
        label,
        signups,
        activeLogins,
        casesAdded,
        feesCollected
      })),
      planBreakdown,
      expiringTodayList,
      expiring3DaysList,
      recentLogins
    });
  } catch (err) {
    next(err);
  }
});

// GET /api/admin/users — searchable/filterable list with usage counts per advocate
router.get('/users', async (req, res, next) => {
  try {
    const q = String(req.query.q || '').trim().toLowerCase();
    const filter = String(req.query.filter || '').trim().toLowerCase();
    const planFilter = String(req.query.plan || '').trim().toLowerCase();

    const [users, maps] = await Promise.all([
      User.find({}).select('-passwordHash').sort({ createdAt: -1 }),
      aggregateUsageMaps()
    ]);

    let enriched = users.map((u) => formatAdminUser(u, maps));

    if (q) {
      enriched = enriched.filter(
        (u) =>
          u.name.toLowerCase().includes(q) ||
          u.email.toLowerCase().includes(q) ||
          u.phone.toLowerCase().includes(q) ||
          u.barCouncilNo.toLowerCase().includes(q)
      );
    }

    if (planFilter) {
      enriched = enriched.filter((u) => u.subscription.plan === planFilter);
    }

    if (filter === 'active') {
      enriched = enriched.filter(
        (u) => u.accountStatus === 'active' && u.subscriptionState !== 'expired'
      );
    } else if (filter === 'today') {
      enriched = enriched.filter((u) => u.subscriptionState === 'expires_today');
    } else if (filter === '3days') {
      enriched = enriched.filter(
        (u) =>
          u.subscriptionState === 'expires_today' ||
          u.subscriptionState === 'expiring_3d'
      );
    } else if (filter === 'expiring') {
      enriched = enriched.filter((u) =>
        ['expires_today', 'expiring_3d', 'expiring_soon'].includes(u.subscriptionState)
      );
    } else if (filter === 'expired') {
      enriched = enriched.filter((u) => u.subscriptionState === 'expired');
    } else if (filter === 'lifetime') {
      enriched = enriched.filter((u) => u.subscriptionState === 'lifetime');
    } else if (filter === 'suspended') {
      enriched = enriched.filter((u) => u.accountStatus === 'suspended');
    } else if (filter === 'admin') {
      enriched = enriched.filter((u) => u.role === 'admin');
    } else if (filter === 'inactive') {
      const sevenDaysAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);
      enriched = enriched.filter((u) => {
        const ts = u.lastOpenAt || u.lastLoginAt;
        return !ts || new Date(ts) < sevenDaysAgo;
      });
    }

    res.json({ users: enriched });
  } catch (err) {
    next(err);
  }
});

// GET /api/admin/users/:id — detailed single advocate record + recent case metadata
router.get('/users/:id', async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({ message: 'Invalid user ID' });
    }
    const [u, maps, recentCases] = await Promise.all([
      User.findById(req.params.id).select('-passwordHash'),
      aggregateUsageMaps(),
      Case.find({ owner: req.params.id })
        .select('caseNumber title court status nextHearingDate createdAt')
        .sort({ updatedAt: -1 })
        .limit(5)
    ]);
    if (!u) return res.status(404).json({ message: 'User not found' });

    res.json({
      user: formatAdminUser(u, maps),
      recentCases
    });
  } catch (err) {
    next(err);
  }
});

// PATCH /api/admin/users/:id/subscription — set validity dates, plan, and admin notes
router.patch('/users/:id/subscription', async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({ message: 'Invalid user ID' });
    }
    const user = await User.findById(req.params.id);
    if (!user) return res.status(404).json({ message: 'User not found' });

    const plan = String(req.body?.plan || user.subscription?.plan || 'custom').toLowerCase();
    if (!ALLOWED_PLANS.includes(plan)) {
      return res.status(400).json({ message: 'Invalid subscription plan.' });
    }

    const startDate = req.body?.startDate ? new Date(req.body.startDate) : null;
    const endDate = plan === 'lifetime' ? null : req.body?.endDate ? new Date(req.body.endDate) : null;

    if (startDate && Number.isNaN(startDate.getTime())) {
      return res.status(400).json({ message: 'Invalid start date.' });
    }
    if (endDate && Number.isNaN(endDate.getTime())) {
      return res.status(400).json({ message: 'Invalid expiry date.' });
    }
    if (startDate && endDate && endDate < startDate) {
      return res.status(400).json({ message: 'Expiry date must be on or after the start date.' });
    }

    const rawAmount = req.body?.amountPaid;
    let amountPaid = Number.isFinite(Number(user.subscription?.amountPaid))
      ? Math.max(0, Number(user.subscription.amountPaid))
      : 0;
    if (rawAmount !== undefined && rawAmount !== null && rawAmount !== '') {
      const parsedAmount = Number(rawAmount);
      if (!Number.isFinite(parsedAmount) || parsedAmount < 0) {
        return res.status(400).json({ message: 'Amount paid must be 0 or greater.' });
      }
      amountPaid = Math.round(parsedAmount);
    }

    const planLabel =
      typeof req.body?.planLabel === 'string'
        ? req.body.planLabel.trim().slice(0, 80)
        : user.subscription?.planLabel || '';

    user.subscription = {
      plan,
      planLabel,
      amountPaid,
      startDate: startDate || user.subscription?.startDate || new Date(),
      endDate,
      notes: typeof req.body?.notes === 'string' ? req.body.notes.trim() : user.subscription?.notes || ''
    };
    await user.save();

    const maps = await aggregateUsageMaps();
    res.json({
      message: 'Subscription validity updated.',
      user: formatAdminUser(user, maps)
    });
  } catch (err) {
    next(err);
  }
});

// PATCH /api/admin/users/:id/status — activate or suspend account
router.patch('/users/:id/status', async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({ message: 'Invalid user ID' });
    }
    const status = String(req.body?.accountStatus || '');
    if (!['active', 'suspended'].includes(status)) {
      return res.status(400).json({ message: 'Status must be active or suspended.' });
    }
    if (String(req.params.id) === String(req.user._id) && status === 'suspended') {
      return res.status(400).json({ message: 'You cannot suspend your own admin account.' });
    }

    const user = await User.findByIdAndUpdate(
      req.params.id,
      { accountStatus: status },
      { new: true }
    ).select('-passwordHash');
    if (!user) return res.status(404).json({ message: 'User not found' });

    const maps = await aggregateUsageMaps();
    res.json({
      message: status === 'suspended' ? 'Account suspended.' : 'Account reactivated.',
      user: formatAdminUser(user, maps)
    });
  } catch (err) {
    next(err);
  }
});

// PATCH /api/admin/users/:id/role — promote/demote user role
router.patch('/users/:id/role', async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({ message: 'Invalid user ID' });
    }
    const role = String(req.body?.role || '');
    if (!['user', 'admin'].includes(role)) {
      return res.status(400).json({ message: 'Role must be user or admin.' });
    }
    if (String(req.params.id) === String(req.user._id) && role !== 'admin') {
      return res.status(400).json({ message: 'You cannot remove your own admin role.' });
    }

    const user = await User.findByIdAndUpdate(
      req.params.id,
      { role },
      { new: true }
    ).select('-passwordHash');
    if (!user) return res.status(404).json({ message: 'User not found' });

    const maps = await aggregateUsageMaps();
    res.json({
      message: role === 'admin' ? 'Promoted to Admin.' : 'Changed role to Advocate.',
      user: formatAdminUser(user, maps)
    });
  } catch (err) {
    next(err);
  }
});

// PATCH /api/admin/users/:id — edit advocate profile fields
router.patch('/users/:id', async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({ message: 'Invalid user ID' });
    }
    const updates = {};
    if (typeof req.body?.name === 'string' && req.body.name.trim()) {
      updates.name = req.body.name.trim();
    }
    if (typeof req.body?.phone === 'string') {
      updates.phone = req.body.phone.trim();
    }
    if (typeof req.body?.barCouncilNo === 'string') {
      updates.barCouncilNo = req.body.barCouncilNo.trim();
    }
    if (typeof req.body?.chamberAddress === 'string') {
      updates.chamberAddress = req.body.chamberAddress.trim();
    }
    if (typeof req.body?.emailVerified === 'boolean') {
      updates.emailVerified = req.body.emailVerified;
    }

    const user = await User.findByIdAndUpdate(req.params.id, updates, { new: true }).select(
      '-passwordHash'
    );
    if (!user) return res.status(404).json({ message: 'User not found' });

    const maps = await aggregateUsageMaps();
    res.json({
      message: 'Account details updated.',
      user: formatAdminUser(user, maps)
    });
  } catch (err) {
    next(err);
  }
});

// POST /api/admin/users/:id/reset-password — set a temporary password
router.post('/users/:id/reset-password', async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({ message: 'Invalid user ID' });
    }
    const newPassword = String(req.body?.newPassword || '');
    if (newPassword.length < 6) {
      return res.status(400).json({ message: 'Temporary password must be at least 6 characters.' });
    }
    const user = await User.findById(req.params.id);
    if (!user) return res.status(404).json({ message: 'User not found' });

    user.passwordHash = await bcrypt.hash(newPassword, 10);
    await user.save();

    res.json({ message: 'Password updated by Admin.' });
  } catch (err) {
    next(err);
  }
});

// DELETE /api/admin/users/:id — permanently remove account and its owned records
router.delete('/users/:id', async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({ message: 'Invalid user ID' });
    }
    if (String(req.params.id) === String(req.user._id)) {
      return res.status(400).json({ message: 'You cannot delete your own admin account.' });
    }

    const user = await User.findById(req.params.id);
    if (!user) return res.status(404).json({ message: 'User not found' });

    const owner = user._id;
    const docsToDelete = await CaseDocument.find({ owner, storageProvider: 'cloudinary', cloudinaryPublicId: { $ne: '' } }).select('cloudinaryPublicId cloudinaryResourceType').lean();
    await Promise.all([
      Case.deleteMany({ owner }),
      Client.deleteMany({ owner }),
      FeeTransaction.deleteMany({ owner }),
      Reminder.deleteMany({ owner }),
      CaseDocument.deleteMany({ owner }),
      HandbookNote.deleteMany({ owner }),
      PasswordResetOtp.deleteMany({ email: user.email }),
      EmailVerificationOtp.deleteMany({ email: user.email }),
      User.deleteOne({ _id: owner })
    ]);
    if (user.avatarPublicId) {
      await deleteFromCloudinary(user.avatarPublicId, 'image').catch(() => {});
    }
    for (const d of docsToDelete) {
      await deleteFromCloudinary(d.cloudinaryPublicId, d.cloudinaryResourceType || 'raw').catch(() => {});
    }

    res.json({ message: `Deleted account ${user.email} and all linked records.` });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
