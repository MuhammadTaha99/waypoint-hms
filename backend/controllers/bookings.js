const path = require('path');
const { pathToFileURL } = require('url');
const { Booking, Room, Hotel, Invoice, Task, User, Amenity, AmenityBooking, Notification, Offer, Payment } = require('../models');
const { billOf } = require('../utils/bill');
const { gateway, txn, GUEST_METHODS } = require('./payments');
const asyncHandler = require('../middleware/asyncHandler');
const { sendMail } = require('../utils/mailer');
const { notify } = require('./resources');
const { audit } = require('../utils/audit');

const fail = (status, message) => Object.assign(new Error(message), { status });
const isDate = (s) => /^\d{4}-\d{2}-\d{2}$/.test(String(s));
const nightsBetween = (a, b) => Math.round((new Date(b) - new Date(a)) / 864e5);
const offersLib = () => import(pathToFileURL(path.join(__dirname, '../shared/offers.mjs')).href);
// Offers that could apply to a hotel (its own + hotel-wide ones).
const offersFor = (hotel) => Offer.find({ active: true, $or: [{ hotel: null }, { hotel: { $exists: false } }, { hotel }] }).lean();
const today = () => new Date().toISOString().slice(0, 10);
// Least-busy active housekeeper of a hotel gets the new cleaning task, so work goes to exactly one person.
async function pickHousekeeper(hotel) {
  const hks = await User.find({ hotel, role: 'housekeeping', status: 'Active' }); if (!hks.length) return null;
  const load = await Promise.all(hks.map(async (h) => ({ h, n: await Task.countDocuments({ assignee: h._id, status: { $ne: 'completed' } }) })));
  return load.sort((a, b) => a.n - b.n)[0].h;
}
exports.pickHousekeeper = pickHousekeeper;
const code = () => 'WP-' + Math.random().toString(36).slice(2, 8).toUpperCase();

async function availableRooms({ hotel, checkIn, checkOut, guests = 1, type }) {
  const q = { hotel, status: { $ne: 'Out of service' }, capacity: { $gte: Number(guests) || 1 } };
  if (type) q.type = type;
  const rooms = await Room.find(q).sort('price number');
  const busy = await Booking.find({ hotel, status: { $in: ['Pending', 'Confirmed', 'Checked-in'] }, checkIn: { $lt: checkOut }, checkOut: { $gt: checkIn } }).distinct('room');
  const busySet = new Set(busy.map(String));
  return rooms.filter((r) => !busySet.has(String(r._id)));
}
const advLib = () => import(pathToFileURL(path.join(__dirname, '../shared/advance.mjs')).href);
const availLib = () => import(pathToFileURL(path.join(__dirname, '../shared/availability.mjs')).href);
const checkDates = (a, b) => {
  if (!isDate(a) || !isDate(b)) throw fail(400, 'Choose valid check-in and check-out dates.');
  if (b <= a) throw fail(400, 'Check-out must be after check-in.');
  if (a < today()) throw fail(400, 'Check-in cannot be in the past.');
};

exports.search = asyncHandler(async (req, res) => {
  const { hotel, checkIn, checkOut, guests, type } = req.query;
  if (!hotel) throw fail(400, 'Hotel is required.');
  if (!checkIn && !checkOut) { // no dates chosen yet: list the hotel's room types so guests can browse; booking still needs dates
    const q = { hotel, status: { $ne: 'Out of service' }, capacity: { $gte: Number(guests) || 1 } }; if (type) q.type = type;
    return res.json({ success: true, data: await Room.find(q).sort('price number'), datesChosen: false });
  }
  checkDates(checkIn, checkOut);
  res.json({ success: true, data: await availableRooms({ hotel, checkIn, checkOut, guests, type }), datesChosen: true });
});

