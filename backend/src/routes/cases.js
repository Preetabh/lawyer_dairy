const express = require('express');
const mongoose = require('mongoose');
const Case = require('../models/Case');
const Client = require('../models/Client');
const FeeTransaction = require('../models/FeeTransaction');
const Reminder = require('../models/Reminder');
const CaseDocument = require('../models/CaseDocument');
const { protect } = require('../middleware/auth');

const router = express.Router();
router.use(protect);

function startOfDay(dateStr) {
  const d = dateStr ? new Date(dateStr) : new Date();
  d.setHours(0, 0, 0, 0);
  return d;
}

function endOfDay(dateStr) {
  const d = startOfDay(dateStr);
  d.setHours(23, 59, 59, 999);
  return d;
}

function validateCnr(cnr) {
  if (!cnr) return true;
  return /^[A-Za-z0-9]{16}$/.test(cnr.trim());
}

// GET /api/cases/stats
router.get('/stats', async (req, res, next) => {
  try {
    const owner = req.user._id;
    const todayStart = startOfDay();
    const todayEnd = endOfDay();
    const tomorrowStart = new Date(todayStart);
    tomorrowStart.setDate(tomorrowStart.getDate() + 1);
    const tomorrowEnd = new Date(todayEnd);
    tomorrowEnd.setDate(tomorrowEnd.getDate() + 1);
    const weekEnd = new Date(todayEnd);
    weekEnd.setDate(weekEnd.getDate() + 7);

    const [caseAggRows, totalClients, pendingReminders, feeTxnsAgg] = await Promise.all([
      Case.aggregate([
        { $match: { owner } },
        {
          $group: {
            _id: null,
            totalCases: { $sum: 1 },
            activeCases: {
              $sum: {
                $cond: [{ $in: ['$status', ['Active', 'Adjourned', 'Stay']] }, 1, 0]
              }
            },
            todaysHearings: {
              $sum: {
                $cond: [
                  {
                    $and: [
                      { $gte: ['$nextHearingDate', todayStart] },
                      { $lte: ['$nextHearingDate', todayEnd] }
                    ]
                  },
                  1,
                  0
                ]
              }
            },
            tomorrowsHearings: {
              $sum: {
                $cond: [
                  {
                    $and: [
                      { $gte: ['$nextHearingDate', tomorrowStart] },
                      { $lte: ['$nextHearingDate', tomorrowEnd] }
                    ]
                  },
                  1,
                  0
                ]
              }
            },
            missedDates: {
              $sum: {
                $cond: [
                  {
                    $and: [
                      { $ne: ['$status', 'Disposed'] },
                      { $ne: ['$nextHearingDate', null] },
                      { $lt: ['$nextHearingDate', todayStart] }
                    ]
                  },
                  1,
                  0
                ]
              }
            },
            upcomingWeek: {
              $sum: {
                $cond: [
                  {
                    $and: [
                      { $gt: ['$nextHearingDate', todayEnd] },
                      { $lte: ['$nextHearingDate', weekEnd] }
                    ]
                  },
                  1,
                  0
                ]
              }
            },
            totalAgreed: { $sum: { $ifNull: ['$agreedFee', 0] } },
            sampleCount: { $sum: { $cond: ['$isSample', 1, 0] } }
          }
        }
      ]),
      Client.countDocuments({ owner }),
      Reminder.countDocuments({ owner, completed: false }),
      FeeTransaction.aggregate([
        { $match: { owner } },
        { $group: { _id: null, total: { $sum: { $ifNull: ['$amount', 0] } } } }
      ])
    ]);

    const cStats = caseAggRows[0] || {};
    const totalCases = cStats.totalCases || 0;
    const activeCases = cStats.activeCases || 0;
    const todaysHearings = cStats.todaysHearings || 0;
    const tomorrowsHearings = cStats.tomorrowsHearings || 0;
    const missedDates = cStats.missedDates || 0;
    const upcomingWeek = cStats.upcomingWeek || 0;
    const sampleCount = cStats.sampleCount || 0;
    const totalAgreed = cStats.totalAgreed || 0;
    const totalCollected = feeTxnsAgg[0]?.total || 0;

    res.json({
      totalCases,
      activeCases,
      todaysHearings,
      tomorrowsHearings,
      missedDates,
      upcomingWeek,
      totalClients,
      pendingReminders,
      hasSampleData: sampleCount > 0,
      fees: {
        agreed: totalAgreed,
        collected: totalCollected,
        pending: Math.max(0, totalAgreed - totalCollected)
      }
    });
  } catch (err) {
    next(err);
  }
});

