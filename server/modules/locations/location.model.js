const mongoose = require('mongoose');

// One document per Indian state / UT with its cities (districts and big
// cities). Filled by server/scripts/import-india-locations.js.
const indiaStateSchema = new mongoose.Schema({
  name: { type: String, required: true, unique: true, trim: true },
  cities: [{ type: String, trim: true }],
  source: { type: String },
}, { timestamps: true });

module.exports = mongoose.models.IndiaState || mongoose.model('IndiaState', indiaStateSchema);
