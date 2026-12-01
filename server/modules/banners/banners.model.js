const mongoose = require('mongoose');

const bannerSchema = new mongoose.Schema({
  instituteId: { type: mongoose.Schema.Types.ObjectId, ref: 'Institute' },
  title: { type: String, default: '' },
  imageUrl: { type: String, required: true },
  linkUrl: { type: String, default: '' },
  isActive: { type: Boolean, default: true },
  order: { type: Number, default: 0 },
  // Also slide this banner on the website homepage (after the hero slide).
  showOnWebsite: { type: Boolean, default: false }
}, { timestamps: true });

module.exports = mongoose.model('Banner', bannerSchema);
