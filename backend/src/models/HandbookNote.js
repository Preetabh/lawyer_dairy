const mongoose = require('mongoose');

const handbookNoteSchema = new mongoose.Schema(
  {
    owner: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    title: { type: String, required: true, trim: true },
    category: {
      type: String,
      enum: [
        'IPC to BNS',
        'Limitation Act',
        'BNSS / CrPC',
        'CPC',
        'Evidence / BSA',
        'NI Act',
        'Drafting',
        'Personal Note'
      ],
      default: 'Personal Note'
    },
    ipcSection: { type: String, default: '', trim: true },
    bnsSection: { type: String, default: '', trim: true },
    limitationPeriod: { type: String, default: '', trim: true },
    sectionRef: { type: String, default: '', trim: true },
    content: { type: String, required: true },
    sourceLabel: { type: String, default: '', trim: true },
    sourceUrl: { type: String, default: '', trim: true },
    tags: { type: [String], default: [] },
    pinned: { type: Boolean, default: false },
    isSample: { type: Boolean, default: false, index: true }
  },
  { timestamps: true }
);

module.exports = mongoose.model('HandbookNote', handbookNoteSchema);
