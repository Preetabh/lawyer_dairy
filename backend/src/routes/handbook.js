const express = require('express');
const mongoose = require('mongoose');
const HandbookNote = require('../models/HandbookNote');
const { protect } = require('../middleware/auth');

const router = express.Router();
router.use(protect);

function sanitizeHttpUrl(raw) {
  const s = String(raw || '').trim();
  if (!s) return '';
  try {
    const parsed = new URL(s);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString();
    }
  } catch {
    // reject invalid/non-http URLs (prevents javascript: stored XSS)
  }
  return '';
}

// GET /api/handbook?q=...&category=...
router.get('/', async (req, res, next) => {
  try {
    const { q, category } = req.query;
    const filter = { owner: req.user._id };
    if (typeof category === 'string' && category && category !== 'All') filter.category = category;
    if (typeof q === 'string' && q.trim()) {
      const regex = new RegExp(q.trim().slice(0, 100).replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
      filter.$or = [
        { title: regex },
        { ipcSection: regex },
        { bnsSection: regex },
        { sectionRef: regex },
        { limitationPeriod: regex },
        { content: regex },
        { tags: regex }
      ];
    }

    const notes = await HandbookNote.find(filter).sort({ pinned: -1, updatedAt: -1 });
    res.json({ notes });
  } catch (err) {
    next(err);
  }
});

// POST /api/handbook
router.post('/', async (req, res, next) => {
  try {
    const {
      title,
      category,
      ipcSection,
      bnsSection,
      limitationPeriod,
      sectionRef,
      content,
      sourceLabel,
      sourceUrl,
      tags,
      pinned
    } = req.body;
    if (!title || !title.trim() || !content || !content.trim()) {
      return res.status(400).json({ message: 'Title and content are required' });
    }

    const note = await HandbookNote.create({
      owner: req.user._id,
      title: title.trim(),
      category: category || 'Personal Note',
      ipcSection: (ipcSection || '').trim(),
      bnsSection: (bnsSection || '').trim(),
      limitationPeriod: (limitationPeriod || '').trim(),
      sectionRef: (sectionRef || '').trim(),
      content: content.trim(),
      sourceLabel: (sourceLabel || '').trim(),
      sourceUrl: sanitizeHttpUrl(sourceUrl),
      tags: Array.isArray(tags)
        ? tags.map((t) => String(t).trim()).filter(Boolean)
        : typeof tags === 'string'
        ? tags.split(',').map((t) => t.trim()).filter(Boolean)
        : [],
      pinned: Boolean(pinned)
    });

    res.status(201).json({ note });
  } catch (err) {
    next(err);
  }
});

// PUT /api/handbook/:id
router.put('/:id', async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({ message: 'Invalid note ID' });
    }
    const note = await HandbookNote.findOne({ _id: req.params.id, owner: req.user._id });
    if (!note) return res.status(404).json({ message: 'Note not found' });

    [
      'title',
      'category',
      'ipcSection',
      'bnsSection',
      'limitationPeriod',
      'sectionRef',
      'content',
      'sourceLabel'
    ].forEach((f) => {
      if (req.body[f] !== undefined) {
        note[f] = typeof req.body[f] === 'string' ? req.body[f].trim() : req.body[f];
      }
    });
    if (req.body.sourceUrl !== undefined) {
      note.sourceUrl = sanitizeHttpUrl(req.body.sourceUrl);
    }
    if (req.body.tags !== undefined) {
      note.tags = Array.isArray(req.body.tags)
        ? req.body.tags.map((t) => String(t).trim()).filter(Boolean)
        : String(req.body.tags).split(',').map((t) => t.trim()).filter(Boolean);
    }
    if (req.body.pinned !== undefined) note.pinned = Boolean(req.body.pinned);

    await note.save();
    res.json({ note });
  } catch (err) {
    next(err);
  }
});

// DELETE /api/handbook/:id
router.delete('/:id', async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({ message: 'Invalid note ID' });
    }
    const deleted = await HandbookNote.findOneAndDelete({ _id: req.params.id, owner: req.user._id });
    if (!deleted) return res.status(404).json({ message: 'Note not found' });
    res.json({ message: 'Note deleted' });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
