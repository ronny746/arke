// Turning Razorpay's failure details into PaymentTransaction.failureReason.
// Used by the checkout `payment.failed` endpoint and by
// server/scripts/razorpay-failure-reasons.js.

const text = (value, max = 500) => {
  if (value === undefined || value === null || value === '') return undefined;
  return String(value).slice(0, max);
};

/**
 * From the error object Razorpay Checkout passes to `rzp.on('payment.failed')`:
 * { code, description, source, step, reason, metadata: { payment_id, order_id } }
 */
const fromCheckoutError = (error = {}) => ({
  code: text(error.code, 100),
  description: text(error.description),
  source: text(error.source, 100),
  step: text(error.step, 100),
  reason: text(error.reason, 200),
  paymentId: text(error.metadata?.payment_id, 100),
  origin: 'checkout',
  at: new Date()
});

/**
 * From a payment entity (GET /v1/orders/:id/payments or a webhook):
 * { id, status, error_code, error_description, error_source, error_step, error_reason, created_at }
 */
const fromPayment = (payment = {}, origin = 'api') => ({
  code: text(payment.error_code, 100),
  description: text(payment.error_description),
  source: text(payment.error_source, 100),
  step: text(payment.error_step, 100),
  reason: text(payment.error_reason, 200),
  paymentId: text(payment.id, 100),
  origin,
  at: payment.created_at ? new Date(Number(payment.created_at) * 1000) : new Date()
});

// The newest failed attempt for an order (an order can have several tries).
const latestFailedPayment = (payments = []) => payments
  .filter(p => p && p.status === 'failed')
  .sort((a, b) => Number(b.created_at || 0) - Number(a.created_at || 0))[0] || null;

const hasAnyDetail = (reason) => Boolean(reason && (reason.code || reason.description || reason.reason));

// The order was made (the student pressed Pay) but Razorpay has no payment for it.
const noPaymentTried = () => ({
  code: 'NO_PAYMENT_TRIED',
  description: 'No payment was tried. The student opened the order but did not pay.',
  origin: 'api',
  at: new Date()
});

module.exports = { noPaymentTried, fromCheckoutError, fromPayment, latestFailedPayment, hasAnyDetail };
