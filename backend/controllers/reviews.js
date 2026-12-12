// Verified guest reviews.
//  - Only the guest who owns a booking can review it, and only AFTER check-out (status "Checked-out").
//  - One review per booking (unique index + check). Nobody can type a review for someone else or invent one.
//  - Public list shows only real, visible reviews; hotel rating/review count are recalculated from them.
const { Review, Booking, Hotel } = require('../models');
const asyncHandler = require('../middleware/asyncHandler');
const { summary, refreshHotel, publicName, CATS } = require('../utils/reviews');
const { notify } = require('./resources');
const { audit } = require('../utils/audit');

const fail = (status, message) => Object.assign(new Error(message), { status });
const today = () => new Date().toISOString().slice(0, 10);
const PROMPT_DAYS = 90; // a guest is asked to review for 90 days after check-out
const shape = (r) => ({ _id: r._id, hotel: r.hotel, name: publicName(r.guestName), roomType: r.roomType, nights: r.nights, stayFrom: r.stayFrom, stayTo: r.stayTo, rating: r.rating, scores: r.scores, title: r.title, comment: r.comment, verified: true, reply: r.reply, repliedAt: r.repliedAt, createdAt: r.createdAt });

// GET /reviews?hotel=ID&limit=20  (public)
exports.list = asyncHandler(async (req, res) => {
  const q = { hidden: false }; if (req.query.hotel) q.hotel = String(req.query.hotel);
  const limit = Math.min(Number(req.query.limit) || 20, 100);
  const rows = await Review.find(q).sort('-createdAt').limit(limit).lean();
  res.json({ success: true, data: rows.map(shape), summary: await summary(req.query.hotel) });
});

// GET /reviews/pending  (guest): stays that are checked out and still waiting for a review
exports.pending = asyncHandler(async (req, res) => {
  const since = new Date(Date.now() - PROMPT_DAYS * 864e5).toISOString().slice(0, 10);
  const rows = await Booking.find({ guest: req.user._id, status: 'Checked-out', reviewed: { $ne: true }, checkOut: { $gte: since } }).sort('-checkOut').lean();
  const hotels = Object.fromEntries((await Hotel.find({ _id: { $in: rows.map((b) => b.hotel) } }).select('name city').lean()).map((h) => [String(h._id), h]));
  res.json({ success: true, data: rows.map((b) => ({ _id: b._id, code: b.code, hotel: b.hotel, hotelName: hotels[String(b.hotel)]?.name, city: hotels[String(b.hotel)]?.city, roomType: b.roomType, checkIn: b.checkIn, checkOut: b.checkOut, nights: b.nights })) });
});

// POST /bookings/:id/review  (guest)
exports.create = asyncHandler(async (req, res) => {
  const bk = await Booking.findOne({ _id: req.params.id, guest: req.user._id });
  if (!bk) throw fail(404, 'Booking not found.');
  if (bk.status !== 'Checked-out') throw fail(403, 'You can review a stay only after you have checked out.');
  if (bk.reviewed || await Review.exists({ booking: bk._id })) throw fail(409, 'You have already reviewed this stay.');
  const b = req.body || {}; const rating = Number(b.rating);
  if (!Number.isInteger(rating) || rating < 1 || rating > 5) throw fail(400, 'Choose a star rating from 1 to 5.');
  const title = String(b.title || '').trim(); const comment = String(b.comment || '').trim();
  if (title.length > 80) throw fail(400, 'Title is too long (max 80 characters).');
  if (comment && comment.length < 10) throw fail(400, 'Please write at least a short sentence (10 characters) or leave the comment empty.');
  if (comment.length > 1000) throw fail(400, 'Review is too long (max 1000 characters).');
  const scores = {}; CATS.forEach((c) => { const v = Number(b.scores?.[c]); if (Number.isInteger(v) && v >= 1 && v <= 5) scores[c] = v; });
  const doc = await Review.create({ hotel: bk.hotel, booking: bk._id, guest: req.user._id, guestName: bk.guestName || req.user.name, roomType: bk.roomType, nights: bk.nights, stayFrom: bk.checkIn, stayTo: bk.checkOut, rating, scores, title, comment, verified: true });
  bk.reviewed = true; await bk.save();
  await refreshHotel(bk.hotel);
  notify(bk.hotel, 'New guest review', `${publicName(doc.guestName)} rated their stay ${rating}/5${title ? `: "${title}"` : ''}.`, ['manager']);
  audit(req, { hotel: bk.hotel, kind: 'Create', action: 'Guest review posted', resource: 'reviews', target: bk.code, details: `${rating}/5 · ${bk.guestName}` });
  res.status(201).json({ success: true, data: shape(doc), message: 'Thank you! Your review is now live.' });
});

// PUT /reviews/:id  (admin / manager): reply publicly. Only the admin can hide a review (and that is logged).
exports.moderate = asyncHandler(async (req, res) => {
  const q = { _id: req.params.id }; if (req.user.role !== 'admin') q.hotel = req.user.hotel;
  const r = await Review.findOne(q); if (!r) throw fail(404, 'Review not found.');
  const b = req.body || {};
  if (b.reply !== undefined) { const t = String(b.reply).trim(); if (t.length > 500) throw fail(400, 'Reply is too long (max 500 characters).'); r.reply = t; r.repliedAt = t ? new Date() : undefined; }
  if (b.hidden !== undefined) { if (req.user.role !== 'admin') throw fail(403, 'Only the admin can hide a review.'); r.hidden = !!b.hidden; }
  await r.save(); if (b.hidden !== undefined) await refreshHotel(r.hotel);
  audit(req, { hotel: r.hotel, kind: 'Update', action: b.hidden !== undefined ? (r.hidden ? 'Review hidden' : 'Review restored') : 'Review reply', resource: 'reviews', target: String(r._id).slice(-6), details: `${r.rating}/5 · ${r.guestName}` });
  res.json({ success: true, data: r });
});