async function enrichCasesWithFees(ownerId, cases) {
  if (!cases.length) return [];
  const caseIds = cases.map((c) => c._id);
  const feeAgg = await FeeTransaction.aggregate([
    { $match: { owner: ownerId, case: { $in: caseIds } } },
    { $group: { _id: '$case', paid: { $sum: '$amount' } } }
  ]);
  const paidMap = new Map(feeAgg.map((f) => [String(f._id), f.paid]));

  return cases.map((c) => {
    const obj = typeof c.toObject === 'function' ? c.toObject() : c;
    const paidFee = paidMap.get(String(obj._id)) || 0;
    const caseDueFee = Math.max(0, (obj.agreedFee || 0) - paidFee);
    const hearingDueFee = (obj.hearingHistory || []).reduce(
      (sum, h) => sum + Math.max(0, (h.feeCharged || 0) - (h.feePaid || 0)),
      0
    );
    const dueFee = caseDueFee > 0 ? caseDueFee : hearingDueFee;
    const historyDates = (obj.hearingHistory || [])
      .map((h) => (h?.date ? new Date(h.date) : null))
      .filter((d) => d && !Number.isNaN(d.getTime()))
      .sort((a, b) => b.getTime() - a.getTime());
    const previousHearingDate = historyDates[0] ? historyDates[0].toISOString() : null;
    return {
      ...obj,
      previousHearingDate,
      paidFee,
      caseDueFee,
      hearingDueFee,
      dueFee
    };
  });
}

// GET /api/cases/missed — every pending case whose nextHearingDate has passed
router.get('/missed', async (req, res, next) => {
  try {
    const todayStart = startOfDay();
    const cases = await Case.find({
      owner: req.user._id,
      status: { $ne: 'Disposed' },
      nextHearingDate: { $ne: null, $lt: todayStart }
    })
      .populate('client', 'name phone email')
      .sort({ nextHearingDate: 1 })
      .lean();

    const enriched = await enrichCasesWithFees(req.user._id, cases);
    res.json({ cases: enriched, asOf: todayStart.toISOString() });
  } catch (err) {
    next(err);
  }
});

// GET /api/cases/cause-list?date=YYYY-MM-DD
router.get('/cause-list', async (req, res, next) => {
  try {
    const dateParam = req.query.date;
    const from = startOfDay(dateParam);
    const to = endOfDay(dateParam);

    const cases = await Case.find({
      owner: req.user._id,
      nextHearingDate: { $gte: from, $lte: to }
    })
      .populate('client', 'name phone email')
      .sort({ court: 1, priority: -1, caseNumber: 1 })
      .lean();

    const enriched = await enrichCasesWithFees(req.user._id, cases);
    res.json({ date: from.toISOString(), cases: enriched });
  } catch (err) {
    next(err);
  }
});

// GET /api/cases/calendar?month=YYYY-MM
router.get('/calendar', async (req, res, next) => {
  try {
    const monthParam = req.query.month;
    const now = new Date();
    let year = now.getFullYear();
    let month = now.getMonth();
    if (monthParam && /^\d{4}-\d{2}$/.test(monthParam)) {
      const [y, m] = monthParam.split('-').map(Number);
      year = y;
      month = m - 1;
    }
    const start = new Date(year, month, 1, 0, 0, 0, 0);
    const end = new Date(year, month + 1, 0, 23, 59, 59, 999);

    const [cases, reminders] = await Promise.all([
      Case.find({
        owner: req.user._id,
        nextHearingDate: { $gte: start, $lte: end }
      })
        .select('caseNumber title court stage status priority nextHearingDate')
        .sort({ nextHearingDate: 1 }),
      Reminder.find({
        owner: req.user._id,
        dueDate: { $gte: start, $lte: end }
      })
        .populate('case', 'caseNumber title')
        .sort({ dueDate: 1 })
    ]);

    res.json({ year, month: month + 1, cases, reminders });
  } catch (err) {
    next(err);
  }
});

