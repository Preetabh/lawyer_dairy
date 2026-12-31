const express = require('express');
const mongoose = require('mongoose');
const Reminder = require('../models/Reminder');
const Case = require('../models/Case');
const { protect } = require('../middleware/auth');

const router = express.Router();
router.use(protect);

// GET /api/reminders
router.get('/', async (req, res, next) => {
  try {
    const filter = { owner: req.user._id };
    if (req.query.status === 'pending') filter.completed = false;
    if (req.query.status === 'completed') filter.completed = true;

    const reminders = await Reminder.find(filter)
      .populate('case', 'caseNumber title court')
      .sort({ completed: 1, dueDate: 1 });

    res.json({ reminders });
  } catch (err) {
    next(err);
  }
});

// POST /api/reminders
router.post('/', async (req, res, next) => {
  try {
    const { title, caseId, dueDate, dueTime, type, notes } = req.body;
    if (!title || !title.trim()) {
      return res.status(400).json({ message: 'Reminder title is required' });
    }
    if (!dueDate) {
      return res.status(400).json({ message: 'Due date is required' });
    }

    // Strict ownership check (prevents cross-tenant IDOR data leaks via populate)
    let resolvedCase = null;
    if (caseId) {
      if (!mongoose.isValidObjectId(caseId)) {
        return res.status(400).json({ message: 'Invalid case ID' });
      }
      const ownedCase = await Case.findOne({ _id: caseId, owner: req.user._id }).select('_id');
      if (!ownedCase) {
        return res.status(404).json({ message: 'Case not found' });
      }
      resolvedCase = ownedCase._id;
    }

    const reminder = await Reminder.create({
      owner: req.user._id,
      title: title.trim().slice(0, 200),
      case: resolvedCase,
      dueDate: new Date(dueDate),
      dueTime: (dueTime || '10:00').trim().slice(0, 10),
      type: type || 'Hearing',
      notes: typeof notes === 'string' ? notes.slice(0, 2000) : ''
    });

    const populated = await reminder.populate('case', 'caseNumber title court');
    res.status(201).json({ reminder: populated });
  } catch (err) {
    next(err);
  }
});

// PATCH /api/reminders/:id/toggle
router.patch('/:id/toggle', async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({ message: 'Invalid reminder ID' });
    }
    const r = await Reminder.findOne({ _id: req.params.id, owner: req.user._id });
    if (!r) return res.status(404).json({ message: 'Reminder not found' });
    r.completed = !r.completed;
    await r.save();
    res.json({ reminder: r });
  } catch (err) {
    next(err);
  }
});

// DELETE /api/reminders/:id
router.delete('/:id', async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({ message: 'Invalid reminder ID' });
    }
    const deleted = await Reminder.findOneAndDelete({ _id: req.params.id, owner: req.user._id });
    if (!deleted) return res.status(404).json({ message: 'Reminder not found' });
    res.json({ message: 'Reminder deleted' });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
