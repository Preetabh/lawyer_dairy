const mongoose = require('mongoose');

const feeTransactionSchema = new mongoose.Schema(
  {
    owner: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    case: { type: mongoose.Schema.Types.ObjectId, ref: 'Case', default: null },
    client: { type: mongoose.Schema.Types.ObjectId, ref: 'Client', default: null },
    totalDecidedFee: { type: Number, default: 0, min: 0 },
    amount: { type: Number, required: true, min: 0 },
    date: { type: Date, required: true, default: Date.now },
    paymentType: {
      type: String,
      enum: ['Advance', 'Appearance Fee', 'Clerk/Typing Expense', 'Final'],
      default: 'Advance'
    },
    mode: {
      type: String,
      enum: ['Cash', 'UPI', 'Bank', 'Bank Transfer', 'Cheque', 'Online'],
      default: 'UPI'
    },
    receiptNo: { type: String, default: '', trim: true },
    remarks: { type: String, default: '' },
    isSample: { type: Boolean, default: false, index: true }
  },
  {
    timestamps: true,
    collection: 'fee_transactions',
    toJSON: { virtuals: true },
    toObject: { virtuals: true }
  }
);

// Virtual snake-case aliases matching Feature 2 spec naming
feeTransactionSchema.virtual('case_id').get(function () {
  return this.case || null;
});
feeTransactionSchema.virtual('total_decided_fee').get(function () {
  return this.totalDecidedFee || 0;
});
feeTransactionSchema.virtual('payment_type').get(function () {
  return this.paymentType || 'Advance';
});
feeTransactionSchema.virtual('payment_mode').get(function () {
  return this.mode || 'UPI';
});
feeTransactionSchema.virtual('notes').get(function () {
  return this.remarks || '';
});

feeTransactionSchema.index({ owner: 1, case: 1 });
feeTransactionSchema.index({ owner: 1, client: 1 });
feeTransactionSchema.index({ owner: 1, date: -1 });

module.exports = mongoose.model('FeeTransaction', feeTransactionSchema);
