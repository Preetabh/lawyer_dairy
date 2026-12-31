const mongoose = require('mongoose');

const clientSchema = new mongoose.Schema(
  {
    owner: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    name: { type: String, required: true, trim: true },
    phone: { type: String, default: '', trim: true },
    email: { type: String, default: '', trim: true },
    address: { type: String, default: '', trim: true },
    company: { type: String, default: '', trim: true },
    notes: { type: String, default: '' },
    isSample: { type: Boolean, default: false, index: true }
  },
  { timestamps: true }
);

clientSchema.index({ owner: 1, name: 1 });

module.exports = mongoose.model('Client', clientSchema);
