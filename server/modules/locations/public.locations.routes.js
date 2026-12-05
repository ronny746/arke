const express = require('express');
const IndiaState = require('./location.model');

const router = express.Router();

// GET /api/v1/public/locations
//   { success, data: { states: [ { name, cities: [...] } ] } }
// Used by the website sign-up and the app's profile forms. The list rarely
// changes, so clients may cache it for a day.
router.get('/', async (req, res) => {
  try {
    const states = await IndiaState.find({}).select('name cities -_id').sort({ name: 1 }).lean();
    res.set('Cache-Control', 'public, max-age=3600');
    res.status(200).json({ success: true, data: { states } });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Could not load states and cities' });
  }
});

module.exports = router;
