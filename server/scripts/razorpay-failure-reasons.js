/**
 * Why did Razorpay payments fail? Looks up FAILED / PENDING Razorpay
 * transactions, asks Razorpay for the payments made on each order and prints
 * the failure reasons.
 *
 *   node server/scripts/razorpay-failure-reasons.js [--amount=999] [--since=2026-11-01] [--limit=200] [--save]
 *
 * Read-only unless --save is given; with --save it stores the newest failed
 * attempt's reason in PaymentTransaction.failureReason (status is not changed).
 *
 * Needs MONGODB_URI, RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET (server .env).
 */
const parseArgs = (argv) => {
  const args = { save: false, amount: null, since: null, limit: 500 };
  for (const arg of argv) {
    if (arg === '--save') args.save = true;
    else if (arg.startsWith('--amount=')) args.amount = Number(arg.slice(9));
    else if (arg.startsWith('--since=')) args.since = arg.slice(8);
    else if (arg.startsWith('--limit=')) args.limit = Number(arg.slice(8));
    else if (arg === '--help' || arg === '-h') args.help = true;
    else throw new Error(`Unknown option: ${arg}`);
  }
  if (args.amount !== null && !Number.isFinite(args.amount)) throw new Error('--amount must be a number (rupees).');
  if (args.since && Number.isNaN(new Date(args.since).getTime())) throw new Error('--since must be a date like 2026-11-01.');
  if (!Number.isFinite(args.limit) || args.limit <= 0) throw new Error('--limit must be a positive number.');
  return args;
};

const buildQuery = ({ amount, since }) => {
  const query = { paymentMethod: 'RAZORPAY', status: { $in: ['FAILED', 'PENDING'] }, transactionId: /^order_/ };
  if (amount !== null && amount !== undefined) query.amountPaid = amount;
  if (since) query.createdAt = { $gte: new Date(since) };
  return query;
};

// GET https://api.razorpay.com/v1/orders/:id/payments
const fetchOrderPayments = async (orderId, { keyId, keySecret, fetchImpl = fetch }) => {
  const auth = Buffer.from(`${keyId}:${keySecret}`).toString('base64');
  const res = await fetchImpl(`https://api.razorpay.com/v1/orders/${encodeURIComponent(orderId)}/payments`, {
    headers: { Authorization: `Basic ${auth}` }
  });
  const body = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(body?.error?.description || `Razorpay HTTP ${res.status}`);
  return Array.isArray(body.items) ? body.items : [];
};

const studentName = (s) => {
  if (!s) return '-';
  const name = `${s.firstName || ''} ${s.lastName || ''}`.trim();
  const roll = s.metadata?.rollNo ? ` (${s.metadata.rollNo})` : '';
  return `${name || s.phone || s.email || s._id}${roll}`;
};

const run = async (args, { PaymentTransaction, keyId, keySecret, fetchImpl, log = console.log }) => {
  const txns = await PaymentTransaction.find(buildQuery(args))
    .populate('studentId', 'firstName lastName phone email metadata.rollNo')
    .sort({ createdAt: -1 })
    .limit(args.limit);

  const { fromPayment, latestFailedPayment, noPaymentTried } = require('../modules/payments/razorpay-failure');
  const rows = [];
  let saved = 0;
  for (const txn of txns) {
    let reason = null;
    let note = '';
    try {
      const payments = await fetchOrderPayments(txn.transactionId, { keyId, keySecret, fetchImpl });
      const failed = latestFailedPayment(payments);
      if (failed) reason = fromPayment(failed, 'api');
      else if (!payments.length && txn.status === 'FAILED') reason = noPaymentTried();
      else note = payments.length ? `no failed attempt (${payments.map(p => p.status).join(', ')})` : 'no payment attempted';
    } catch (err) {
      note = `lookup failed: ${err.message}`;
    }
    rows.push({
      student: studentName(txn.studentId),
      date: txn.createdAt ? new Date(txn.createdAt).toISOString().slice(0, 16).replace('T', ' ') : '-',
      amount: txn.amountPaid,
      status: txn.status,
      order: txn.transactionId,
      error_code: reason?.code || '-',
      error_description: reason?.description || note || '-',
      error_reason: reason?.reason || '-'
    });
    if (args.save && reason) {
      await PaymentTransaction.updateOne({ _id: txn._id }, { $set: { failureReason: reason } });
      saved += 1;
    }
  }

  if (rows.length) console.table(rows);
  log(`${rows.length} transaction(s) checked.${args.save ? ` Saved ${saved} failure reason(s).` : ' Nothing saved (add --save to store the reasons).'}`);
  return { rows, saved };
};

const main = async () => {
  const args = parseArgs(process.argv.slice(2));
  if (args.help) {
    console.log('Usage: node server/scripts/razorpay-failure-reasons.js [--amount=999] [--since=YYYY-MM-DD] [--limit=500] [--save]');
    return;
  }
  const env = require('../config/env');
  const keyId = process.env.RAZORPAY_KEY_ID;
  const keySecret = process.env.RAZORPAY_KEY_SECRET;
  if (!keyId || !keySecret) throw new Error('RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET are required.');

  const mongoose = require('mongoose');
  await mongoose.connect(env.MONGO_URI);
  try {
    require('../modules/users/users.model');
    const { PaymentTransaction } = require('../modules/fees-payments/fees-payments.model');
    await run(args, { PaymentTransaction, keyId, keySecret });
  } finally {
    await mongoose.disconnect();
  }
};

if (require.main === module) {
  main().catch((err) => {
    console.error(err.message || err);
    process.exit(1);
  });
}

module.exports = { parseArgs, buildQuery, fetchOrderPayments, run };
