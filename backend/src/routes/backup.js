const express = require('express');
const Case = require('../models/Case');
const Client = require('../models/Client');
const FeeTransaction = require('../models/FeeTransaction');
const Reminder = require('../models/Reminder');
const HandbookNote = require('../models/HandbookNote');
const { protect } = require('../middleware/auth');

const router = express.Router();
router.use(protect);

// GET /api/backup/export
router.get('/export', async (req, res, next) => {
  try {
    const owner = req.user._id;
    const [clients, cases, fees, reminders, handbook] = await Promise.all([
      Client.find({ owner }).lean(),
      Case.find({ owner }).lean(),
      FeeTransaction.find({ owner }).lean(),
      Reminder.find({ owner }).lean(),
      HandbookNote.find({ owner }).lean()
    ]);

    res.json({
      app: 'NyayaLedger',
      version: 2,
      exportedAt: new Date().toISOString(),
      advocate: req.user.name,
      data: { clients, cases, fees, reminders, handbook }
    });
  } catch (err) {
    next(err);
  }
});

// DELETE /api/backup/sample-data — Remove all seeded sample records for this user
router.delete('/sample-data', async (req, res, next) => {
  try {
    const owner = req.user._id;
    const [cRes, clRes, fRes, rRes, hRes] = await Promise.all([
      Case.deleteMany({ owner, isSample: true }),
      Client.deleteMany({ owner, isSample: true }),
      FeeTransaction.deleteMany({ owner, isSample: true }),
      Reminder.deleteMany({ owner, isSample: true }),
      HandbookNote.deleteMany({ owner, isSample: true })
    ]);

    res.json({
      message: 'Sample data removed cleanly.',
      removed: {
        cases: cRes.deletedCount,
        clients: clRes.deletedCount,
        fees: fRes.deletedCount,
        reminders: rRes.deletedCount,
        handbook: hRes.deletedCount
      }
    });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
