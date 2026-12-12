// Runs once at server start. Safe to run many times (idempotent). Brings an OLD database up to date with the new catalog,
// so you do NOT have to re-seed: renames the package, adds a Cafe to every hotel and tags menu items as Restaurant or Cafe.
const path = require('path');
const { pathToFileURL } = require('url');
const { Package, Amenity, Menu, Hotel, Offer, Room, User } = require('../models');

module.exports = async function migrate() {
  try {
    const cat = await import(pathToFileURL(path.join(__dirname, '../shared/catalog.mjs')).href);
    const { AMENITY_TYPES, MENU, CAFE_ITEMS, IMG, AMENITY_IMG, hotelPhotos, roomPhoto, poolPhoto } = cat;

    // 0. Admin and staff logins now end in @gmail.com (admin@waypoint.pk -> admin@gmail.com, manager.xyz@waypoint.pk -> manager.xyz@gmail.com ...). Guests are left alone.
    let moved = 0;
    for (const u of await User.find({ role: { $ne: 'guest' }, email: /@waypoint\.pk$/i }, '_id email')) {
      const email = u.email.replace(/@waypoint\.pk$/i, '@gmail.com').toLowerCase();
      if (!(await User.exists({ email }))) { await User.updateOne({ _id: u._id }, { $set: { email } }); moved++; }
    }
    if (!(await User.exists({ email: 'guest@gmail.com' })) && (await User.updateOne({ email: 'guest@waypoint.pk' }, { $set: { email: 'guest@gmail.com' } })).modifiedCount) moved++; // the demo guest too
    if (moved) console.log(`Data upgrade: ${moved} demo/staff e-mails changed to @gmail.com.`);

    // 0b. Room capacity by type, so groups of 4 to 10 guests find rooms (older data had 2 to 5 per room). Only ever raises a capacity.
    const CAP = { Deluxe: 4, Executive: 5, Suite: 6, 'Presidential Suite': 10 }; let capped = 0;
    for (const [type, cap] of Object.entries(CAP)) capped += (await Room.updateMany({ type, capacity: { $lt: cap } }, { $set: { capacity: cap } })).modifiedCount || 0;
    if (capped) console.log(`Data upgrade: capacity raised on ${capped} rooms (groups of up to 10 guests).`);

    // 1. No more "Romantic" wording
    const r1 = await Package.updateMany({ name: /romantic/i }, { $set: { name: 'Signature Escape', includes: "Suite, chef's tasting dinner, spa session, late check-out" } });

    // 2. Restaurant and Cafe are two separate venues at every hotel
    await Amenity.updateMany({ type: 'Restaurant', name: 'Restaurant & Cafe' }, { $set: { name: 'Restaurant', description: AMENITY_TYPES.find((a) => a[1] === 'Restaurant')[7] } });
    const cafeDef = AMENITY_TYPES.find((a) => a[1] === 'Cafe');
    const hotels = await Hotel.find({}, '_id stars');
    const have = new Set((await Amenity.find({ type: 'Cafe' }, 'hotel')).map((a) => String(a.hotel)));
    const missing = hotels.filter((h) => !have.has(String(h._id)));
    if (missing.length && cafeDef) {
      const [name, type, price, capacity, openTime, closeTime, rules, description] = cafeDef;
      await Amenity.insertMany(missing.map((h) => ({ hotel: h._id, name, type, price, capacity, openTime, closeTime, rules, description, image: `https://images.unsplash.com/${AMENITY_IMG.Cafe}?auto=format&fit=crop&w=900&q=75`, status: 'Open' })));
    }

    // 3. Tag menu rows with a venue, then add the new cafe dishes where they are missing
    await Menu.updateMany({ venue: { $exists: false }, name: { $in: CAFE_ITEMS } }, { $set: { venue: 'Cafe' } });
    await Menu.updateMany({ venue: { $exists: false } }, { $set: { venue: 'Restaurant' } });
    let added = 0;
    for (const h of hotels) {
      const names = new Set((await Menu.find({ hotel: h._id }, 'name')).map((m) => m.name));
      const rows = MENU.map((m, i) => ({ m, i })).filter(({ m }) => m[3] === 'Cafe' && !names.has(m[0]));
      if (!rows.length) continue;
      await Menu.insertMany(rows.map(({ m: [name, category, price, venue], i }) => ({ hotel: h._id, name, category, venue, price: Math.round(price * (h.stars === 5 ? 1.1 : 0.9) / 10) * 10, available: true, stock: 30, wastage: 0, description: `${name}, freshly prepared by our baristas.`, image: `https://images.unsplash.com/${IMG.cafe[i % IMG.cafe.length]}?auto=format&fit=crop&w=600&q=75` })));
      added += rows.length;
    }
    // 5. New photo set: every hotel gets its own hero, gallery and room photos (old shared photos are gone from the project)
    let photosFixed = 0;
    const OLD = /^local:(ext-|lobby-|room-|pool-1)/;
    const all = await Hotel.find({}, '_id image gallery').sort({ _id: 1 });
    for (let i = 0; i < all.length; i++) {
      const h = all[i]; if (!OLD.test(h.image || '') && !(h.gallery || []).some((g) => OLD.test(g))) continue;
      const ph = hotelPhotos(i); await Hotel.updateOne({ _id: h._id }, { $set: ph });
      for (const t of ['Standard', 'Deluxe', 'Executive', 'Suite', 'Presidential Suite']) await Room.updateMany({ hotel: h._id, type: t }, { $set: { image: roomPhoto(i, t) } });
      await Amenity.updateOne({ hotel: h._id, type: 'Pool' }, { $set: { image: poolPhoto(i) } });
      await Amenity.updateOne({ hotel: h._id, type: 'Restaurant' }, { $set: { image: AMENITY_IMG.Restaurant } });
      photosFixed++;
    }
    if (photosFixed) console.log(`Data upgrade: new photos assigned to ${photosFixed} hotels.`);

    // 4. Offers & discounts: give an older database its starter offers (only if there are none yet)
    let offersAdded = 0;
    if (!(await Offer.countDocuments())) { const seedOffers = cat.buildSeed().offers.map(({ _id, ...o }) => o); await Offer.insertMany(seedOffers); offersAdded = seedOffers.length; }
    if (offersAdded) console.log(`Data upgrade: ${offersAdded} starter offers added.`);
    // 6. Ratings must come from REAL guest reviews only. Older databases were seeded with invented scores and counts; reset every hotel
    //    to what its genuine reviews say (0 reviews = shown as "New"). Runs every start and is a no-op once numbers already match.
    const { summary } = require('./reviews');
    let rated = 0;
    for (const h of await Hotel.find({}, '_id rating reviews')) {
      const sm = await summary(h._id);
      if ((h.rating || 0) !== sm.average || (h.reviews || 0) !== sm.count) { await Hotel.updateOne({ _id: h._id }, { $set: { rating: sm.average, reviews: sm.count } }); rated++; }
    }
    if (rated) console.log(`Data upgrade: ${rated} hotel ratings recalculated from real guest reviews.`);
    if (r1.modifiedCount || missing.length || added) console.log(`Data upgrade: ${r1.modifiedCount} package renamed, ${missing.length} cafes added, ${added} cafe dishes added.`);
  } catch (e) { console.error('Data upgrade skipped:', e.message); }
};
