const mongoose = require('mongoose');

const hearingEntrySchema = new mongoose.Schema(
  {
    date: { type: Date, required: true },
    stage: { type: String, default: '' },
    proceedings: { type: String, default: '' },
    judgeRemarks: { type: String, default: '' },
    pendingWork: { type: String, default: '' },
    nextDate: { type: Date, default: null },
    feeCharged: { type: Number, default: 0, min: 0 },
    feePaid: { type: Number, default: 0, min: 0 },
    feeMode: {
      type: String,
      enum: ['UPI', 'Bank Transfer', 'Cash', 'Cheque', 'Online', ''],
      default: ''
    },
    feeReceiptNo: { type: String, default: '' }
  },
  { _id: true }
);

const caseSchema = new mongoose.Schema(
  {
    owner: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    caseNumber: { type: String, required: true, trim: true },
    cnr: { type: String, default: '', trim: true, uppercase: true },
    title: { type: String, required: true, trim: true },
    partyNames: { type: String, default: '', trim: true },
    oppositeParty: { type: String, default: '', trim: true },
    oppositeCounsel: { type: String, default: '', trim: true },
    client: { type: mongoose.Schema.Types.ObjectId, ref: 'Client', default: null },
    clientPhone: { type: String, default: '', trim: true },
    court: { type: String, required: true, trim: true },
    bench: { type: String, default: '', trim: true },
    judge: { type: String, default: '', trim: true },
    caseType: { type: String, default: 'Civil Suit', trim: true },
    stage: { type: String, default: 'Admission', trim: true },
    status: {
      type: String,
      enum: ['Active', 'Adjourned', 'Disposed', 'Stay'],
      default: 'Active'
    },
    priority: {
      type: String,
      enum: ['Normal', 'High', 'Urgent'],
      default: 'Normal'
    },
    filingDate: { type: Date, default: null },
    nextHearingDate: { type: Date, default: null, index: true },
    disposalDate: { type: Date, default: null },
    disposalRemarks: { type: String, default: '' },
    agreedFee: { type: Number, default: 0, min: 0 },
    notes: { type: String, default: '' },
    isSample: { type: Boolean, default: false, index: true },
    hearingHistory: { type: [hearingEntrySchema], default: [] }
  },
  { timestamps: true }
);

caseSchema.index({ owner: 1, status: 1, nextHearingDate: 1 });
caseSchema.index({ owner: 1, nextHearingDate: 1 });
caseSchema.index({ owner: 1, cnr: 1 });
caseSchema.index({
  owner: 1,
  caseNumber: 'text',
  cnr: 'text',
  title: 'text',
  partyNames: 'text',
  court: 'text',
  judge: 'text'
});

module.exports = mongoose.model('Case', caseSchema);
