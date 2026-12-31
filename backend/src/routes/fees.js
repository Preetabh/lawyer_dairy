const express = require('express');
const mongoose = require('mongoose');
const FeeTransaction = require('../models/FeeTransaction');
const Case = require('../models/Case');
const Client = require('../models/Client');
const { protect } = require('../middleware/auth');

const router = express.Router();
router.use(protect);

// GET /api/fees
router.get('/', async (req, res, next) => {
  try {
    const filter = { owner: req.user._id };
    if (req.query.caseId && mongoose.isValidObjectId(req.query.caseId)) {
      filter.case = req.query.caseId;
    }
    if (req.query.clientId && mongoose.isValidObjectId(req.query.clientId)) {
      filter.client = req.query.clientId;
    }

    const [transactions, cases] = await Promise.all([
      FeeTransaction.find(filter)
        .populate('case', 'caseNumber title agreedFee court')
        .populate('client', 'name phone email')
        .sort({ date: -1, createdAt: -1 }),
      Case.find({ owner: req.user._id }).select('caseNumber title agreedFee client').populate('client', 'name phone')
    ]);

    const totalAgreed = cases.reduce((s, c) => s + (c.agreedFee || 0), 0);
    const totalCollected = transactions.reduce((s, t) => s + (t.amount || 0), 0);

    // Per-case dues breakdown
    const paidByCase = new Map();
    for (const t of transactions) {
      if (t.case) {
        const key = String(t.case._id);
        paidByCase.set(key, (paidByCase.get(key) || 0) + (t.amount || 0));
      }
    }
    const caseDues = cases
      .map((c) => {
        const paid = paidByCase.get(String(c._id)) || 0;
        const agreed = c.agreedFee || 0;
        return {
          _id: c._id,
          caseNumber: c.caseNumber,
          title: c.title,
          client: c.client,
          agreedFee: agreed,
          paidFee: paid,
          dueFee: Math.max(0, agreed - paid)
        };
      })
      .filter((c) => c.agreedFee > 0 || c.paidFee > 0);

    res.json({
      transactions,
      caseDues,
      summary: {
        totalAgreed,
        totalCollected,
        pending: Math.max(0, totalAgreed - totalCollected)
      }
    });
  } catch (err) {
    next(err);
  }
});

// POST /api/fees
router.post('/', async (req, res, next) => {
  try {
    const {
      caseId,
      clientId,
      amount,
      date,
      mode,
      payment_mode,
      paymentType,
      payment_type,
      totalDecidedFee,
      total_decided_fee,
      receiptNo,
      remarks,
      notes
    } = req.body;
    const numericAmount = Number(amount);
    if (!numericAmount || Number.isNaN(numericAmount) || numericAmount <= 0) {
      return res.status(400).json({ message: 'Payment amount must be a positive number' });
    }

    let resolvedClient = null;
    let resolvedCase = null;
    let caseAgreedFee = Number(totalDecidedFee ?? total_decided_fee ?? 0) || 0;

    if (caseAgreedFee < 0 || Number.isNaN(caseAgreedFee)) {
      return res.status(400).json({ message: 'Total fee must be a valid non-negative number' });
    }

    // Strict ownership checks (prevents cross-tenant IDOR data leaks via populate)
    if (caseId) {
      if (!mongoose.isValidObjectId(caseId)) {
        return res.status(400).json({ message: 'Invalid case ID' });
      }
      const c = await Case.findOne({ _id: caseId, owner: req.user._id });
      if (!c) {
        return res.status(404).json({ message: 'Case not found' });
      }
      resolvedCase = c._id;
      if (c.client) resolvedClient = c.client;
      if (caseAgreedFee > 0 && c.agreedFee !== caseAgreedFee) {
        c.agreedFee = caseAgreedFee;
        await c.save();
      } else {
        caseAgreedFee = c.agreedFee || 0;
      }
    }

    if (clientId) {
      if (!mongoose.isValidObjectId(clientId)) {
        return res.status(400).json({ message: 'Invalid client ID' });
      }
      const cl = await Client.findOne({ _id: clientId, owner: req.user._id });
      if (!cl) {
        return res.status(404).json({ message: 'Client not found' });
      }
      resolvedClient = cl._id;
    }

    const validPaymentTypes = ['Advance', 'Appearance Fee', 'Clerk/Typing Expense', 'Final'];
    const rawType = paymentType || payment_type || 'Advance';
    const resolvedPaymentType = validPaymentTypes.includes(rawType) ? rawType : 'Advance';

    const validModes = ['Cash', 'UPI', 'Bank', 'Bank Transfer', 'Cheque', 'Online'];
    const rawMode = mode || payment_mode || 'UPI';
    const resolvedMode = validModes.includes(rawMode) ? rawMode : 'UPI';

    const txn = await FeeTransaction.create({
      owner: req.user._id,
      case: resolvedCase,
      client: resolvedClient,
      totalDecidedFee: caseAgreedFee,
      amount: numericAmount,
      date: date ? new Date(date) : new Date(),
      paymentType: resolvedPaymentType,
      mode: resolvedMode,
      receiptNo: (receiptNo || `RCP-${Date.now().toString().slice(-6)}`).trim(),
      remarks: (remarks ?? notes ?? '').trim()
    });

    const populated = await FeeTransaction.findById(txn._id)
      .populate('case', 'caseNumber title agreedFee court')
      .populate('client', 'name phone email');

    res.status(201).json({ transaction: populated });
  } catch (err) {
    next(err);
  }
});

// DELETE /api/fees/:id
router.delete('/:id', async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({ message: 'Invalid transaction ID' });
    }
    const deleted = await FeeTransaction.findOneAndDelete({ _id: req.params.id, owner: req.user._id });
    if (!deleted) return res.status(404).json({ message: 'Fee transaction not found' });
    res.json({ message: 'Fee record deleted' });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