// GET /api/cases (with deep search & filters)
router.get('/', async (req, res, next) => {
  try {
    const { q, court, status, excludeDisposed, stage, priority, from, to } = req.query;
    const filter = { owner: req.user._id };

    if (typeof q === 'string' && q.trim()) {
      const regex = new RegExp(q.trim().slice(0, 100).replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
      filter.$or = [
        { caseNumber: regex },
        { cnr: regex },
        { title: regex },
        { partyNames: regex },
        { oppositeParty: regex },
        { court: regex },
        { bench: regex },
        { judge: regex },
        { clientPhone: regex },
        { notes: regex }
      ];
    }
    if (typeof court === 'string' && court) filter.court = court;
    if (typeof status === 'string' && status) {
      filter.status = status;
    } else if (excludeDisposed === '1' || excludeDisposed === 'true') {
      filter.status = { $ne: 'Disposed' };
    }
    if (typeof stage === 'string' && stage) filter.stage = stage;
    if (typeof priority === 'string' && priority) filter.priority = priority;
    if ((typeof from === 'string' && from) || (typeof to === 'string' && to)) {
      filter.nextHearingDate = {};
      if (typeof from === 'string' && from) filter.nextHearingDate.$gte = startOfDay(from);
      if (typeof to === 'string' && to) filter.nextHearingDate.$lte = endOfDay(to);
    }

    const sortSpec =
      status === 'Disposed'
        ? { disposalDate: -1, updatedAt: -1 }
        : { nextHearingDate: 1, updatedAt: -1 };

    const cases = await Case.find(filter)
      .populate('client', 'name phone email')
      .sort(sortSpec)
      .lean();

    const caseIds = cases.map((c) => c._id);
    const feeAgg = caseIds.length
      ? await FeeTransaction.aggregate([
          { $match: { owner: req.user._id, case: { $in: caseIds } } },
          { $group: { _id: '$case', paid: { $sum: '$amount' } } }
        ])
      : [];
    const paidMap = new Map(feeAgg.map((f) => [String(f._id), f.paid]));

    const enriched = cases.map((c) => ({
      ...c,
      paidFee: paidMap.get(String(c._id)) || 0
    }));

    res.json({ cases: enriched });
  } catch (err) {
    next(err);
  }
});

// GET /api/cases/:id
router.get('/:id', async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({ message: 'Invalid case ID' });
    }
    const item = await Case.findOne({ _id: req.params.id, owner: req.user._id }).populate(
      'client',
      'name phone email address company'
    );
    if (!item) return res.status(404).json({ message: 'Case not found' });

    const [fees, reminders, documents] = await Promise.all([
      FeeTransaction.find({ owner: req.user._id, case: item._id }).sort({ date: -1 }),
      Reminder.find({ owner: req.user._id, case: item._id }).sort({ dueDate: 1 }),
      CaseDocument.find({ owner: req.user._id, case: item._id }).sort({ createdAt: -1 })
    ]);

    const paidFee = fees.reduce((s, f) => s + f.amount, 0);
    res.json({ case: { ...item.toObject(), paidFee }, fees, reminders, documents });
  } catch (err) {
    next(err);
  }
});

// POST /api/cases
router.post('/', async (req, res, next) => {
  try {
    const {
      caseNumber,
      cnr,
      title,
      partyNames,
      oppositeParty,
      oppositeCounsel,
      client,
      clientPhone,
      court,
      bench,
      judge,
      caseType,
      stage,
      status,
      priority,
      filingDate,
      nextHearingDate,
      agreedFee,
      notes
    } = req.body;

    if (!caseNumber || !caseNumber.trim()) {
      return res.status(400).json({ message: 'Case number is required' });
    }
    if (!title || !title.trim()) {
      return res.status(400).json({ message: 'Case title is required' });
    }
    if (!court || !court.trim()) {
      return res.status(400).json({ message: 'Court name is required' });
    }
    if (cnr && !validateCnr(cnr)) {
      return res.status(400).json({ message: 'CNR must be exactly 16 letters/digits (or left blank)' });
    }
    if (agreedFee !== undefined && (Number.isNaN(Number(agreedFee)) || Number(agreedFee) < 0)) {
      return res.status(400).json({ message: 'Agreed fee must be a valid non-negative number' });
    }

    let resolvedClient = null;
    let resolvedPhone = (clientPhone || '').trim();
    if (client && mongoose.isValidObjectId(client)) {
      const cDoc = await Client.findOne({ _id: client, owner: req.user._id });
      if (cDoc) {
        resolvedClient = cDoc._id;
        if (!resolvedPhone && cDoc.phone) resolvedPhone = cDoc.phone;
      }
    }

    const created = await Case.create({
      owner: req.user._id,
      caseNumber: caseNumber.trim(),
      cnr: (cnr || '').trim().toUpperCase(),
      title: title.trim(),
      partyNames: (partyNames || '').trim(),
      oppositeParty: (oppositeParty || '').trim(),
      oppositeCounsel: (oppositeCounsel || '').trim(),
      client: resolvedClient,
      clientPhone: resolvedPhone,
      court: court.trim(),
      bench: (bench || '').trim(),
      judge: (judge || '').trim(),
      caseType: (caseType || 'Civil Suit').trim(),
      stage: (stage || 'Admission').trim(),
      status: status || 'Active',
      priority: priority || 'Normal',
      filingDate: filingDate ? new Date(filingDate) : null,
      nextHearingDate: nextHearingDate ? new Date(nextHearingDate) : null,
      agreedFee: Number(agreedFee) || 0,
      notes: notes || ''
    });

    const populated = await created.populate('client', 'name phone email');
    res.status(201).json({ case: populated });
  } catch (err) {
    next(err);
  }
});