// Nights that are fully booked for a hotel (optionally one room type): the guest's calendar greys these out.
exports.calendar = asyncHandler(async (req, res) => {
  const { hotel, type, guests } = req.query; if (!hotel) throw fail(400, 'Hotel is required.');
  const q = { hotel, status: { $ne: 'Out of service' }, capacity: { $gte: Number(guests) || 1 } }; if (type) q.type = type;
  const rooms = await Room.find(q).select('_id').lean(); const from = today(); const days = 180;
  const to = new Date(Date.now() + days * 864e5).toISOString().slice(0, 10);
  const bookings = await Booking.find({ hotel, status: { $in: ['Pending', 'Confirmed', 'Checked-in'] }, checkIn: { $lt: to }, checkOut: { $gt: from } }).select('room checkIn checkOut').lean();
  const { bookedNights } = await availLib();
  res.json({ success: true, data: bookedNights({ rooms, bookings, from, days }) });
});

// Price preview for the booking form: room + chosen add-ons, offers/promo code, tax. The same maths as book().
exports.quote = asyncHandler(async (req, res) => {
  const b = req.body; const hotel = await Hotel.findById(b.hotel); if (!hotel) throw fail(404, 'Hotel not found.');
  checkDates(b.checkIn, b.checkOut);
  const room = await Room.findOne({ _id: b.room, hotel: hotel._id }); if (!room) throw fail(404, 'Room not found.');
  const nights = nightsBetween(b.checkIn, b.checkOut); let addonTotal = 0;
  for (const ad of (Array.isArray(b.addons) ? b.addons : []).slice(0, 8)) { const a = await Amenity.findOne({ _id: ad.amenity, hotel: hotel._id, status: 'Open' }); if (a?.price) addonTotal += a.price * Math.max(1, Math.min(Number(ad.persons) || Number(b.guests) || 1, a.capacity || 50)); }
  const subtotal = room.price * nights + addonTotal;
  const { computeOffers } = await offersLib();
  const r = computeOffers({ offers: await offersFor(hotel._id), hotel: hotel._id, subtotal, nights, checkIn: b.checkIn, today: today(), code: b.promo });
  const tax = hotel.taxRate || 0;
  const total = Math.round((subtotal - r.discount) * (1 + tax / 100)); const { ADVANCE_PCT, advanceOf } = await advLib();
  res.json({ success: true, data: { nights, roomTotal: room.price * nights, addonTotal, subtotal, ...r, tax, total, advancePct: ADVANCE_PCT, advance: advanceOf(total) } });
});

