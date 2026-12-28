const test = require('node:test');
const assert = require('node:assert/strict');
const { PaymentTransaction } = require('./fees-payments.model');
const razorpayService = require('../payments/razorpay.service');
const { _settleOldRazorpayOrder: settle } = require('./fees-payments.service');

const old = () => ({ _id: 't1', transactionId: 'order_1', status: 'PENDING', paymentMethod: 'RAZORPAY', createdAt: new Date(Date.now() - 3600e3) });
const setup = (t, payments) => {
  razorpayService.razorpay = {};
  t.after(() => { razorpayService.razorpay = undefined; });
  t.mock.method(razorpayService, 'fetchOrderPayments', async () => payments);
  return t.mock.method(PaymentTransaction, 'updateOne', async () => ({ modifiedCount: 1 }));
};

test('an order nobody paid is marked failed with a clear reason', async (t) => {
  setup(t, []);
  const txn = old();
  await settle(txn);
  assert.equal(txn.status, 'FAILED');
  assert.equal(txn.failureReason.code, 'NO_PAYMENT_TRIED');
});

test('a failed attempt keeps the reason Razorpay gave', async (t) => {
  setup(t, [{ id: 'pay_1', status: 'failed', error_code: 'BAD_REQUEST_ERROR', error_description: 'Card not enrolled', created_at: 1 }]);
  const txn = old();
  await settle(txn);
  assert.equal(txn.failureReason.description, 'Card not enrolled');
});

test('an order paid at Razorpay, or a new one, is never marked failed', async (t) => {
  const update = setup(t, [{ id: 'pay_1', status: 'captured' }]);
  const paid = old();
  await settle(paid);
  const fresh = { ...old(), createdAt: new Date() };
  await settle(fresh);
  assert.equal(paid.status, 'PENDING');
  assert.equal(fresh.status, 'PENDING');
  assert.equal(update.mock.callCount(), 0);
});
