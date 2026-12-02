const test = require('node:test');
const assert = require('node:assert/strict');
const { parseArgs, buildQuery, run } = require('./razorpay-failure-reasons');

test('razorpay-failure-reasons: options and query', () => {
  assert.deepEqual(parseArgs([]), { save: false, amount: null, since: null, limit: 500 });
  const args = parseArgs(['--amount=999', '--since=2026-11-01', '--save']);
  assert.equal(args.amount, 999);
  assert.equal(args.save, true);
  const q = buildQuery(args);
  assert.equal(q.paymentMethod, 'RAZORPAY');
  assert.deepEqual(q.status, { $in: ['FAILED', 'PENDING'] });
  assert.equal(q.amountPaid, 999);
  assert.equal(q.createdAt.$gte.toISOString(), '2026-11-01T00:00:00.000Z');
  assert.throws(() => parseArgs(['--amount=abc']));
  assert.throws(() => parseArgs(['--bogus']));
});

const fakeModel = (txns, t) => {
  const chain = { populate: () => chain, sort: () => chain, limit: async () => txns };
  return { find: t.mock.fn(() => chain), updateOne: t.mock.fn(async () => ({})) };
};

const fakeFetch = async () => ({
  ok: true,
  json: async () => ({ items: [{ id: 'pay_9', status: 'failed', created_at: 1, error_code: 'BAD_REQUEST_ERROR', error_description: 'Cancelled by user', error_reason: 'payment_cancelled' }] })
});

test('razorpay-failure-reasons: changes nothing without --save', async (t) => {
  t.mock.method(console, 'table', () => {});
  const Model = fakeModel([{ _id: 't1', transactionId: 'order_1', amountPaid: 999, status: 'PENDING' }], t);
  const { rows, saved } = await run(parseArgs([]), { PaymentTransaction: Model, keyId: 'k', keySecret: 's', fetchImpl: fakeFetch, log: () => {} });
  assert.equal(rows[0].error_reason, 'payment_cancelled');
  assert.equal(saved, 0);
  assert.equal(Model.updateOne.mock.callCount(), 0);
});

test('razorpay-failure-reasons: --save stores the reason', async (t) => {
  t.mock.method(console, 'table', () => {});
  const Model = fakeModel([{ _id: 't1', transactionId: 'order_1', amountPaid: 999, status: 'FAILED' }], t);
  const { saved } = await run(parseArgs(['--save']), { PaymentTransaction: Model, keyId: 'k', keySecret: 's', fetchImpl: fakeFetch, log: () => {} });
  assert.equal(saved, 1);
  const [filter, update] = Model.updateOne.mock.calls[0].arguments;
  assert.deepEqual(filter, { _id: 't1' });
  assert.equal(update.$set.failureReason.code, 'BAD_REQUEST_ERROR');
  assert.equal(update.$set.failureReason.paymentId, 'pay_9');
});
