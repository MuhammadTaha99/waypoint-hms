const router = require('express').Router();
const rateLimit = require('express-rate-limit');
const { protect, optionalAuth, authorize } = require('../middleware/auth');
const asyncHandler = require('../middleware/asyncHandler');
const crud = require('../controllers/resources');
const auth = require('../controllers/auth');
const bookings = require('../controllers/bookings');
const reviews = require('../controllers/reviews');
const analytics = require('../controllers/analytics');
const payments = require('../controllers/payments');
const M = require('../models');
const { sendMail } = require('../utils/mailer');
const { addWalkin, removeWalkin } = require('../utils/walkinBill');

const authLimit = rateLimit({ windowMs: 15 * 60 * 1000, limit: 40, standardHeaders: true, legacyHeaders: false, message: { success: false, message: 'Too many attempts. Try again in a few minutes.' } });
router.post('/auth/register', authLimit, auth.register);
router.post('/auth/login', authLimit, auth.login);
router.post('/auth/forgot-password', authLimit, auth.forgotPassword);
router.post('/auth/reset-password/:token', authLimit, auth.resetPassword);
router.get('/auth/me', protect, auth.me);
router.put('/auth/profile', protect, auth.updateProfile);
router.post('/auth/change-password', protect, auth.changePassword);

const A = 'admin', MG = 'manager', RC = 'receptionist', HK = 'housekeeping', G = 'guest';
const STAFF = [A, MG, RC, HK], FRONT = [A, MG, RC], ALL = [A, MG, RC, HK, G];

// Booking engine
router.get('/rooms/search', bookings.search);
router.get('/rooms/calendar', bookings.calendar);
router.post('/bookings/book', protect, bookings.book);
router.post('/bookings/quote', protect, bookings.quote);
router.get('/offers/active', async (req, res, next) => { try { const q = { active: true }; if (req.query.hotel) q.$or = [{ hotel: null }, { hotel: { $exists: false } }, { hotel: req.query.hotel }]; res.json({ success: true, data: await M.Offer.find(q).sort('-createdAt').lean() }); } catch (e) { next(e); } });
router.post('/bookings/:id/cancel', protect, bookings.cancel);
// Verified reviews: public to read, guests can write one only for their own checked-out stay.
router.get('/reviews', reviews.list);
router.get('/reviews/pending', protect, authorize('guest'), reviews.pending);
router.post('/bookings/:id/review', protect, authorize('guest'), reviews.create);
router.put('/reviews/:id', protect, authorize('admin', 'manager'), reviews.moderate);
router.post('/bookings/:id/check-in', protect, authorize(...FRONT), bookings.checkIn);
router.post('/bookings/:id/check-out', protect, authorize(...FRONT), bookings.checkOut);
router.post('/bookings/:id/invoice', protect, authorize(...FRONT), bookings.invoice);
router.post('/bookings/:id/charges', protect, authorize(...FRONT), bookings.addCharge);
router.post('/invoices/:id/email', protect, authorize(...FRONT), bookings.emailInvoice);
router.post('/payments/pay', protect, payments.pay);
router.get('/analytics', protect, authorize(...STAFF), analytics.dashboard);
router.get('/admin/backup', protect, authorize(A), analytics.backup);

// ---- helpers for hooks ----
const stayFor = async (hotel, { guest, roomNumber }) => {
  const q = { hotel, status: 'Checked-in' }; if (roomNumber) q.roomNumber = roomNumber; else if (guest) q.guest = guest; else return null;
  return M.Booking.findOne(q);
};
// Amenity bookings join the guest's stay bill if they have a confirmed / in-house booking covering that date.
const stayCovering = (hotel, { guest, roomNumber, date }) => {
  const q = { hotel, status: { $in: ['Confirmed', 'Checked-in'] }, checkIn: { $lte: date }, checkOut: { $gte: date } };
  if (roomNumber) q.roomNumber = roomNumber; else if (guest) q.guest = guest; else return null;
  return M.Booking.findOne(q).sort('checkIn');
};
const hotelOf = (id) => M.Hotel.findById(id);

