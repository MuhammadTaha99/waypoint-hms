// Pure logic for seed-missing.js (no database calls here, so it can be tested offline).
// Takes what is ALREADY in the database ("existing") and a fresh seed ("fresh") and returns the documents for the
// collections that are empty, with every reference (hotel, room, guest, booking, amenity...) re-pointed at the real
// documents that already exist. Nothing here ever overwrites or deletes data.
const HEX24 = /^[0-9a-f]{24}$/i;
const REF_FIELDS = ['hotel', 'room', 'guest', 'user', 'booking', 'amenity', 'assignee', 'approver', 'requestedBy', 'staff'];
const BASE = ['hotels', 'users']; // need password hashing / are the root of everything: use `npm run seed` for these

const s = (v) => (v == null ? '' : String(v));
const low = (v) => s(v).trim().toLowerCase();

function buildIdMap(existing, fresh, targets) {
  const map = new Map(); const note = {};
  const exHotelName = new Map((existing.hotels || []).map((h) => [s(h._id), low(h.name)]));
  const frHotelName = new Map(fresh.hotels.map((h) => [s(h._id), low(h.name)]));

  const link = (label, frDocs, exDocs, keyFr, keyEx) => {
    const ex = new Map(); (exDocs || []).forEach((d) => { const k = keyEx(d); if (k) ex.set(k, s(d._id)); });
    let ok = 0;
    frDocs.forEach((d) => { const k = keyFr(d); const hit = k && ex.get(k); if (hit) { map.set(s(d._id), hit); ok++; } });
    note[label] = `${ok}/${frDocs.length} matched`;
  };

  link('hotels', fresh.hotels, existing.hotels, (h) => low(h.name), (h) => low(h.name));
  link('users', fresh.users, existing.users, (u) => low(u.email), (u) => low(u.email));
  link('rooms', fresh.rooms, existing.rooms, (r) => `${frHotelName.get(s(r.hotel))}|${low(r.number)}`, (r) => `${exHotelName.get(s(r.hotel))}|${low(r.number)}`);
  if ((existing.amenities || []).length) {
    link('amenities', fresh.amenities, existing.amenities, (a) => `${frHotelName.get(s(a.hotel))}|${low(a.name)}`, (a) => `${exHotelName.get(s(a.hotel))}|${low(a.name)}`);
  }

  // Bookings that are about to be re-created keep the id that payments / invoices already point to.
  if (targets.includes('bookings')) {
    const byCode = new Map(); // booking code -> existing booking id
    (existing.payments || []).forEach((p) => { if (p.bookingCode && p.booking) byCode.set(low(p.bookingCode), s(p.booking)); });
    const exInvByNumber = new Map((existing.invoices || []).filter((i) => i.number && i.booking).map((i) => [low(i.number), s(i.booking)]));
    const frCodeById = new Map(fresh.bookings.map((b) => [s(b._id), low(b.code)]));
    fresh.invoices.forEach((i) => { const hit = exInvByNumber.get(low(i.number)); const code = frCodeById.get(s(i.booking)); if (hit && code && !byCode.has(code)) byCode.set(code, hit); });
    let ok = 0;
    fresh.bookings.forEach((b) => { const hit = byCode.get(low(b.code)); if (hit) { map.set(s(b._id), hit); ok++; } });
    note.bookings = `${ok}/${fresh.bookings.length} reuse the id already used by existing payments/invoices`;
  }
  return { map, note };
}

const remap = (v, map) => {
  if (typeof v === 'string') return HEX24.test(v) && map.has(v) ? map.get(v) : v;
  if (Array.isArray(v)) return v.map((x) => remap(x, map));
  if (v && typeof v === 'object' && !(v instanceof Date)) { const o = {}; for (const k of Object.keys(v)) o[k] = remap(v[k], map); return o; }
  return v;
};

/**
 * existing: { counts: {seedKey: n}, hotels, users, rooms, amenities, payments, invoices }  (plain objects, _id as strings)
 * fresh:    buildSeed() output
 * opts:     { only: ['bookings', ...] | null }
 * returns:  { docs: {seedKey: [...]}, skipped: {seedKey: n}, notes, targets }
 */
function planFill(existing, fresh, opts = {}) {
  const only = opts.only && opts.only.length ? opts.only : null;
  const targets = Object.keys(fresh).filter((k) => !BASE.includes(k) && fresh[k].length && (existing.counts[k] || 0) === 0 && (!only || only.includes(k)));
  const { map, note } = buildIdMap(existing, fresh, targets);

  const known = new Set([...(existing.hotels || []), ...(existing.users || []), ...(existing.rooms || []), ...(existing.amenities || [])].map((d) => s(d._id)));
  const docs = {}; const skipped = {};
  targets.forEach((k) => { docs[k] = fresh[k].map((d) => remap(d, map)); });
  // ids that will exist after this run (the docs we are about to insert)
  const created = new Set(); targets.forEach((k) => docs[k].forEach((d) => created.add(s(d._id))));
  const exists = (v) => known.has(v) || created.has(v) || !HEX24.test(v);

  // a document is only inserted if every reference it carries points at something that really exists
  targets.forEach((k) => {
    const keep = []; let drop = 0;
    docs[k].forEach((d) => {
      const bad = REF_FIELDS.some((f) => typeof d[f] === 'string' && HEX24.test(d[f]) && !exists(d[f]));
      bad ? drop++ : keep.push(d);
    });
    docs[k] = keep; skipped[k] = drop;
  });
  return { docs, skipped, notes: note, targets };
}

module.exports = { planFill, BASE };
