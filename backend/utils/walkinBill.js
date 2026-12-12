// Separate bill for guests who use hotel amenities / restaurant WITHOUT a room booking.
// One open "Amenities" invoice per guest + hotel + day; every charge is an item (ref = the amenity booking / order id).
const { Invoice, Hotel } = require('../models');

const totals = (inv, rate) => {
  inv.subtotal = inv.items.reduce((s, i) => s + (i.amount || 0), 0);
  inv.tax = Math.round(inv.subtotal * rate / 100); inv.total = inv.subtotal + inv.tax;
  inv.status = inv.paid >= inv.total && inv.total > 0 ? 'Paid' : inv.paid > 0 ? 'Partial' : 'Unpaid';
};

async function addWalkin({ hotel, guest, guestName, guestEmail, date }, label, amount, ref) {
  if (!(amount > 0)) return null;
  const h = await Hotel.findById(hotel); const rate = h?.taxRate ?? 16;
  const q = { kind: 'Amenities', hotel, issuedAt: date, status: { $ne: 'Paid' } };
  if (guest) q.guest = guest; else q.guestName = guestName;
  let inv = await Invoice.findOne(q);
  if (!inv) inv = new Invoice({ number: 'AMN-' + Date.now().toString(36).toUpperCase(), kind: 'Amenities', hotel, guest, guestName, guestEmail, issuedAt: date, items: [], paid: 0 });
  inv.items.push({ label, qty: 1, amount, ref: String(ref) }); totals(inv, rate); await inv.save(); return inv;
}

async function removeWalkin(ref) {
  const inv = await Invoice.findOne({ kind: 'Amenities', 'items.ref': String(ref) }); if (!inv) return;
  const h = await Hotel.findById(inv.hotel); inv.items = inv.items.filter((i) => i.ref !== String(ref)); totals(inv, h?.taxRate ?? 16);
  if (!inv.items.length && !inv.paid) await inv.deleteOne(); else await inv.save();
}
module.exports = { addWalkin, removeWalkin, totals };
