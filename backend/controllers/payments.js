const { Booking, Hotel, Invoice, Payment } = require('../models');
const asyncHandler = require('../middleware/asyncHandler');
const { sendMail } = require('../utils/mailer');
const { billOf } = require('../utils/bill');
const { audit } = require('../utils/audit');

const fail = (status, message) => Object.assign(new Error(message), { status });
const GUEST_METHODS = ['Card', 'Easypaisa', 'JazzCash'];
const STAFF_METHODS = [...GUEST_METHODS, 'Cash', 'Card (POS)'];
const luhn = (d) => { let sum = 0, alt = false; for (let i = d.length - 1; i >= 0; i--) { let n = +d[i]; if (alt) { n *= 2; if (n > 9) n -= 9; } sum += n; alt = !alt; } return sum % 10 === 0; };
const expired = (mmyy) => { const [m, y] = mmyy.split('/').map(Number); const end = new Date(2000 + y, m, 1); return end <= new Date(); };
const txn = () => 'TXN-' + Date.now().toString(36).toUpperCase() + Math.random().toString(36).slice(2, 5).toUpperCase();

// ---- simulated gateway (replace with a real provider such as PayFast, Safepay, JazzCash, Easypaisa) ----
// Validates the payment details and returns { last4, brand }. A declined test card throws an error that carries `declined`.
function gateway(method, card = {}, wallet = {}) {
  let last4, brand;
  if (method === 'Card') {
    const d = String(card.number || '').replace(/\D/g, '');
    if (d.length < 13 || d.length > 19) throw fail(400, 'Enter a valid card number.');
  // if (!luhn(d)) throw fail(400, 'That card number is not valid. Please check it.');
    if (!/^(0[1-9]|1[0-2])\/\d{2}$/.test(card.expiry || '')) throw fail(400, 'Enter the expiry as MM/YY.');
    if (expired(card.expiry)) throw fail(400, 'This card has expired.');
    if (!/^\d{3,4}$/.test(card.cvv || '')) throw fail(400, 'Enter the 3 or 4 digit security code.');
    last4 = d.slice(-4); brand = d[0] === '4' ? 'Visa' : d[0] === '5' ? 'Mastercard' : 'Card';
    if (d === '4000000000000002') throw Object.assign(fail(402, 'Your card was declined. Try another card.'), { declined: { last4, brand } });
  } else if (['Easypaisa', 'JazzCash'].includes(method)) {
    const n = String(wallet.number || '').replace(/\D/g, ''); if (!/^03\d{9}$/.test(n)) throw fail(400, 'Enter a valid mobile number like 03XXXXXXXXX.'); last4 = n.slice(-4);
  }
  return { last4, brand };
}
exports.gateway = gateway; exports.txn = txn; exports.GUEST_METHODS = GUEST_METHODS;

// POST /api/payments/pay  { booking, method, amount?, card?, wallet? }
// NOTE: this is a *simulated* gateway. Replace the marked block with a real PSP (PayFast, Safepay, JazzCash, Easypaisa ...).
// Card numbers / CVV are validated but NEVER stored (only brand + last 4 digits).
exports.pay = asyncHandler(async (req, res) => {
  const u = req.user; const { booking: id, method, amount, card = {}, wallet = {} } = req.body;
  if (u.role === 'housekeeping') throw fail(403, 'You do not have permission to do that.');
  if (!(u.role === 'guest' ? GUEST_METHODS : STAFF_METHODS).includes(method)) throw fail(400, 'Choose a valid payment method.');
  const q = { _id: id }; if (u.role === 'guest') q.guest = u._id; else if (u.role !== 'admin') q.hotel = u.hotel;
  const bk = await Booking.findOne(q);
  if (!bk) { // a separate amenities / restaurant bill (guest had no room booking)
    const iq = { _id: id, kind: 'Amenities' }; if (u.role === 'guest') iq.guest = u._id; else if (u.role !== 'admin') iq.hotel = u.hotel;
    const inv = await Invoice.findOne(iq); if (!inv) throw fail(404, 'Booking not found.');
    const due = inv.total - (inv.paid || 0); if (due <= 0) throw fail(400, 'This bill is already fully paid.');
    const amt = amount ? Math.min(Math.round(Number(amount)), due) : due; if (!(amt > 0)) throw fail(400, 'Enter a valid amount.');
    let last4, brand;
    try { ({ last4, brand } = gateway(method, card, wallet)); } catch (e) {
      if (e.declined) await Payment.create({ hotel: inv.hotel, invoice: inv._id, bookingCode: inv.number, guest: inv.guest, guestName: inv.guestName, amount: amt, method, status: 'Failed', ref: txn(), ...e.declined });
      throw e;
    }
    const payment = await Payment.create({ hotel: inv.hotel, invoice: inv._id, bookingCode: inv.number, guest: inv.guest, guestName: inv.guestName, amount: amt, method, status: 'Paid', ref: txn(), last4, brand, recordedBy: u.role === 'guest' ? 'online' : u.name });
    inv.paid = (inv.paid || 0) + amt; inv.status = inv.paid >= inv.total ? 'Paid' : 'Partial'; await inv.save();
    audit(req, { hotel: inv.hotel, kind: 'Payment', action: 'Payment received', resource: 'payments', target: inv.number, details: `Rs ${amt} via ${method}${last4 ? ' ····' + last4 : ''} · ref ${payment.ref} (amenities bill)` });
    return res.status(201).json({ success: true, data: payment, booking: { _id: inv._id, paid: inv.paid, paymentStatus: inv.status } });
  }
  if (bk.status === 'Cancelled') throw fail(400, 'This booking is cancelled.');
  const bill = billOf(bk); const due = bill - (bk.paid || 0); if (due <= 0) throw fail(400, 'This booking is already fully paid.');
  const amt = amount ? Math.min(Math.round(Number(amount)), due) : due; if (!(amt > 0)) throw fail(400, 'Enter a valid amount.');
  let last4, brand;
  try { ({ last4, brand } = gateway(method, card, wallet)); } catch (e) {
    if (e.declined) await Payment.create({ hotel: bk.hotel, booking: bk._id, bookingCode: bk.code, guest: bk.guest, guestName: bk.guestName, amount: amt, method, status: 'Failed', ref: txn(), ...e.declined });
    throw e;
  }
  const payment = await Payment.create({ hotel: bk.hotel, booking: bk._id, bookingCode: bk.code, guest: bk.guest, guestName: bk.guestName, amount: amt, method, status: 'Paid', ref: txn(), last4, brand, recordedBy: u.role === 'guest' ? 'online' : u.name });
  bk.paid = (bk.paid || 0) + amt; bk.paymentStatus = bk.paid >= bill ? 'Paid' : 'Partial'; bk.payMethod = method; await bk.save();
  await Invoice.updateMany({ booking: bk._id }, { status: bk.paymentStatus });
  audit(req, { hotel: bk.hotel, kind: 'Payment', action: 'Payment received', resource: 'payments', target: bk.code, details: `Rs ${amt} via ${method}${last4 ? ' ····' + last4 : ''} · ref ${payment.ref}` });
  sendMail('payment', bk.guestEmail, { payment, booking: bk, hotel: await Hotel.findById(bk.hotel) });
  res.status(201).json({ success: true, data: payment, booking: bk });
});
