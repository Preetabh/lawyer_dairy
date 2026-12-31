const mongoose = require('mongoose');

const reminderSchema = new mongoose.Schema(
  {
    owner: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    title: { type: String, required: true, trim: true },
    case: { type: mongoose.Schema.Types.ObjectId, ref: 'Case', default: null },
    dueDate: { type: Date, required: true },
    dueTime: { type: String, default: '10:00' },
    type: {
      type: String,
      enum: ['Hearing', 'Filing', 'Client Meeting', 'Fee Follow-up', 'Drafting', 'Other'],
      default: 'Hearing'
    },
    completed: { type: Boolean, default: false },
    notes: { type: String, default: '' },
    isSample: { type: Boolean, default: false, index: true }
  },
  { timestamps: true }
);

reminderSchema.index({ owner: 1, completed: 1, dueDate: 1 });

module.exports = mongoose.model('Reminder', reminderSchema);