// PUT /api/cases/:id
router.put('/:id', async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({ message: 'Invalid case ID' });
    }
    const existing = await Case.findOne({ _id: req.params.id, owner: req.user._id });
    if (!existing) return res.status(404).json({ message: 'Case not found' });

    if (req.body.cnr !== undefined && req.body.cnr && !validateCnr(req.body.cnr)) {
      return res.status(400).json({ message: 'CNR must be exactly 16 letters/digits (or left blank)' });
    }

    const allowed = [
      'caseNumber',
      'cnr',
      'title',
      'partyNames',
      'oppositeParty',
      'oppositeCounsel',
      'clientPhone',
      'court',
      'bench',
      'judge',
      'caseType',
      'stage',
      'status',
      'priority',
      'disposalRemarks',
      'notes'
    ];
    for (const field of allowed) {
      if (req.body[field] !== undefined) {
        let val = typeof req.body[field] === 'string' ? req.body[field].trim() : req.body[field];
        if (field === 'cnr' && typeof val === 'string') val = val.toUpperCase();
        existing[field] = val;
      }
    }
    if (req.body.agreedFee !== undefined) {
      const feeNum = Number(req.body.agreedFee);
      if (Number.isNaN(feeNum) || feeNum < 0) {
        return res.status(400).json({ message: 'Agreed fee must be a valid non-negative number' });
      }
      existing.agreedFee = feeNum;
    }
    if (req.body.client !== undefined) {
      if (req.body.client && mongoose.isValidObjectId(req.body.client)) {
        const cDoc = await Client.findOne({ _id: req.body.client, owner: req.user._id });
        existing.client = cDoc ? cDoc._id : null;
      } else {
        existing.client = null;
      }
    }
    if (req.body.filingDate !== undefined) {
      existing.filingDate = req.body.filingDate ? new Date(req.body.filingDate) : null;
    }
    if (req.body.nextHearingDate !== undefined) {
      existing.nextHearingDate = req.body.nextHearingDate ? new Date(req.body.nextHearingDate) : null;
    }
    if (req.body.disposalDate !== undefined) {
      existing.disposalDate = req.body.disposalDate ? new Date(req.body.disposalDate) : null;
    }

    await existing.save();
    const populated = await existing.populate('client', 'name phone email');
    res.json({ case: populated });
  } catch (err) {
    next(err);
  }
});

