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
const { protect, requireAdmin, isAdminUser, computeSubscriptionInfo } = require('../middleware/auth');

const router = express.Router();
router.use(protect, requireAdmin);

const ALLOWED_PLANS = ['trial', 'monthly', 'quarterly', 'yearly', 'lifetime', 'custom'];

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
    subscription: {
      plan: sub.plan,
      startDate: sub.startDate,
      endDate: sub.endDate,
      notes: sub.notes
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

// GET /api/admin/overview — platform totals and subscription breakdown
router.get('/overview', async (_req, res, next) => {
  try {
    const [users, maps] = await Promise.all([
      User.find({}).select('-passwordHash'),
      aggregateUsageMaps()
    ]);

    const enriched = users.map((u) => formatAdminUser(u, maps));
    const stats = {
      totalUsers: enriched.length,
      adminCount: enriched.filter((u) => u.role === 'admin').length,
      activeAccounts: enriched.filter((u) => u.accountStatus === 'active').length,
      suspendedAccounts: enriched.filter((u) => u.accountStatus === 'suspended').length,
      activeSubscriptions: enriched.filter(
        (u) => u.subscriptionState === 'active' || u.subscriptionState === 'lifetime'
      ).length,
      expiringSoon: enriched.filter((u) => u.subscriptionState === 'expiring_soon').length,
      expiredSubscriptions: enriched.filter((u) => u.subscriptionState === 'expired').length,
      lifetimeUsers: enriched.filter((u) => u.subscriptionState === 'lifetime').length,
      totalCases: enriched.reduce((s, u) => s + u.counts.casesTotal, 0),
      activeCases: enriched.reduce((s, u) => s + u.counts.casesActive, 0),
      disposedCases: enriched.reduce((s, u) => s + u.counts.casesDisposed, 0),
      totalClients: enriched.reduce((s, u) => s + u.counts.clients, 0),
      totalDocuments: enriched.reduce((s, u) => s + u.counts.documents, 0),
      totalReminders: enriched.reduce((s, u) => s + u.counts.reminders, 0),
      totalAgreedFees: enriched.reduce((s, u) => s + u.counts.agreedFee, 0),
      totalCollectedFees: enriched.reduce((s, u) => s + u.counts.collectedFee, 0)
    };

    res.json({ stats });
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
    } else if (filter === 'expiring') {
      enriched = enriched.filter((u) => u.subscriptionState === 'expiring_soon');
    } else if (filter === 'expired') {
      enriched = enriched.filter((u) => u.subscriptionState === 'expired');
    } else if (filter === 'lifetime') {
      enriched = enriched.filter((u) => u.subscriptionState === 'lifetime');
    } else if (filter === 'suspended') {
      enriched = enriched.filter((u) => u.accountStatus === 'suspended');
    } else if (filter === 'admin') {
      enriched = enriched.filter((u) => u.role === 'admin');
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

    user.subscription = {
      plan,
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
    await Promise.all([
      Case.deleteMany({ owner }),
      Client.deleteMany({ owner }),
      FeeTransaction.deleteMany({ owner }),
      Reminder.deleteMany({ owner }),
      CaseDocument.deleteMany({ owner }),
      HandbookNote.deleteMany({ owner }),
      User.deleteOne({ _id: owner })
    ]);

    res.json({ message: `Deleted account ${user.email} and all linked records.` });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
