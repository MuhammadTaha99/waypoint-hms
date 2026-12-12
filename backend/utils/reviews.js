// Guest-review maths. Hotel rating + review count are always recomputed from REAL reviews (never typed in or seeded).
const { Review, Hotel } = require('../models');

const round1 = (n) => Math.round(n * 10) / 10;
const CATS = ['cleanliness', 'staff', 'comfort', 'value'];

async function summary(hotel) {
  const q = { hidden: false }; if (hotel) q.hotel = hotel;
  const rows = await Review.find(q).select('rating scores').lean();
  const count = rows.length;
  const breakdown = [5, 4, 3, 2, 1].map((n) => [n, rows.filter((r) => r.rating === n).length]);
  const categories = {};
  CATS.forEach((c) => { const v = rows.map((r) => r.scores?.[c]).filter((x) => x >= 1); categories[c] = v.length ? round1(v.reduce((a, b) => a + b, 0) / v.length) : null; });
  return { count, average: count ? round1(rows.reduce((a, r) => a + r.rating, 0) / count) : 0, breakdown, categories };
}

async function refreshHotel(hotelId) {
  const s = await summary(hotelId);
  await Hotel.findByIdAndUpdate(hotelId, { rating: s.average, reviews: s.count });
  return s;
}

// "Ayesha Khan" -> "Ayesha K." (public pages never show a guest's full name)
const publicName = (n = '') => { const p = String(n).trim().split(/\s+/); return p.length > 1 ? `${p[0]} ${p[p.length - 1][0].toUpperCase()}.` : (p[0] || 'Guest'); };

module.exports = { summary, refreshHotel, publicName, CATS };