// POST /api/cases/:id/rollover — Record hearing (or past hearing) & optionally set next date
router.post('/:id/rollover', async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({ message: 'Invalid case ID' });
    }
    const {
      hearingDate,
      nextDate,
      stage,
      proceedings,
      judgeRemarks,
      pendingWork,
      status,
      historicalOnly,
      feeCharged,
      feePaid,
      feeMode
    } = req.body;

    if (!proceedings || !proceedings.trim()) {
      return res.status(400).json({ message: 'Please enter what happened at this hearing' });
    }

    const chargedNum = feeCharged !== undefined && feeCharged !== '' ? Number(feeCharged) : 0;
    const paidNum = feePaid !== undefined && feePaid !== '' ? Number(feePaid) : 0;
    if (Number.isNaN(chargedNum) || chargedNum < 0) {
      return res.status(400).json({ message: 'Hearing fee must be a valid non-negative number' });
    }
    if (Number.isNaN(paidNum) || paidNum < 0) {
      return res.status(400).json({ message: 'Paid amount must be a valid non-negative number' });
    }

    const existing = await Case.findOne({ _id: req.params.id, owner: req.user._id });
    if (!existing) return res.status(404).json({ message: 'Case not found' });

    const recordedDate = hearingDate
      ? new Date(hearingDate)
      : existing.nextHearingDate || new Date();

    const modeVal = paidNum > 0 ? feeMode || 'UPI' : '';
    let receiptNo = '';

    // Automatically log hearing fee payment into FeeTransaction ledger
    if (paidNum > 0) {
      receiptNo = `HR-${Date.now().toString().slice(-6)}`;
      await FeeTransaction.create({
        owner: req.user._id,
        case: existing._id,
        client: existing.client || null,
        amount: paidNum,
        date: recordedDate,
        mode: modeVal || 'UPI',
        receiptNo,
        remarks: `Hearing fee (${existing.caseNumber}) — ${(stage || existing.stage || '').trim()}`
      });
    }

    existing.hearingHistory.push({
      date: recordedDate,
      stage: (stage || existing.stage || '').trim(),
      proceedings: proceedings.trim(),
      judgeRemarks: (judgeRemarks || '').trim(),
      pendingWork: (pendingWork || '').trim(),
      nextDate: nextDate ? new Date(nextDate) : null,
      feeCharged: chargedNum,
      feePaid: paidNum,
      feeMode: modeVal,
      feeReceiptNo: receiptNo
    });

    // Keep history newest-first
    existing.hearingHistory.sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());

    if (!historicalOnly) {
      if (nextDate) {
        existing.nextHearingDate = new Date(nextDate);
      }
      if (stage && stage.trim()) existing.stage = stage.trim();
      if (status) existing.status = status;
    }

    // Automatically create a task reminder if pending work was entered
    if (!historicalOnly && pendingWork && pendingWork.trim()) {
      await Reminder.create({
        owner: req.user._id,
        case: existing._id,
        title: `${existing.caseNumber}: ${pendingWork.trim().slice(0, 80)}`,
        dueDate: nextDate ? new Date(nextDate) : new Date(),
        dueTime: '10:00',
        type: 'Hearing',
        notes: pendingWork.trim()
      });
    }

    await existing.save();
    const populated = await existing.populate('client', 'name phone email');
    res.json({ case: populated, receiptNo: receiptNo || null });
  } catch (err) {
    next(err);
  }
});

// POST /api/cases/:id/dispose — Mark case as Disposed
router.post('/:id/dispose', async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({ message: 'Invalid case ID' });
    }
    const { disposalDate, disposalRemarks } = req.body;
    const existing = await Case.findOne({ _id: req.params.id, owner: req.user._id });
    if (!existing) return res.status(404).json({ message: 'Case not found' });

    const dDate = disposalDate ? new Date(disposalDate) : new Date();
    existing.status = 'Disposed';
    existing.disposalDate = dDate;
    existing.disposalRemarks = (disposalRemarks || 'Case disposed').trim();
    existing.stage = 'Judgment / Decree';

    existing.hearingHistory.unshift({
      date: dDate,
      stage: 'Disposed',
      proceedings: existing.disposalRemarks,
      judgeRemarks: '',
      pendingWork: '',
      nextDate: null
    });

    await existing.save();
    const populated = await existing.populate('client', 'name phone email');
    res.json({ case: populated });
  } catch (err) {
    next(err);
  }
});

// DELETE /api/cases/:id
router.delete('/:id', async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({ message: 'Invalid case ID' });
    }
    const deleted = await Case.findOneAndDelete({ _id: req.params.id, owner: req.user._id });
    if (!deleted) return res.status(404).json({ message: 'Case not found' });

    await Promise.all([
      FeeTransaction.updateMany({ owner: req.user._id, case: deleted._id }, { $set: { case: null } }),
      Reminder.deleteMany({ owner: req.user._id, case: deleted._id }),
      CaseDocument.deleteMany({ owner: req.user._id, case: deleted._id })
    ]);

    res.json({ message: 'Case deleted successfully' });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
