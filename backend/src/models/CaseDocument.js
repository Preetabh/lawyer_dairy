const mongoose = require('mongoose');

const caseDocumentSchema = new mongoose.Schema(
  {
    owner: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    case: { type: mongoose.Schema.Types.ObjectId, ref: 'Case', required: true, index: true },
    title: { type: String, required: true, trim: true },
    category: {
      type: String,
      enum: ['Pleading', 'Order / Judgment', 'Evidence', 'Vakalatnama', 'Notice', 'Identity / KYC', 'Receipt', 'Other'],
      default: 'Other'
    },
    originalName: { type: String, required: true },
    storedName: { type: String, default: '' },
    storageProvider: { type: String, enum: ['local', 'cloudinary'], default: 'local' },
    cloudinaryPublicId: { type: String, default: '' },
    cloudinaryResourceType: { type: String, default: 'raw' },
    fileUrl: { type: String, default: '' },
    mimeType: { type: String, required: true },
    size: { type: Number, required: true },
    notes: { type: String, default: '' }
  },
  { timestamps: true }
);

caseDocumentSchema.index({ owner: 1, case: 1, createdAt: -1 });

module.exports = mongoose.model('CaseDocument', caseDocumentSchema);
