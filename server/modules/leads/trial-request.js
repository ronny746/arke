const Lead = require('./leads.model');
const Institute = require('../institutes/institutes.model');

const SOURCE = 'Free Trial';
const DAY = 24 * 60 * 60 * 1000;
const HOUR = 60 * 60 * 1000;
// Many students share one mobile-network address, so this only stops floods.
const MAX_PER_HOUR = 30;

const text = (value, max) => (typeof value === 'string' ? value.replace(/\s+/g, ' ').trim().slice(0, max) : '');

/** Reads the public form. Returns { values } or { error } with a message for the student. */
function readTrialRequest(body = {}) {
  const name = text(body?.name, 80);
  const email = text(body?.email, 120).toLowerCase();
  let digits = text(body?.phone, 30).replace(/\D/g, '');
  // +91 98…, 091 98… and 098… are the same Indian number.
  if (/^(91|091|0)[6-9]\d{9}$/.test(digits)) digits = digits.slice(-10);
  const year = text(body?.targetYear, 4);

  if (name.length < 2) return { error: 'Please enter your full name.' };
  // 10 digits in India; other countries (UAE and the Gulf) need their country code.
  if (!/^[6-9]\d{9}$/.test(digits) && !/^[1-9]\d{10,14}$/.test(digits)) {
    return { error: 'Please enter a valid phone number. Outside India, include the country code.' };
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return { error: 'Please enter a valid email address.' };
  if (!/^20\d{2}$/.test(year)) return { error: 'Please choose your target year.' };
  return { values: { studentName: name, mobileNumber: digits, email, inquiryFor: `NEET ${year}` } };
}

function createLimiter({ max = MAX_PER_HOUR, windowMs = HOUR } = {}) {
  let start = 0;
  let counts = new Map();
  return (key, now = Date.now()) => {
    if (now - start >= windowMs) { start = now; counts = new Map(); }
    const count = (counts.get(key) || 0) + 1;
    counts.set(key, count);
    return count <= max;
  };
}
const allow = createLimiter();

/** POST /api/v1/public/leads/free-trial (no login) */
async function submitTrialRequest(req, res, next) {
  try {
    const { values, error } = readTrialRequest(req.body);
    if (error) return res.status(400).json({ success: false, message: error });
    if (!allow(req.headers['cf-connecting-ip'] || req.ip)) {
      return res.status(429).json({ success: false, message: 'Too many requests. Please try again after some time.' });
    }

    // A second tap, or the same student again within a day, is still one request.
    const repeat = await Lead.exists({
      source: SOURCE,
      mobileNumber: values.mobileNumber,
      createdAt: { $gte: new Date(Date.now() - DAY) }
    });
    if (!repeat) {
      const institute = await Institute.findOne().select('_id').lean();
      if (!institute) throw new Error('No institute is set up to receive free trial requests');
      await Lead.create({ ...values, instituteId: institute._id, source: SOURCE });
    }
    return res.status(201).json({ success: true, message: 'Request received' });
  } catch (error) {
    return next(error);
  }
}

module.exports = { SOURCE, readTrialRequest, createLimiter, submitTrialRequest };