const resources = [
  { path: 'hotels', model: M.Hotel, search: ['name', 'city', 'area'], hotelScoped: false, sort: '_id', read: 'public', write: [A],
    hooks: { beforeCreate: async (b) => { delete b.rating; delete b.reviews; return b; }, beforeUpdate: async (b) => { delete b.rating; delete b.reviews; return b; } } }, // rating + review count come only from real guest reviews
  { path: 'users', model: M.User, search: ['name', 'email', 'phone'], hotelScoped: false, sort: 'role name', read: [A, MG, RC], create: [A, RC], update: [A, MG, RC], remove: [A],
    scope: (u) => (u.role === MG ? { hotel: u.hotel } : u.role === RC ? { role: 'guest' } : {}), staffFields: { [MG]: ['shift', 'department', 'status'] },
    hooks: {
      beforeCreate: async (b, req) => { if (req.user.role === RC) { b.role = G; delete b.hotel; } b.password = b.password || require('crypto').randomBytes(9).toString('base64url') + 'A1'; return b; },
      afterCreate: async (doc, req) => { if (doc.role !== G && req.user.role === A) { const link = await auth.issueSetupLink(await M.User.findById(doc._id)); sendMail('staffInvite', doc.email, { name: doc.name, role: doc.role, link }); } },
      beforeUpdate: async (b, doc, req) => { if (doc.role === A && (b.status === 'Inactive' || (b.role && b.role !== A))) throw Object.assign(new Error('An admin account cannot be deactivated or demoted from here (this protects you from locking yourself out).'), { status: 400 }); if (req.user.role === RC) { b = Object.fromEntries(Object.entries({ name: b.name, phone: b.phone, email: b.email, preferences: b.preferences }).filter(([, v]) => v !== undefined)); } if (!b.password) delete b.password; if (doc.role === A && req.user.role !== A) return {}; return b; },
      beforeRemove: async (doc) => { if (doc.role === A) throw Object.assign(new Error('An admin account cannot be deleted.'), { status: 400 }); },
    } },
  { path: 'rooms', model: M.Room, search: ['number', 'type'], sort: 'number', read: 'public', create: [A, MG], update: [A, MG, HK], remove: [A, MG], staffFields: { [HK]: ['hk'] } },
  { path: 'bookings', model: M.Booking, search: ['code', 'guestName', 'roomNumber'], owner: 'guest', read: [...FRONT, G], create: FRONT, update: FRONT, remove: [A, MG],
    hooks: { beforeUpdate: async (b, doc) => {
      const bad = (m, s = 400) => Object.assign(new Error(m), { status: s });
      const room = b.room || doc.room, ci = b.checkIn || doc.checkIn, co = b.checkOut || doc.checkOut, st = b.status || doc.status;
      if (co <= ci) throw bad('Check-out must be after check-in.');
      if (!['Cancelled', 'Checked-out'].includes(st) && (b.room || b.checkIn || b.checkOut)) {
        const clash = await M.Booking.findOne({ _id: { $ne: doc._id }, room, status: { $in: ['Pending', 'Confirmed', 'Checked-in'] }, checkIn: { $lt: co }, checkOut: { $gt: ci } });
        if (clash) throw bad(`That room is already booked for those dates (${clash.code}).`, 409);
        const nights = Math.round((new Date(co) - new Date(ci)) / 864e5); b.nights = nights;
        if (b.checkIn || b.checkOut) { const r = await M.Room.findById(room); if (r) b.total = Math.round(r.price * nights * (1 + (doc.taxRate || 0) / 100)); }
      }
      return b;
    } } },
  { path: 'invoices', model: M.Invoice, search: ['number', 'guestName', 'roomNumber'], owner: 'guest', read: [...FRONT, G], write: FRONT, remove: [A] },
  { path: 'amenities', model: M.Amenity, search: ['name', 'type'], sort: 'name', read: 'public', write: [A, MG] },
  { path: 'packages', model: M.Package, search: ['name'], read: 'public', write: [A] },
  { path: 'offers', model: M.Offer, hotelScoped: false, search: ['title', 'code'], read: [A, MG], write: [A] },
  { path: 'menu', model: M.Menu, search: ['name', 'category'], sort: 'category name', read: 'public', create: [A, MG], update: [A, MG, RC], remove: [A, MG], staffFields: { [RC]: ['available', 'stock', 'wastage'] } },
  { path: 'orders', model: M.Order, search: ['guestName', 'roomNumber'], owner: 'guest', guestCreate: true, guestCancel: true, read: [...FRONT, G], create: [...FRONT, G], update: [...FRONT, G], remove: [A, MG],
    hooks: {
      beforeCreate: async (b, req) => {
        const ids = (b.items || []).map((i) => i.id); const dishes = await M.Menu.find({ _id: { $in: ids }, hotel: b.hotel, available: true });
        b.items = (b.items || []).map((i) => { const d = dishes.find((x) => String(x._id) === String(i.id)); return d ? { name: d.name, qty: Math.max(1, Number(i.qty) || 1), price: d.price } : null; }).filter(Boolean);
        if (!b.items.length) throw Object.assign(new Error('Choose at least one available dish.'), { status: 400 });
        b.total = b.items.reduce((s, i) => s + i.qty * i.price, 0);
        const vs = new Set(dishes.filter((d) => b.items.some((i) => i.name === d.name)).map((d) => d.venue || 'Restaurant')); b.venue = vs.size > 1 ? 'Both' : [...vs][0] || 'Restaurant';
        const stay = await stayFor(b.hotel, { guest: req.user.role === G ? req.user._id : b.guest, roomNumber: req.user.role === G ? null : b.roomNumber });
        if (stay) { b.roomNumber = stay.roomNumber; b.guest = b.guest || stay.guest; b.guestName = b.guestName || stay.guestName; b.addToBill = true; }
        return b;
      },
      afterUpdate: async (o) => { if (o.status === 'Cancelled' && o.billed) { await M.Booking.updateMany({ 'charges.ref': String(o._id) }, { $pull: { charges: { ref: String(o._id) } } }); await removeWalkin(o._id); o.billed = false; await o.save(); } },
      afterCreate: async (o) => {
        const stay = await stayFor(o.hotel, { roomNumber: o.roomNumber });
        if (stay && o.addToBill) { stay.charges.push({ label: `Room service #${String(o._id).slice(-5)}`, amount: o.total, kind: 'Food', ref: String(o._id) }); await stay.save(); o.billed = true; await o.save(); }
        else if (!stay && o.total > 0 && o.guest) { // restaurant / cafe order without a room: separate bill
          const u2 = await M.User.findById(o.guest);
          const inv = await addWalkin({ hotel: o.hotel, guest: o.guest, guestName: o.guestName || u2?.name, guestEmail: u2?.email, date: new Date().toISOString().slice(0, 10) }, `${o.venue || 'Restaurant'} order #${String(o._id).slice(-5)}`, o.total, o._id);
          if (inv) { o.billed = true; await o.save(); }
        }
        const u = o.guest && await M.User.findById(o.guest); const hotel = await hotelOf(o.hotel); if (u) sendMail('order', u.email, { o, hotel });
        crud.notify(o.hotel, 'New food order', `${o.guestName || 'Guest'} · room ${o.roomNumber || '-'} · Rs ${o.total}`, ['receptionist', 'manager']);
      },
    } },
  { path: 'tables', model: M.Table, search: ['guestName'], owner: 'guest', guestCreate: true, guestCancel: true, read: [...FRONT, G], create: [...FRONT, G], update: [...FRONT, G], remove: [A, MG],
    hooks: {
      beforeCreate: async (b) => {
        const bad = (m) => Object.assign(new Error(m), { status: 400 });
        if (!b.hotel || !(await M.Hotel.exists({ _id: b.hotel }))) throw bad('Choose a hotel for your table.');
        if (!/^\d{4}-\d{2}-\d{2}$/.test(String(b.date || ''))) throw bad('Choose a valid date.');
        if (b.date < new Date().toISOString().slice(0, 10)) throw bad('The date cannot be in the past.');
        if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(String(b.time || ''))) throw bad('Choose a valid time.');
        const g = Number(b.guests); if (!Number.isInteger(g) || g < 1 || g > 30) throw bad('Guests must be a whole number from 1 to 30.');
        b.guests = g; b.venue = b.venue === 'Cafe' ? 'Cafe' : 'Restaurant';
        const a = await M.Amenity.findOne({ hotel: b.hotel, type: b.venue });
        if (a) { if (a.status !== 'Open') throw bad(`The ${b.venue.toLowerCase()} is currently ${a.status.toLowerCase()}.`); const open = a.openTime || '00:00', close = a.closeTime || '23:59'; const inside = open <= close ? (b.time >= open && b.time <= close) : (b.time >= open || b.time <= close); if (!inside) throw bad(`The ${b.venue.toLowerCase()} is open ${open} to ${close}.`); }
        return b;
      },
      afterCreate: async (t) => { const u = t.guest && await M.User.findById(t.guest); if (u) sendMail('table', u.email, { t, hotel: await hotelOf(t.hotel) }); },
    } },
  { path: 'amenity-bookings', model: M.AmenityBooking, search: ['amenityName', 'guestName', 'pass'], owner: 'guest', guestCreate: true, guestCancel: true, read: [...FRONT, G], create: [...FRONT, G], update: [...FRONT, G], remove: [A, MG],
    hooks: {
      beforeCreate: async (b, req) => {
        const a = await M.Amenity.findOne({ _id: b.amenity, hotel: b.hotel }); if (!a) throw Object.assign(new Error('Amenity not found.'), { status: 404 });
        if (a.status !== 'Open') throw Object.assign(new Error(`${a.name} is currently ${a.status.toLowerCase()}.`), { status: 400 });
        if (!b.date || !b.time) throw Object.assign(new Error('Choose a date and time slot.'), { status: 400 });
        if (new Date(`${b.date}T${b.time}:00+05:00`) <= new Date()) throw Object.assign(new Error('This time has already passed. Please choose a later time or another date.'), { status: 400 }); // Pakistan time
        const inside = a.openTime <= a.closeTime ? (b.time >= a.openTime && b.time <= a.closeTime) : (b.time >= a.openTime || b.time <= a.closeTime); if (!inside) throw Object.assign(new Error(`${a.name} is open ${a.openTime} to ${a.closeTime}.`), { status: 400 });
        b.persons = Math.max(1, Number(b.persons) || 1);
        const taken = (await M.AmenityBooking.find({ amenity: a._id, date: b.date, time: b.time, status: { $ne: 'Cancelled' } })).reduce((s, x) => s + x.persons, 0);
        if (a.capacity && taken + b.persons > a.capacity) throw Object.assign(new Error('That time slot is full. Pick another slot.'), { status: 409 });
        Object.assign(b, { amenityName: a.name, amenityType: a.type, amount: a.price * b.persons, pass: 'PASS-' + Math.floor(1000 + Math.random() * 9000) });
        const stay = await stayCovering(b.hotel, { guest: req.user.role === G ? req.user._id : b.guest, roomNumber: req.user.role === G ? null : b.roomNumber, date: b.date });
        if (stay) { b.roomNumber = stay.roomNumber; b.guest = b.guest || stay.guest; b.guestName = b.guestName || stay.guestName; }
        return b;
      },
      afterCreate: async (ab) => {
        const u = ab.guest && await M.User.findById(ab.guest); if (u) sendMail('amenity', u.email, { ab, hotel: await hotelOf(ab.hotel) });
        const stay = ab.amount ? await stayCovering(ab.hotel, { guest: ab.guest, roomNumber: ab.roomNumber, date: ab.date }) : null;
        if (stay) { stay.charges.push({ label: `${ab.amenityName} (${ab.persons})`, amount: ab.amount, kind: 'Amenity', ref: String(ab._id) }); await stay.save(); ab.billed = true; await ab.save(); }
        else if (ab.amount > 0) { // no room booking: a separate amenities bill
          const u2 = ab.guest && await M.User.findById(ab.guest);
          const inv = await addWalkin({ hotel: ab.hotel, guest: ab.guest, guestName: ab.guestName || u2?.name, guestEmail: u2?.email, date: ab.date }, `${ab.amenityName} (${ab.persons}) · ${ab.date} ${ab.time}`, ab.amount, ab._id);
          if (inv) { ab.billed = true; await ab.save(); }
        }
      },
      afterUpdate: async (ab) => { // cancelling a slot removes its charge from the bill
        if (ab.status === 'Cancelled' && ab.billed) { await M.Booking.updateMany({ 'charges.ref': String(ab._id) }, { $pull: { charges: { ref: String(ab._id) } } }); ab.billed = false; await removeWalkin(ab._id); await ab.save(); }
      },
    } },
  { path: 'services', model: M.Service, search: ['guestName', 'roomNumber', 'details'], owner: 'guest', guestCreate: true, guestCancel: false, read: [...FRONT, G], create: [...FRONT, G], update: [...FRONT, HK], remove: [A, MG],
    hooks: { beforeCreate: async (b) => { if (b.roomNumber && String(b.roomNumber).length > 10) throw Object.assign(new Error('Enter a valid room number.'), { status: 400 }); if (b.details && String(b.details).length > 500) throw Object.assign(new Error('Details are too long (max 500 characters).'), { status: 400 }); return b; }, afterCreate: (s) => crud.notify(s.hotel, `Service request: ${s.type}`, `${s.guestName || 'Guest'} · room ${s.roomNumber || '-'}: ${s.details || ''}`, ['receptionist', 'manager']) } },
  { path: 'stay-reviews', model: M.Review, search: ['guestName', 'title', 'comment'], read: [A, MG], create: [], update: [], remove: [] },
  { path: 'feedback', model: M.Feedback, search: ['guestName', 'comment'], owner: 'guest', guestCreate: true, read: [A, MG, G], create: [G], update: [], remove: [A, MG],
    hooks: { beforeCreate: async (b) => { if (String(b.target || '').toLowerCase() === 'stay') throw Object.assign(new Error('Stay reviews are written from My bookings after check-out.'), { status: 400 }); return b; } } },
  { path: 'maintenance', model: M.Maintenance, search: ['room', 'issue'], owner: 'guest', guestCreate: true, read: ALL, create: ALL, update: [A, MG, HK], remove: [A, MG],
    hooks: { afterCreate: (m) => crud.notify(m.hotel, 'Maintenance issue reported', `${m.room || 'Area'}: ${m.issue}`, ['housekeeping', 'manager']) } },
  // Housekeeping work goes to ONE person: a task has an assignee, and a housekeeper only ever sees (and can only update) their own tasks.
  // Managers/admin assign and re-assign; check-out auto-assigns the least busy housekeeper.
  { path: 'tasks', model: M.Task, search: ['room', 'task', 'assignedTo'], read: [A, MG, HK], create: [A, MG, HK], update: [A, MG, HK], remove: [A, MG], scope: (u) => (u.role === HK ? { assignee: u._id } : {}),
    staffFields: { [HK]: ['status'] },
    hooks: {
      beforeCreate: async (b, req) => { if (req.user.role === HK) { b.assignee = req.user._id; b.assignedTo = req.user.name; } else if (b.assignee) { const h = await M.User.findOne({ _id: b.assignee, role: HK }); if (!h) throw Object.assign(new Error('Choose a housekeeper from this hotel.'), { status: 400 }); b.assignedTo = h.name; } return b; },
      afterCreate: (t, req) => { if (t.assignee && String(t.assignee) !== String(req.user._id)) M.Notification.create({ hotel: t.hotel, user: t.assignee, title: 'New cleaning task', message: `${t.task} · ${t.room}` }).catch(() => {}); },
      beforeUpdate: async (b, doc, req) => { if (b.assignee && String(b.assignee) !== String(doc.assignee)) { const h = await M.User.findOne({ _id: b.assignee, role: HK }); if (!h) throw Object.assign(new Error('Choose a housekeeper.'), { status: 400 }); b.assignedTo = h.name; req._reassigned = h._id; } return b; },
      afterUpdate: (t, req) => { if (req._reassigned) M.Notification.create({ hotel: t.hotel, user: req._reassigned, title: 'Task assigned to you', message: `${t.task} · ${t.room}` }).catch(() => {}); },
    } },
  { path: 'supplies', model: M.Supply, search: ['item'], sort: 'item', read: [A, MG, HK], write: [A, HK], remove: [A] },
  { path: 'notifications', model: M.Notification, hotelScoped: false, search: ['title', 'message'], read: ALL, create: FRONT, update: ALL, remove: [A, MG], guestFields: ['read'],
    scope: (u) => (u.role === A ? {} : u.role === G ? { user: u._id } : { hotel: u.hotel, $or: [{ user: u._id }, { user: null, roles: u.role }] }), staffFields: { [A]: ['read', 'title', 'message'], [MG]: ['read'], [RC]: ['read'], [HK]: ['read'] } },
  { path: 'approvals', model: M.Approval, search: ['bookingCode', 'reason'], read: FRONT, create: FRONT, update: [A, MG], remove: [A] },
  { path: 'payments', model: M.Payment, search: ['bookingCode', 'guestName', 'ref', 'method'], owner: 'guest', read: [...FRONT, G], create: [], update: [], remove: [] },
  { path: 'logs', model: M.Log, search: ['userName', 'action', 'resource', 'target', 'details', 'kind'], read: [A, MG], create: [], update: [], remove: [] },
];

resources.forEach(({ path, read = ALL, write, create, update, remove = [A], ...cfg }) => {
  const c = crud({ path, ...cfg }); const r = require('express').Router();
  const open = read === 'public'; const gate = (roles) => [authorize(...roles)];
  if (open) { r.get('/', optionalAuth, c.list); r.get('/:id', optionalAuth, c.get); } else { r.get('/', protect, ...gate(read), c.list); r.get('/:id', protect, ...gate(read), c.get); }
  r.post('/', protect, ...gate(create || write || []), c.create);
  r.put('/:id', protect, ...gate(update || write || []), c.update);
  r.delete('/:id', protect, ...gate(remove), c.remove);
  router.use(`/${path}`, r);
});

module.exports = router;