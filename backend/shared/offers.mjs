// Offers & discounts engine. One pure function used by the backend (authoritative) AND the demo mode / booking preview.
// Offer: { _id, hotel|null, code, title, description, kind:'percent'|'flat', value, minNights, minAmount, advanceDays, maxDiscount, validFrom, validTill, auto, active }
const sid = (v) => (v == null || v === '' ? '' : String(v));
const dayDiff = (a, b) => Math.round((new Date(a) - new Date(b)) / 864e5);

export function offerStatus(o, { hotel, nights, subtotal, checkIn, today }) {
  if (!o.active) return 'Inactive';
  if (o.hotel && sid(o.hotel) !== sid(hotel)) return 'Not valid at this hotel';
  if (o.validFrom && today < o.validFrom) return `Starts ${o.validFrom}`;
  if (o.validTill && today > o.validTill) return 'Expired';
  if (o.minNights && nights < o.minNights) return `Needs ${o.minNights}+ nights`;
  if (o.minAmount && subtotal < o.minAmount) return `Needs a stay of Rs ${o.minAmount.toLocaleString()}+`;
  if (o.advanceDays && dayDiff(checkIn, today) < o.advanceDays) return `Book ${o.advanceDays}+ days ahead`;
  return 'ok';
}
export const offerValue = (o, subtotal) => {
  let v = o.kind === 'flat' ? Number(o.value) || 0 : subtotal * ((Number(o.value) || 0) / 100);
  if (o.maxDiscount) v = Math.min(v, o.maxDiscount);
  return Math.max(0, Math.round(v));
};

/* Best automatic offer + (optionally) one promo code. Total discount never exceeds 40% of the pre-tax stay value. */
export function computeOffers({ offers = [], hotel, subtotal, nights, checkIn, today, code }) {
  const ctx = { hotel, nights, subtotal, checkIn, today };
  const applied = []; let error = '';
  const autos = offers.filter((o) => o.auto && offerStatus(o, ctx) === 'ok').map((o) => ({ o, amount: offerValue(o, subtotal) })).sort((a, b) => b.amount - a.amount);
  if (autos[0] && autos[0].amount > 0) applied.push({ id: sid(autos[0].o._id), code: autos[0].o.code || '', title: autos[0].o.title, amount: autos[0].amount, auto: true });
  const c = String(code || '').trim().toUpperCase();
  if (c) {
    const o = offers.find((x) => String(x.code || '').toUpperCase() === c);
    if (applied.find((a) => a.code && a.code.toUpperCase() === c)) { /* already applied automatically */ }
    else if (!o) error = 'This promo code is not valid.';
    else { const st = offerStatus(o, ctx); if (st !== 'ok') error = `Code ${c}: ${st}.`; else applied.push({ id: sid(o._id), code: c, title: o.title, amount: offerValue(o, subtotal), auto: false }); }
  }
  let discount = applied.reduce((s, a) => s + a.amount, 0); const cap = Math.round(subtotal * 0.4);
  if (discount > cap) { let over = discount - cap; for (let i = applied.length - 1; i >= 0 && over > 0; i--) { const cut = Math.min(applied[i].amount, over); applied[i].amount -= cut; over -= cut; } discount = cap; }
  return { applied: applied.filter((a) => a.amount > 0), discount, error };
}
