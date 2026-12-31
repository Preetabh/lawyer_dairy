const mongoose = require('mongoose');

const DEFAULT_COURTS = [
  'ASJ',
  'Family Court',
  'Magistrate',
  'DM',
  'SDM',
  'Tehsildar',
  'CO',
  'Supreme Court of India',
  'High Court of Delhi',
  'Tis Hazari District Court',
  'Patiala House Court',
  'Saket District Court',
  'NCLT Bench',
  'Consumer Forum'
];

const DEFAULT_CASE_TYPES = [
  'Civil Suit',
  'Criminal Trial',
  'Writ Petition',
  'Appeal',
  'NI Act (Sec 138)',
  'Bail Application',
  'Family / Matrimonial',
  'Arbitration',
  'Execution Petition'
];

const DEFAULT_STAGES = [
  'Filing & Scrutiny',
  'Admission',
  'Notice / Summons',
  'Written Statement',
  'Framing of Issues',
  'Evidence (PE)',
  'Evidence (DE)',
  'Cross Examination',
  'Final Arguments',
  'Reserved for Order',
  'Judgment / Decree'
];

const userSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    passwordHash: { type: String, required: true },
    barCouncilNo: { type: String, default: '', trim: true },
    phone: { type: String, default: '', trim: true },
    upiId: { type: String, default: '', trim: true },
    chamberAddress: { type: String, default: '', trim: true },
    avatarUrl: { type: String, default: '', trim: true },
    avatarPublicId: { type: String, default: '', trim: true },
    emailVerified: { type: Boolean, default: true },
    role: { type: String, enum: ['user', 'admin'], default: 'user', index: true },
    accountStatus: { type: String, enum: ['active', 'suspended'], default: 'active', index: true },
    lastLoginAt: { type: Date, default: null },
    lastOpenAt: { type: Date, default: null },
    subscription: {
      plan: {
        type: String,
        enum: ['trial', 'monthly', 'bimonthly', 'quarterly', 'halfyearly', 'yearly', 'lifetime', 'custom'],
        default: 'lifetime'
      },
      planLabel: { type: String, default: '', trim: true },
      amountPaid: { type: Number, default: 0, min: 0 },
      startDate: { type: Date, default: null },
      endDate: { type: Date, default: null },
      notes: { type: String, default: '', trim: true }
    },
    courts: { type: [String], default: DEFAULT_COURTS },
    caseTypes: { type: [String], default: DEFAULT_CASE_TYPES },
    stages: { type: [String], default: DEFAULT_STAGES },
    passkeys: {
      type: [
        {
          credentialID: { type: String, required: true },
          publicKey: { type: String, required: true },
          counter: { type: Number, default: 0 },
          deviceType: { type: String, default: '' },
          backedUp: { type: Boolean, default: false },
          transports: { type: [String], default: [] },
          name: { type: String, default: 'My Device' },
          createdAt: { type: Date, default: Date.now }
        }
      ],
      default: []
    },
    currentChallenge: { type: String, default: '' }
  },
  { timestamps: true }
);

module.exports = mongoose.model('User', userSchema);