exports.book = asyncHandler(async (req, res) => {
  const u = req.user; const b = req.body;
  const hotelId = u.role === 'admin' || u.role === 'guest' ? b.hotel : u.hotel;
  const hotel = await Hotel.findById(hotelId); if (!hotel) throw fail(404, 'Hotel not found.');
  if (!(Number(b.guests) >= 1 && Number(b.guests) <= 12)) throw fail(400, 'Guests must be between 1 and 12.');
  if (!['admin', 'manager', 'receptionist', 'guest'].includes(u.role)) throw fail(403, 'You do not have permission to do that.');
  // Guests must explicitly confirm the dates they are about to book (the website sends datesConfirmed: true after the guest ticks the box).
  if (u.role === 'guest' && b.datesConfirmed !== true) throw fail(400, 'Please confirm your check-in and check-out dates before booking.');
  checkDates(b.checkIn, b.checkOut);
  // Online bookings: 15% of the whole bill is paid now, the rest later. The payment details are checked BEFORE anything is created,
  // so a wrong or declined card never leaves a half-made booking behind.
  const { ADVANCE_PCT, advanceOf } = await advLib(); let gw = null;
  if (u.role === 'guest') {
    if (!GUEST_METHODS.includes(b.method)) throw fail(400, `Pay the ${ADVANCE_PCT}% advance online to confirm: choose Card, Easypaisa or JazzCash.`);
    gw = gateway(b.method, b.card || {}, b.wallet || {});
  }
  const free = await availableRooms({ hotel: hotel._id, checkIn: b.checkIn, checkOut: b.checkOut, guests: b.guests, type: b.type });
  const room = b.room ? free.find((r) => String(r._id) === String(b.room)) : free[0];
  if (!room) throw fail(409, 'No room of that type is available for those dates. Try different dates or another room type.');
  let guest = u; let info = { name: u.name, email: u.email, phone: u.phone };
  if (u.role !== 'guest') { // staff booking for a guest / walk-in
    if (!b.guestName || String(b.guestName).trim().length < 2) throw fail(400, 'Guest name is required (at least 2 characters).');
    if (b.guestEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(String(b.guestEmail).trim())) throw fail(400, 'Enter a valid guest email address.');
    if (b.guestPhone && !/^\+?[0-9][0-9\s\-()]{6,18}[0-9]$/.test(String(b.guestPhone).trim())) throw fail(400, 'Enter a valid guest phone number.');
    guest = b.guest ? await User.findById(b.guest) : (b.guestEmail ? await User.findOne({ email: String(b.guestEmail).toLowerCase() }) : null);
    info = { name: b.guestName, email: b.guestEmail || guest?.email, phone: b.guestPhone || guest?.phone };
  }
  const nights = nightsBetween(b.checkIn, b.checkOut);
  const total = Math.round(room.price * nights * (1 + (hotel.taxRate || 0) / 100));
  // Guest-shared GPS location (optional): only kept when the guest tapped "Share my location" and the browser returned coordinates.
  let guestLocation;
  if (u.role === 'guest' && b.guestLocation && Number.isFinite(Number(b.guestLocation.lat)) && Number.isFinite(Number(b.guestLocation.lng))) {
    guestLocation = { lat: Number(b.guestLocation.lat), lng: Number(b.guestLocation.lng), accuracy: Number(b.guestLocation.accuracy) || undefined };
  }
  const booking = await Booking.create({ code: code(), hotel: hotel._id, room: room._id, roomNumber: room.number, roomType: room.type, guest: guest?._id, guestName: info.name, guestEmail: info.email, guestPhone: info.phone, checkIn: b.checkIn, checkOut: b.checkOut, nights, guests: Number(b.guests) || 1, status: 'Confirmed', total, source: u.role === 'guest' ? 'Online' : (b.source || 'Walk-in'), notes: b.notes, taxRate: hotel.taxRate || 0, guestLocation });
  // Amenity add-ons chosen while booking go straight onto the SAME bill as the room.
  const extras = [];
  for (const ad of (Array.isArray(b.addons) ? b.addons : []).slice(0, 8)) {
    const a = await Amenity.findOne({ _id: ad.amenity, hotel: hotel._id, status: 'Open' }); if (!a || !a.price) continue;
    const persons = Math.max(1, Math.min(Number(ad.persons) || booking.guests, a.capacity || 50));
    let time = a.openTime > '10:00' ? a.openTime : '10:00'; if (time > a.closeTime) time = a.openTime;
    const ab = await AmenityBooking.create({ hotel: hotel._id, amenity: a._id, amenityName: a.name, amenityType: a.type, guest: booking.guest, guestName: booking.guestName, roomNumber: booking.roomNumber, date: booking.checkIn, time, persons, amount: a.price * persons, pass: 'PASS-' + Math.floor(1000 + Math.random() * 9000), billed: true });
    booking.charges.push({ label: `${a.name} (${persons})`, amount: a.price * persons, kind: 'Amenity', ref: String(ab._id) }); extras.push(ab);
  }
  // Offers & discounts: computed on the server so the price cannot be tampered with from the browser.
  try {
    const sub = room.price * nights + booking.charges.reduce((x, c) => x + c.amount, 0);
    const { computeOffers } = await offersLib();
    const r = computeOffers({ offers: await offersFor(hotel._id), hotel: hotel._id, subtotal: sub, nights, checkIn: b.checkIn, today: today(), code: b.promo });
    if (b.promo && r.error) { await Promise.all([booking.deleteOne(), ...extras.map((x) => x.deleteOne())]); throw fail(400, r.error); }
    if (r.discount > 0) { booking.discount = r.discount; booking.offers = r.applied.map((a) => ({ title: a.title, code: a.code, amount: a.amount })); booking.offerCode = String(b.promo || '').toUpperCase() || undefined; await booking.save(); }
    else if (extras.length) await booking.save();
  } catch (e) { if (e.status) throw e; if (extras.length) await booking.save(); }
  let payment = null;
  if (gw) { // the advance, calculated on the final bill (room + add-ons + tax - discount)
    const bill = billOf(booking); const adv = Math.min(bill, advanceOf(bill));
    payment = await Payment.create({ hotel: hotel._id, booking: booking._id, bookingCode: booking.code, guest: booking.guest, guestName: booking.guestName, amount: adv, method: b.method, status: 'Paid', ref: txn(), last4: gw.last4, brand: gw.brand, recordedBy: 'online' });
    booking.paid = adv; booking.paymentStatus = adv >= bill ? 'Paid' : 'Partial'; booking.payMethod = b.method; await booking.save();
    audit(req, { hotel: hotel._id, kind: 'Payment', action: 'Advance received', resource: 'payments', target: booking.code, details: `Rs ${adv} (${ADVANCE_PCT}% of Rs ${bill}) via ${b.method}${gw.last4 ? ' ····' + gw.last4 : ''} · ref ${payment.ref}` });
  }
  audit(req, { hotel: hotel._id, kind: 'Booking', action: 'New booking', resource: 'bookings', target: booking.code, details: `${booking.roomType} ${booking.roomNumber} · ${booking.checkIn} to ${booking.checkOut} · ${booking.guestName}${booking.discount ? ` · discount Rs ${booking.discount}` : ''}${extras.length ? ` · ${extras.length} amenities` : ''}${u.role === 'guest' ? ' · dates confirmed by guest' : ''}` });
  sendMail('booking', booking.guestEmail, { booking, hotel, extras, payment });
  notify(hotel._id, 'New booking', `${booking.guestName} booked ${booking.roomType} ${booking.roomNumber} (${booking.checkIn} to ${booking.checkOut})${extras.length ? ' + ' + extras.length + ' amenities' : ''}.`, ['manager', 'receptionist']);
  res.status(201).json({ success: true, data: booking, payment, advancePct: ADVANCE_PCT, emailed: !!booking.guestEmail });
});

