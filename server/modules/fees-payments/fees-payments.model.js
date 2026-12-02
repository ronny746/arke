const mongoose = require('mongoose');

const installmentItemSchema = new mongoose.Schema({
  installmentNumber: { type: Number, required: true },
  title: { type: String, default: '' },
  amount: { type: Number, required: true },
  dueDate: { type: Date, required: true },
  status: {
    type: String,
    enum: ['PENDING', 'PAID', 'OVERDUE', 'PARTIAL'],
    default: 'PENDING'
  },
  paidAmount: { type: Number, default: 0 },
  paidAt: { type: Date },
  paymentMethod: { type: String }, // 'RAZORPAY', 'EASEBUZZ', 'CASH', 'CHEQUE', 'BANK_TRANSFER', 'UPI'
  transactionId: { type: String },
  remarks: { type: String },
  recordedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' }
});

const feeRecordSchema = new mongoose.Schema({
  instituteId: { type: mongoose.Schema.Types.ObjectId, ref: 'Institute', required: true },
  studentId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  courseId: { type: mongoose.Schema.Types.ObjectId, ref: 'Course' },
  batchId: { type: mongoose.Schema.Types.ObjectId, ref: 'Batch' },
  feeType: { type: String, enum: ['TUITION', 'TRANSPORT', 'EXAM', 'OTHER'], default: 'TUITION' },
  amountDue: { type: Number, required: true },
  amountPaid: { type: Number, default: 0 },
  dueDate: { type: Date, required: true },
  status: { type: String, enum: ['PENDING', 'PARTIAL', 'PAID'], default: 'PENDING' },

  // Custom Pricing & Manual Installments
  isCustomPlan: { type: Boolean, default: false },
  totalCoursePrice: { type: Number },
  installments: [installmentItemSchema],
  createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  notes: { type: String },
  lastReminderSentAt: { type: Date }
}, { timestamps: true });

feeRecordSchema.index({ instituteId: 1, studentId: 1, courseId: 1 });

// Why a gateway payment failed, as Razorpay reports it (checkout
// `payment.failed` error, or the payment's error_* fields from its API).
const paymentFailureReasonSchema = new mongoose.Schema({
  code: { type: String },         // e.g. BAD_REQUEST_ERROR
  description: { type: String },  // e.g. "Payment was cancelled by the user"
  source: { type: String },       // customer / bank / gateway / business
  step: { type: String },         // payment_authentication / payment_authorization ...
  reason: { type: String },       // e.g. payment_cancelled, insufficient_funds
  paymentId: { type: String },    // Razorpay pay_... id of the failed attempt
  origin: { type: String },       // where we learnt it: checkout / api / webhook
  at: { type: Date, default: Date.now }
}, { _id: false });

const paymentTransactionSchema = new mongoose.Schema({
  instituteId: { type: mongoose.Schema.Types.ObjectId, ref: 'Institute' },
  feeRecordId: { type: mongoose.Schema.Types.ObjectId, ref: 'FeeRecord' },
  installmentNumber: { type: Number },
  studentId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  courseId: { type: mongoose.Schema.Types.ObjectId, ref: 'Course' },
  batchId: { type: mongoose.Schema.Types.ObjectId, ref: 'Batch' },
  amountPaid: { type: Number, required: true },
  paymentMethod: { type: String, default: 'EASEBUZZ' },
  transactionId: { type: String, required: true, unique: true },
  easepayid: { type: String },
  bankRefNum: { type: String },
  gatewayStatus: { type: String },
  rawResponse: { type: mongoose.Schema.Types.Mixed },
  failureReason: { type: paymentFailureReasonSchema, default: undefined },
  status: { type: String, enum: ['SUCCESS', 'FAILED', 'PENDING'], default: 'PENDING' }
}, { timestamps: true });

paymentTransactionSchema.index({ instituteId: 1, studentId: 1, createdAt: -1 });

const FeeRecord = mongoose.models.FeeRecord || mongoose.model('FeeRecord', feeRecordSchema);
const PaymentTransaction = mongoose.models.PaymentTransaction || mongoose.model('PaymentTransaction', paymentTransactionSchema);

module.exports = { FeeRecord, PaymentTransaction };

