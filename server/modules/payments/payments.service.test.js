const test = require('node:test');
const assert = require('node:assert/strict');
const { FeeRecord } = require('../fees-payments/fees-payments.model');
const BatchModel = require('../batches/batches.model');
const { assertCoursePurchasable } = require('./payments.service');

const course = { _id: 'c1', isActive: true, isPublished: true };

test('payment is refused for inactive or unpublished courses (C2)', async () => {
  await assert.rejects(assertCoursePurchasable({ ...course, isActive: false }, 'u1', false), /not open/);
  await assert.rejects(assertCoursePurchasable({ ...course, isPublished: false }, 'u1', false), /not open/);
});

test('payment is refused when the course is already paid (C2)', async (t) => {
  t.mock.method(FeeRecord, 'exists', async (q) => (q.status === 'PAID' ? { _id: 'f1' } : null));
  t.mock.method(BatchModel, 'exists', async () => null);
  await assert.rejects(assertCoursePurchasable(course, 'u1', false), /already enrolled/);
});

test('payment is refused when already in the course batch with nothing due (C2)', async (t) => {
  t.mock.method(FeeRecord, 'exists', async () => null);
  t.mock.method(BatchModel, 'exists', async () => ({ _id: 'b1' }));
  await assert.rejects(assertCoursePurchasable(course, 'u1', false), /already enrolled/);
});

test('first purchase and pending installments are still allowed', async (t) => {
  t.mock.method(FeeRecord, 'exists', async () => null);
  t.mock.method(BatchModel, 'exists', async () => null);
  await assertCoursePurchasable(course, 'u1', false);
  await assertCoursePurchasable(course, 'u1', true);
});

const { PaymentTransaction } = require('../fees-payments/fees-payments.model');
const razorpayService = require('./razorpay.service');
const paymentsService = require('./payments.service');
const sig = { razorpay_order_id: 'order_1', razorpay_payment_id: 'pay_1', razorpay_signature: 's' };

test('Razorpay verify refuses an order this server did not create', async (t) => {
  t.mock.method(razorpayService, 'verifySignature', () => true);
  t.mock.method(PaymentTransaction, 'findOne', async () => null);
  await assert.rejects(paymentsService.verifyRazorpayPayment({ ...sig, courseId: 'expensive' }), /not found/);
});

test('Razorpay verify cannot be pointed at another course', async (t) => {
  t.mock.method(razorpayService, 'verifySignature', () => true);
  t.mock.method(PaymentTransaction, 'findOne', async () => ({
    paymentMethod: 'RAZORPAY', status: 'PENDING', courseId: 'cheap', studentId: 'u1', save: async () => {}
  }));
  const fulfil = t.mock.method(paymentsService, 'fulfillCourseEnrollment', async () => {});
  await assert.rejects(paymentsService.verifyRazorpayPayment({ ...sig, courseId: 'expensive' }), /does not match/);
  assert.equal(fulfil.mock.callCount(), 0);
});

test('Razorpay verify replay does not enroll/credit twice', async (t) => {
  t.mock.method(razorpayService, 'verifySignature', () => true);
  t.mock.method(PaymentTransaction, 'findOne', async () => ({
    paymentMethod: 'RAZORPAY', status: 'SUCCESS', courseId: 'c1', studentId: 'u1', save: async () => {}
  }));
  const fulfil = t.mock.method(paymentsService, 'fulfillCourseEnrollment', async () => {});
  const res = await paymentsService.verifyRazorpayPayment({ ...sig, courseId: 'c1' });
  assert.equal(res.alreadyVerified, true);
  assert.equal(fulfil.mock.callCount(), 0);
});

test('Razorpay verify fulfils the stored course once', async (t) => {
  t.mock.method(razorpayService, 'verifySignature', () => true);
  t.mock.method(PaymentTransaction, 'findOne', async () => ({
    paymentMethod: 'RAZORPAY', status: 'PENDING', courseId: 'c1', studentId: 'u1', save: async () => {}
  }));
  const fulfil = t.mock.method(paymentsService, 'fulfillCourseEnrollment', async () => {});
  await paymentsService.verifyRazorpayPayment({ ...sig });
  assert.equal(fulfil.mock.callCount(), 1);
  assert.equal(fulfil.mock.calls[0].arguments[0], 'c1');
});

