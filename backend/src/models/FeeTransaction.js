const mongoose = require('mongoose');

const feeTransactionSchema = new mongoose.Schema(
  {
    owner: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    case: { type: mongoose.Schema.Types.ObjectId, ref: 'Case', default: null },
    client: { type: mongoose.Schema.Types.ObjectId, ref: 'Client', default: null },
    amount: { type: Number, required: true, min: 0 },
    date: { type: Date, required: true, default: Date.now },
    mode: {
      type: String,
      enum: ['Cash', 'UPI', 'Bank Transfer', 'Cheque', 'Online'],
      default: 'UPI'
    },
    receiptNo: { type: String, default: '', trim: true },
    remarks: { type: String, default: '' },
    isSample: { type: Boolean, default: false, index: true }
  },
  { timestamps: true }
);

module.exports = mongoose.model('FeeTransaction', feeTransactionSchema);
