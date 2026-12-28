const express = require('express');
const mongoose = require('mongoose');
const FeeTransaction = require('../models/FeeTransaction');
const Case = require('../models/Case');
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
    const { caseId, clientId, amount, date, mode, receiptNo, remarks } = req.body;
    const numericAmount = Number(amount);
    if (!numericAmount || Number.isNaN(numericAmount) || numericAmount <= 0) {
      return res.status(400).json({ message: 'Payment amount must be a positive number' });
    }

    let resolvedClient = clientId && mongoose.isValidObjectId(clientId) ? clientId : null;
    let resolvedCase = caseId && mongoose.isValidObjectId(caseId) ? caseId : null;

    if (resolvedCase && !resolvedClient) {
      const c = await Case.findOne({ _id: resolvedCase, owner: req.user._id });
      if (c && c.client) resolvedClient = c.client;
    }

    const txn = await FeeTransaction.create({
      owner: req.user._id,
      case: resolvedCase,
      client: resolvedClient,
      amount: numericAmount,
      date: date ? new Date(date) : new Date(),
      mode: mode || 'UPI',
      receiptNo: (receiptNo || `RCP-${Date.now().toString().slice(-6)}`).trim(),
      remarks: remarks || ''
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