const { fromPayment, latestFailedPayment } = require('./razorpay-failure');

const checkoutError = {
  code: 'BAD_REQUEST_ERROR',
  description: 'Your payment could not be completed due to insufficient account balance.',
  source: 'customer',
  step: 'payment_authorization',
  reason: 'insufficient_funds',
  metadata: { payment_id: 'pay_F1', order_id: 'order_1' }
};

test('Razorpay failure: saves the reason on the student\'s own order and marks it FAILED (C13)', async (t) => {
  const txn = { status: 'PENDING', save: t.mock.fn(async () => {}) };
  const findOne = t.mock.method(PaymentTransaction, 'findOne', async () => txn);
  const result = await paymentsService.recordRazorpayFailure({ userId: 'stu1' }, { orderId: 'order_1', error: checkoutError });

  assert.deepEqual(findOne.mock.calls[0].arguments[0], { transactionId: 'order_1', paymentMethod: 'RAZORPAY', studentId: 'stu1' });
  assert.equal(result.status, 'FAILED');
  assert.equal(txn.status, 'FAILED');
  assert.equal(txn.failureReason.code, 'BAD_REQUEST_ERROR');
  assert.equal(txn.failureReason.reason, 'insufficient_funds');
  assert.equal(txn.failureReason.step, 'payment_authorization');
  assert.equal(txn.failureReason.source, 'customer');
  assert.equal(txn.failureReason.paymentId, 'pay_F1');
  assert.equal(txn.failureReason.origin, 'checkout');
  assert.equal(txn.save.mock.callCount(), 1);
});

test('Razorpay failure: never touches a SUCCESS order, and refuses unknown / mismatched orders', async (t) => {
  const done = { status: 'SUCCESS', save: t.mock.fn(async () => {}) };
  t.mock.method(PaymentTransaction, 'findOne', async () => done);
  const r = await paymentsService.recordRazorpayFailure({ userId: 'stu1' }, { orderId: 'order_1', error: checkoutError });
  assert.equal(r.ignored, true);
  assert.equal(done.save.mock.callCount(), 0);
  assert.equal(done.status, 'SUCCESS');

  await assert.rejects(paymentsService.recordRazorpayFailure({ userId: 'stu1' }, { error: {} }), (e) => e.statusCode === 400);
  await assert.rejects(
    paymentsService.recordRazorpayFailure({ userId: 'stu1' }, { orderId: 'order_2', error: checkoutError }),
    (e) => e.statusCode === 400
  );
  PaymentTransaction.findOne.mock.mockImplementation(async () => null);
  await assert.rejects(
    paymentsService.recordRazorpayFailure({ userId: 'other' }, { orderId: 'order_1', error: checkoutError }),
    (e) => e.statusCode === 404
  );
});

test('Razorpay failure: picks the newest failed attempt from the order payments API', () => {
  const payments = [
    { id: 'pay_1', status: 'failed', created_at: 100, error_code: 'GATEWAY_ERROR', error_reason: 'payment_timed_out' },
    { id: 'pay_2', status: 'failed', created_at: 200, error_code: 'BAD_REQUEST_ERROR', error_description: 'Cancelled', error_reason: 'payment_cancelled', error_source: 'customer', error_step: 'payment_authentication' },
    { id: 'pay_0', status: 'created', created_at: 300 }
  ];
  const latest = latestFailedPayment(payments);
  assert.equal(latest.id, 'pay_2');
  const reason = fromPayment(latest);
  assert.equal(reason.reason, 'payment_cancelled');
  assert.equal(reason.paymentId, 'pay_2');
  assert.equal(reason.origin, 'api');
  assert.equal(reason.at.getTime(), 200000);
  assert.equal(latestFailedPayment([{ status: 'captured' }]), null);
});