const load = async (req) => {
  const q = { _id: req.params.id }; if (req.user.role === 'guest') q.guest = req.user._id; else if (req.user.role !== 'admin') q.hotel = req.user.hotel;
  const bk = await Booking.findOne(q); if (!bk) throw fail(404, 'Booking not found.'); return bk;
};

exports.cancel = asyncHandler(async (req, res) => {
  const bk = await load(req);
  if (!['Pending', 'Confirmed'].includes(bk.status)) throw fail(400, `A ${bk.status.toLowerCase()} booking cannot be cancelled.`);
  const hoursLeft = (new Date(bk.checkIn + 'T14:00:00Z') - Date.now()) / 36e5; const late = req.user.role === 'guest' && hoursLeft < 48;
  if (late) bk.notes = `${bk.notes ? bk.notes + ' | ' : ''}Late cancellation (under 48 hours before arrival): first night may be charged.`;
  bk.status = 'Cancelled'; await bk.save();
  const hotel = await Hotel.findById(bk.hotel); sendMail('cancelled', bk.guestEmail, { booking: bk, hotel });
  audit(req, { hotel: bk.hotel, kind: 'Booking', action: late ? 'Booking cancelled (late)' : 'Booking cancelled', resource: 'bookings', target: bk.code, details: `${bk.guestName} · ${bk.checkIn} to ${bk.checkOut}` });
  res.json({ success: true, data: bk, lateCancellation: late, message: late ? 'Cancelled. This is inside the 48-hour free-cancellation window, so the first night may be charged.' : 'Booking cancelled.' });
});

exports.checkIn = asyncHandler(async (req, res) => {
  const bk = await load(req);
  if (bk.status !== 'Confirmed') throw fail(400, 'Only confirmed bookings can be checked in.');
  bk.status = 'Checked-in'; bk.keyIssued = true; await bk.save();
  await Room.findByIdAndUpdate(bk.room, { status: 'Occupied', hk: 'occupied' });
  audit(req, { hotel: bk.hotel, kind: 'Stay', action: 'Guest checked in', resource: 'bookings', target: bk.code, details: `${bk.guestName} · room ${bk.roomNumber}` });
  res.json({ success: true, data: bk });
});

