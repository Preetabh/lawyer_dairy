const express = require('express');
const mongoose = require('mongoose');
const Client = require('../models/Client');
const Case = require('../models/Case');
const FeeTransaction = require('../models/FeeTransaction');
const { protect } = require('../middleware/auth');

const router = express.Router();
router.use(protect);

// GET /api/clients
router.get('/', async (req, res, next) => {
  try {
    const q = typeof req.query.q === 'string' ? req.query.q.trim().slice(0, 100) : '';
    const filter = { owner: req.user._id };
    if (q) {
      const regex = new RegExp(q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
      filter.$or = [{ name: regex }, { phone: regex }, { email: regex }, { company: regex }];
    }

    const clients = await Client.find(filter).sort({ name: 1 });
    const [caseAgg, feeAgg] = await Promise.all([
      Case.aggregate([
        { $match: { owner: req.user._id, client: { $ne: null } } },
        {
          $group: {
            _id: '$client',
            caseCount: { $sum: 1 },
            agreed: { $sum: '$agreedFee' }
          }
        }
      ]),
      FeeTransaction.aggregate([
        { $match: { owner: req.user._id, client: { $ne: null } } },
        { $group: { _id: '$client', paid: { $sum: '$amount' } } }
      ])
    ]);

    const caseMap = new Map(caseAgg.map((c) => [String(c._id), c]));
    const feeMap = new Map(feeAgg.map((f) => [String(f._id), f.paid]));

    const enriched = clients.map((cl) => {
      const cStats = caseMap.get(String(cl._id)) || { caseCount: 0, agreed: 0 };
      const paid = feeMap.get(String(cl._id)) || 0;
      return {
        ...cl.toObject(),
        caseCount: cStats.caseCount,
        totalAgreed: cStats.agreed,
        totalPaid: paid,
        pendingBalance: Math.max(0, cStats.agreed - paid)
      };
    });

    res.json({ clients: enriched });
  } catch (err) {
    next(err);
  }
});

// GET /api/clients/:id
router.get('/:id', async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({ message: 'Invalid client ID' });
    }
    const client = await Client.findOne({ _id: req.params.id, owner: req.user._id });
    if (!client) return res.status(404).json({ message: 'Client not found' });

    const [cases, fees] = await Promise.all([
      Case.find({ owner: req.user._id, client: client._id }).sort({ nextHearingDate: 1 }),
      FeeTransaction.find({ owner: req.user._id, client: client._id })
        .populate('case', 'caseNumber title')
        .sort({ date: -1 })
    ]);

    res.json({ client, cases, fees });
  } catch (err) {
    next(err);
  }
});

// POST /api/clients
router.post('/', async (req, res, next) => {
  try {
    const { name, phone, email, address, company, notes } = req.body;
    if (!name || !name.trim()) {
      return res.status(400).json({ message: 'Client name is required' });
    }
    if (email && !/^\S+@\S+\.\S+$/.test(email)) {
      return res.status(400).json({ message: 'Please enter a valid email address' });
    }

    const client = await Client.create({
      owner: req.user._id,
      name: name.trim(),
      phone: (phone || '').trim(),
      email: (email || '').trim(),
      address: (address || '').trim(),
      company: (company || '').trim(),
      notes: notes || ''
    });

    res.status(201).json({ client });
  } catch (err) {
    next(err);
  }
});

// PUT /api/clients/:id
router.put('/:id', async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({ message: 'Invalid client ID' });
    }
    const client = await Client.findOne({ _id: req.params.id, owner: req.user._id });
    if (!client) return res.status(404).json({ message: 'Client not found' });

    ['name', 'phone', 'email', 'address', 'company', 'notes'].forEach((f) => {
      if (req.body[f] !== undefined) {
        client[f] = typeof req.body[f] === 'string' ? req.body[f].trim() : req.body[f];
      }
    });
    await client.save();
    res.json({ client });
  } catch (err) {
    next(err);
  }
});

// DELETE /api/clients/:id
router.delete('/:id', async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({ message: 'Invalid client ID' });
    }
    const deleted = await Client.findOneAndDelete({ _id: req.params.id, owner: req.user._id });
    if (!deleted) return res.status(404).json({ message: 'Client not found' });

    await Case.updateMany({ owner: req.user._id, client: deleted._id }, { $set: { client: null } });
    res.json({ message: 'Client deleted successfully' });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