function buildInvoice(bk, hotel) {
  const base = bk.total ? Math.round(bk.total / (1 + (hotel.taxRate || 0) / 100)) : 0;
  const extra = (bk.charges || []).reduce((s, c) => s + c.amount, 0);
  const subtotal = base + extra - (bk.discount || 0); const tax = Math.round(subtotal * (hotel.taxRate || 0) / 100);
  return { number: 'INV-' + Date.now().toString(36).toUpperCase(), hotel: hotel._id, booking: bk._id, guest: bk.guest, guestName: bk.guestName, guestEmail: bk.guestEmail, roomNumber: bk.roomNumber,
    items: [{ label: `${bk.roomType} x ${bk.nights} night${bk.nights > 1 ? 's' : ''}`, qty: bk.nights, amount: base }, ...(bk.charges || []).map((c) => ({ label: c.label, qty: 1, amount: c.amount })), ...(bk.discount ? [{ label: 'Discount', qty: 1, amount: -bk.discount }] : [])],
    subtotal, tax, total: subtotal + tax, status: bk.paymentStatus, issuedAt: today() };
}

exports.checkOut = asyncHandler(async (req, res) => {
  const bk = await load(req);
  if (bk.status !== 'Checked-in') throw fail(400, 'Only checked-in guests can be checked out.');
  const hotel = await Hotel.findById(bk.hotel);
  bk.status = 'Checked-out'; await bk.save();
  await Room.findByIdAndUpdate(bk.room, { status: 'Available', hk: 'dirty' });
  const hk = await pickHousekeeper(bk.hotel);
  await Task.create({ hotel: bk.hotel, room: bk.roomNumber, task: 'Clean checkout room', area: 'Room', priority: 'high', date: today(), time: '12:30', assignee: hk?._id, assignedTo: hk?.name || '' });
  if (hk) Notification.create({ hotel: bk.hotel, user: hk._id, title: 'New cleaning task', message: `Room ${bk.roomNumber} needs cleaning after check-out.` }).catch(() => {});
  const invoice = await Invoice.create(buildInvoice(bk, hotel));
  sendMail('invoice', invoice.guestEmail, { invoice, hotel });
  // Ask the guest for a review now that the stay is over (shown as a pop-up in their panel + notification + e-mail).
  if (bk.guest) Notification.create({ hotel: bk.hotel, user: bk.guest, title: 'How was your stay?', message: `Thank you for staying at ${hotel.name}. Please rate your stay from My bookings.` }).catch(() => {});
  if (bk.guestEmail) sendMail('reviewInvite', bk.guestEmail, { booking: bk, hotel });
  audit(req, { hotel: bk.hotel, kind: 'Stay', action: 'Guest checked out', resource: 'bookings', target: bk.code, details: `${bk.guestName} · room ${bk.roomNumber} · invoice ${invoice.number}` });
  res.json({ success: true, data: bk, invoice, reviewRequested: !!bk.guest });
});

exports.invoice = asyncHandler(async (req, res) => {
  const bk = await load(req); const hotel = await Hotel.findById(bk.hotel);
  const invoice = await Invoice.create(buildInvoice(bk, hotel));
  res.status(201).json({ success: true, data: invoice });
});

exports.addCharge = asyncHandler(async (req, res) => {
  const bk = await load(req); const { label, amount, kind } = req.body;
  if (!label || !(Number(amount) > 0)) throw fail(400, 'Enter a charge description and a positive amount.');
  if (['Checked-out', 'Cancelled'].includes(bk.status)) throw fail(400, 'This booking is closed.');
  bk.charges.push({ label, amount: Number(amount), kind: kind || 'Extra' }); await bk.save();
  audit(req, { hotel: bk.hotel, kind: 'Payment', action: 'Charge added to bill', resource: 'bookings', target: bk.code, details: `${label}: Rs ${Number(amount)}` });
  res.json({ success: true, data: bk });
});

exports.emailInvoice = asyncHandler(async (req, res) => {
  const q = { _id: req.params.id }; if (req.user.role !== 'admin') q.hotel = req.user.hotel;
  const inv = await Invoice.findOne(q); if (!inv) throw fail(404, 'Invoice not found.');
  if (!inv.guestEmail) throw fail(400, 'This guest has no email address on file.');
  const hotel = await Hotel.findById(inv.hotel);
  const ok = await sendMail('invoice', inv.guestEmail, { invoice: inv, hotel });
  res.json({ success: true, message: ok ? `Invoice emailed to ${inv.guestEmail}.` : 'Email is not configured on the server yet (see backend/.env).' });
});
