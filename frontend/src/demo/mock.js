// In-browser fake backend for the preview / demo build. Same method names as services/api.js.
import { buildSeed, PASSWORD, addDays, nightsBetween } from '@shared/catalog.mjs';
import { computeAnalytics } from '@shared/analytics.mjs';
import { computeOffers } from '@shared/offers.mjs';
import { ADVANCE_PCT, advanceOf } from '@shared/advance.mjs';
import { bookedNights } from '@shared/availability.mjs';
import { emailError, nameError, passwordError, phoneError } from '../utils/validate.js';

const today = new Date().toISOString().slice(0, 10);
const DB = buildSeed(today);
DB.reviews = []; DB['stay-reviews'] = DB.reviews; // verified stay reviews; both names point at the same rows (staff table + public list)
const RCATS = ['cleanliness', 'staff', 'comfort', 'value'];
const pubName = (n = '') => { const p = String(n).trim().split(/\s+/); return p.length > 1 ? `${p[0]} ${p[p.length - 1][0].toUpperCase()}.` : (p[0] || 'Guest'); };
function reviewSummary(hotel) {
  const rows = DB.reviews.filter((r) => !r.hidden && (!hotel || r.hotel === hotel)); const count = rows.length;
  const categories = {}; RCATS.forEach((c) => { const v = rows.map((r) => r.scores?.[c]).filter((x) => x >= 1); categories[c] = v.length ? Math.round(v.reduce((a, b) => a + b, 0) / v.length * 10) / 10 : null; });
  return { count, average: count ? Math.round(rows.reduce((a, r) => a + r.rating, 0) / count * 10) / 10 : 0, breakdown: [5, 4, 3, 2, 1].map((n) => [n, rows.filter((r) => r.rating === n).length]), categories };
}
const refreshHotel = (id) => { const h = DB.hotels.find((x) => x._id === id); if (h) { const m = reviewSummary(id); h.rating = m.average; h.reviews = m.count; } };
const SESSION = 'wp_demo_uid';
export const outbox = [];
const wait = (ms = 120) => new Promise((r) => setTimeout(r, ms));
const bad = (m, status = 400) => Object.assign(new Error(m), { status });
const clone = (x) => JSON.parse(JSON.stringify(x));
const nid = (() => { let n = 0; return () => (0xabc000000 + ++n).toString(16).padStart(24, '0'); })();
const safe = (u) => { if (!u) return u; const { password, ...rest } = u; return clone(rest); };
const now = () => new Date().toISOString();
const cur = () => { const u = DB.users.find((x) => x._id === sessionStorage.getItem(SESSION)); if (!u) throw bad('Please sign in to continue.', 401); return u; };
const optUser = () => DB.users.find((x) => x._id === sessionStorage.getItem(SESSION));

function mail(to, subject, lines) {
  if (!to) return; outbox.unshift({ id: nid(), to, subject, lines, at: new Date() });
  window.dispatchEvent(new CustomEvent('wp-mail', { detail: { to, subject } }));
}
const note = (hotel, title, message, roles = ['manager', 'receptionist'], user) => DB.notifications.unshift({ _id: nid(), hotel, user, roles, title, message, read: false, createdAt: now() });
const audit = (kind, action, resource, target, details, actor) => { const u = actor || (typeof cur === 'function' ? (() => { try { return cur(); } catch { return null; } })() : null); DB.logs.unshift({ _id: nid(), hotel: u?.hotel, userName: u?.name || 'guest', role: u?.role, kind, action, resource, target, details, ip: '127.0.0.1', createdAt: now() }); };
const SKIPK = ['password', 'photo', '_id', 'createdAt', 'updatedAt', 'charges'];
const short = (v) => { const t = v == null || v === '' ? 'empty' : typeof v === 'object' ? JSON.stringify(v) : String(v); return t.length > 40 ? t.slice(0, 37) + '...' : t; };
const targetOf = (d) => d.code || d.name || d.title || d.number || d.item || d.task || d.issue || d.guestName || d.email || d.amenityName || String(d._id).slice(-6);
const gateway = (method, card = {}, wallet = {}) => { let last4, brand;
    if (method === 'Card') { const d = String(card.number || '').replace(/\D/g, ''); if (d.length < 13 || d.length > 19) throw bad('Enter a valid card number.'); if (!/^(0[1-9]|1[0-2])\/\d{2}$/.test(card.expiry || '')) throw bad('Enter the expiry as MM/YY.'); if (!/^\d{3,4}$/.test(card.cvv || '')) throw bad('Enter the 3 or 4 digit security code.'); if (d === '4000000000000002') throw bad('Your card was declined. Try another card.', 402); last4 = d.slice(-4); brand = d[0] === '4' ? 'Visa' : d[0] === '5' ? 'Mastercard' : 'Card'; }
    else if (['Easypaisa', 'JazzCash'].includes(method)) { const n = String(wallet.number || '').replace(/\D/g, ''); if (!/^03\d{9}$/.test(n)) throw bad('Enter a valid mobile number like 03XXXXXXXXX.'); last4 = n.slice(-4); }
  return { last4, brand }; };
const billOf = (b) => Math.round((b.total || 0) + ((b.charges || []).reduce((s, c) => s + c.amount, 0) - (b.discount || 0)) * (1 + (b.taxRate ?? 16) / 100));
const wTotals = (inv, rate) => { inv.subtotal = inv.items.reduce((x, i) => x + i.amount, 0); inv.tax = Math.round(inv.subtotal * rate / 100); inv.total = inv.subtotal + inv.tax; inv.status = inv.paid >= inv.total && inv.total > 0 ? 'Paid' : inv.paid > 0 ? 'Partial' : 'Unpaid'; };
const addWalkin = ({ hotel, guest, guestName, date }, label, amount, ref) => { if (!(amount > 0)) return null; const rate = hotelOf(hotel)?.taxRate ?? 16; const gu = DB.users.find((x) => x._id === guest);
  let inv = DB.invoices.find((i) => i.kind === 'Amenities' && i.hotel === hotel && i.issuedAt === date && i.status !== 'Paid' && (guest ? i.guest === guest : i.guestName === guestName));
  if (!inv) { inv = { _id: nid(), number: 'AMN-' + Date.now().toString(36).toUpperCase(), kind: 'Amenities', hotel, guest, guestName: guestName || gu?.name, guestEmail: gu?.email, issuedAt: date, items: [], paid: 0, createdAt: now() }; DB.invoices.unshift(inv); }
  inv.items.push({ label, qty: 1, amount, ref }); wTotals(inv, rate); return inv; };
const removeWalkin = (ref) => { const inv = DB.invoices.find((i) => i.kind === 'Amenities' && i.items.some((x) => x.ref === ref)); if (!inv) return; inv.items = inv.items.filter((x) => x.ref !== ref); wTotals(inv, hotelOf(inv.hotel)?.taxRate ?? 16); if (!inv.items.length && !inv.paid) DB.invoices = DB.invoices.filter((i) => i !== inv); };
const stayCovering = (hotel, { guest, roomNumber, date }) => DB.bookings.find((b) => b.hotel === hotel && ['Confirmed', 'Checked-in'].includes(b.status) && b.checkIn <= date && b.checkOut >= date && (roomNumber ? b.roomNumber === roomNumber : guest && b.guest === guest));
const pickHk = (hotel) => DB.users.filter((u) => u.hotel === hotel && u.role === 'housekeeping' && u.status === 'Active').map((h) => ({ h, n: DB.tasks.filter((t) => t.assignee === h._id && t.status !== 'completed').length })).sort((a, b) => a.n - b.n)[0]?.h;
const OWNER = { payments: 1, bookings: 1, invoices: 1, orders: 1, tables: 1, 'amenity-bookings': 1, services: 1, feedback: 1, maintenance: 1 };
const NOHOTEL = ['hotels', 'users', 'notifications'];

function scoped(resource, u) {
  let rows = DB[resource]; if (!u) return rows;
  if (resource === 'users') return u.role === 'manager' ? rows.filter((r) => r.hotel === u.hotel) : u.role === 'receptionist' ? rows.filter((r) => r.role === 'guest') : rows;
  if (resource === 'notifications') return u.role === 'admin' ? rows : u.role === 'guest' ? rows.filter((r) => r.user === u._id) : rows.filter((r) => r.hotel === u.hotel && (r.user === u._id || (!r.user && (r.roles || []).includes(u.role))));
  if (resource === 'tasks' && u.role === 'housekeeping') return rows.filter((r) => r.hotel === u.hotel && r.assignee === u._id);
  if (u.role === 'guest') return OWNER[resource] ? rows.filter((r) => r.guest === u._id) : rows;
  if (u.role !== 'admin' && !NOHOTEL.includes(resource)) return rows.filter((r) => r.hotel === u.hotel);
  return rows;
}
const stay = (hotel, { guest, roomNumber }) => DB.bookings.find((b) => b.hotel === hotel && b.status === 'Checked-in' && (roomNumber ? b.roomNumber === roomNumber : guest && b.guest === guest));
const freeRooms = ({ hotel, checkIn, checkOut, guests = 1, type }) => {
  const busy = new Set(DB.bookings.filter((b) => b.hotel === hotel && ['Pending', 'Confirmed', 'Checked-in'].includes(b.status) && b.checkIn < checkOut && b.checkOut > checkIn).map((b) => b.room));
  return DB.rooms.filter((r) => r.hotel === hotel && r.status !== 'Out of service' && r.capacity >= (Number(guests) || 1) && (!type || r.type === type) && !busy.has(r._id)).sort((a, b) => a.price - b.price);
};
const checkDates = (a, b) => { if (!a || !b) throw bad('Choose valid check-in and check-out dates.'); if (b <= a) throw bad('Check-out must be after check-in.'); if (a < today) throw bad('Check-in cannot be in the past.'); };
const hotelOf = (id) => DB.hotels.find((h) => h._id === id);

function buildInvoice(bk, hotel) {
  const base = Math.round(bk.total / (1 + hotel.taxRate / 100)); const extra = (bk.charges || []).reduce((s, c) => s + c.amount, 0);
  const subtotal = base + extra - (bk.discount || 0); const tax = Math.round(subtotal * hotel.taxRate / 100);
  return { _id: nid(), number: 'INV-' + Date.now().toString(36).toUpperCase(), hotel: hotel._id, booking: bk._id, guest: bk.guest, guestName: bk.guestName, guestEmail: bk.guestEmail, roomNumber: bk.roomNumber,
    items: [{ label: `${bk.roomType} x ${bk.nights} night${bk.nights > 1 ? 's' : ''}`, qty: bk.nights, amount: base }, ...(bk.charges || []).map((c) => ({ label: c.label, qty: 1, amount: c.amount })), ...(bk.discount ? [{ label: 'Discount' + ((bk.offers || []).length ? ' (' + bk.offers.map((o) => o.title).join(', ') + ')' : ''), qty: 1, amount: -bk.discount }] : [])], subtotal, tax, total: subtotal + tax, status: bk.paymentStatus, issuedAt: today, createdAt: now() };
}
const myBooking = (id) => { const u = cur(); const b = DB.bookings.find((x) => x._id === id && (u.role === 'guest' ? x.guest === u._id : u.role === 'admin' || x.hotel === u.hotel)); if (!b) throw bad('Booking not found.', 404); return b; };

export const api = {
  async login(email, password) { await wait(); const u = DB.users.find((x) => x.email === String(email).trim().toLowerCase()); if (!u || u.password !== password) { audit('Security', 'Failed sign-in', 'auth', String(email).trim().toLowerCase(), u ? 'Wrong password' : 'Unknown email', { name: String(email).trim().toLowerCase(), role: u?.role, hotel: u?.hotel }); throw bad('Incorrect email or password.', 401); } sessionStorage.setItem(SESSION, u._id); audit('Login', 'Signed in', 'auth', u.email, '', u); return { token: u._id, user: safe(u) }; },
  async register(v) { await wait(); if (!v.name || !v.email || !v.password) throw bad('Name, email and password are required.'); const ve = nameError(v.name) || emailError(v.email) || phoneError(v.phone) || passwordError(v.password); if (ve) throw bad(ve);
    if (DB.users.some((x) => x.email === v.email.toLowerCase())) throw bad('This email is already registered.', 409);
    const u = { _id: nid(), name: v.name, email: v.email.toLowerCase(), password: v.password, phone: v.phone || '', role: 'guest', status: 'Active', createdAt: now() }; DB.users.push(u); sessionStorage.setItem(SESSION, u._id);
    mail(u.email, 'Welcome to Waypoint Hotels', ['Your account is ready.', 'Explore luxury hotels across Karachi, Lahore, Islamabad, Murree and Multan.']); return { token: u._id, user: safe(u) }; },
  async me() { return safe(cur()); },
  async updateProfile(b) { const u = cur(); const pe = (b.name !== undefined && nameError(b.name)) || (b.phone !== undefined && phoneError(b.phone)); if (pe) throw bad(pe); if (b.photo && !/^data:image\/(jpeg|png|webp);base64,/i.test(b.photo)) throw bad('Photo must be a JPEG, PNG or WebP image.'); ['name', 'phone', 'photo', 'preferences'].forEach((k) => b[k] !== undefined && (u[k] = b[k])); return safe(u); },
  async changePassword({ currentPassword, newPassword }) { await wait(); const u = cur(); if (u.password !== currentPassword) throw bad('Current password is incorrect.'); const pe = passwordError(newPassword, 'New password'); if (pe) throw bad(pe); if (newPassword === currentPassword) throw bad('Choose a new password that is different from the current one.'); u.password = newPassword; mail(u.email, 'Your Waypoint password was changed', ['Your password was just changed.']); return { success: true }; },
  async forgot(email) { await wait(); const u = DB.users.find((x) => x.email === String(email).trim().toLowerCase());
    if (u) { u.resetToken = nid(); mail(u.email, 'Reset your Waypoint password', ['We received a request to reset your password. This link is valid for 30 minutes.', `RESET_LINK:/reset-password/${u.resetToken}`]); }
    return 'If that email is registered, a reset link has been sent.'; },
  async reset(token, password) { await wait(); const u = DB.users.find((x) => x.resetToken === token); if (!u) throw bad('This reset link is invalid or has expired. Request a new one.'); const pe = passwordError(password); if (pe) throw bad(pe); u.password = password; delete u.resetToken; mail(u.email, 'Your Waypoint password was changed', ['Your password was just changed.']); return 'Password reset. You can sign in now.'; },

  async list(resource, params = {}) {
    await wait(60); const u = optUser(); let rows = scoped(resource, u);
    Object.entries(params).forEach(([k, v]) => { if (v === '' || v == null || ['limit', 'sort', 'search'].includes(k)) return; const set = String(v).split(','); rows = rows.filter((r) => set.includes(String(r[k]))); });
    if (!['hotels', 'rooms', 'amenities', 'menu', 'packages', 'supplies'].includes(resource)) rows = rows.slice().sort((a, b) => String(b.createdAt || '').localeCompare(String(a.createdAt || '')));
    return clone(rows).map((r) => { delete r.password; return r; });
  },
  async get(resource, id) { const r = (await this.list(resource)).find((x) => x._id === id); if (!r) throw bad('Record not found.', 404); return r; },
  async create(resource, body) {
    await wait(); const u = cur(); const b = { ...body, _id: nid(), createdAt: now(), updatedAt: now() };
    if (resource === 'feedback' && String(b.target || '').toLowerCase() === 'stay') throw bad('Stay reviews are written from My bookings after check-out.');
    if (u.role === 'guest') { b.guest = u._id; b.guestName = u.name; b.reportedBy = u.name; } else if (u.role !== 'admin' && !NOHOTEL.includes(resource)) b.hotel = u.hotel;
    if (resource === 'tasks') { if (u.role === 'housekeeping') { b.assignee = u._id; b.assignedTo = u.name; } else if (b.assignee) { const h = DB.users.find((x) => x._id === b.assignee && x.role === 'housekeeping'); if (!h) throw bad('Choose a housekeeper from this hotel.'); b.assignedTo = h.name; if (h._id !== u._id) note(b.hotel, 'New cleaning task', `${b.task} · ${b.room}`, [], h._id); } b.status = b.status || 'pending'; }
    if (resource === 'users') { if (u.role === 'receptionist') { b.role = 'guest'; delete b.hotel; } if (DB.users.some((x) => x.email === String(b.email).toLowerCase())) throw bad('That email already exists.', 409); b.email = String(b.email).toLowerCase(); b.password = b.password || PASSWORD; b.status = b.status || 'Active';
      if (b.role !== 'guest') mail(b.email, 'Your Waypoint staff account', [`An account with the role "${b.role}" was created for you.`, 'Use the link to set your password (valid 24 hours).']); }
    if (resource === 'orders') { const items = (b.items || []).map((i) => { const d = DB.menu.find((m) => m._id === i.id && m.available); return d ? { name: d.name, qty: Math.max(1, +i.qty || 1), price: d.price } : null; }).filter(Boolean); if (!items.length) throw bad('Choose at least one available dish.');
      b.items = items; b.total = items.reduce((s, i) => s + i.qty * i.price, 0); b.status = 'Placed'; b.addToBill = true; const s = stay(b.hotel, { guest: u.role === 'guest' ? u._id : b.guest, roomNumber: u.role === 'guest' ? null : b.roomNumber });
      if (s) { b.roomNumber = s.roomNumber; b.guest = b.guest || s.guest; b.guestName = b.guestName || s.guestName; s.charges.push({ label: `Room service #${b._id.slice(-5)}`, amount: b.total, kind: 'Food', ref: b._id }); b.billed = true; }
      if (!s && b.guest && b.total > 0) { if (addWalkin({ hotel: b.hotel, guest: b.guest, guestName: b.guestName || u.name, date: today }, `${b.venue || 'Restaurant'} order #${String(b._id).slice(-5)}`, b.total, b._id)) b.billed = true; }
      const gu = DB.users.find((x) => x._id === b.guest); if (gu) mail(gu.email, 'Order received', items.map((i) => `${i.qty} x ${i.name} · Rs ${i.qty * i.price}`).concat([`Total Rs ${b.total}, added to your room bill.`])); note(b.hotel, 'New food order', `${b.guestName || 'Guest'} · room ${b.roomNumber || '-'} · Rs ${b.total}`, ['receptionist', 'manager']); }
    if (resource === 'amenity-bookings') { const a = DB.amenities.find((x) => x._id === b.amenity); if (!a) throw bad('Amenity not found.', 404); if (a.status !== 'Open') throw bad(`${a.name} is currently ${a.status.toLowerCase()}.`); if (!b.date || !b.time) throw bad('Choose a date and time slot.');
      if (b.time < a.openTime || b.time > a.closeTime) throw bad(`${a.name} is open ${a.openTime} to ${a.closeTime}.`); b.persons = Math.max(1, +b.persons || 1);
      const taken = DB['amenity-bookings'].filter((x) => x.amenity === a._id && x.date === b.date && x.time === b.time && x.status !== 'Cancelled').reduce((s, x) => s + x.persons, 0); if (a.capacity && taken + b.persons > a.capacity) throw bad('That time slot is full. Pick another slot.', 409);
      Object.assign(b, { hotel: b.hotel || a.hotel, amenityName: a.name, amenityType: a.type, amount: a.price * b.persons, pass: 'PASS-' + Math.floor(1000 + Math.random() * 9000), status: 'Confirmed' });
      const s = stayCovering(b.hotel, { guest: u.role === 'guest' ? u._id : b.guest, roomNumber: u.role === 'guest' ? null : b.roomNumber, date: b.date }); if (s) { b.roomNumber = s.roomNumber; b.guest = b.guest || s.guest; b.guestName = b.guestName || s.guestName; if (b.amount) { s.charges.push({ label: `${a.name} (${b.persons})`, amount: b.amount, kind: 'Amenity', ref: b._id }); b.billed = true; } }
      if (!s && b.amount > 0) { if (addWalkin({ hotel: b.hotel, guest: b.guest, guestName: b.guestName || u.name, date: b.date }, `${a.name} (${b.persons}) · ${b.date} ${b.time}`, b.amount, b._id)) b.billed = true; }
      const gu = DB.users.find((x) => x._id === b.guest); if (gu) mail(gu.email, `Amenity booked: ${a.name}`, [`${b.date} at ${b.time} · ${b.persons} people`, `Access pass: ${b.pass}`]); }
    if (resource === 'tables') { if (!b.hotel || !hotelOf(b.hotel)) throw bad('Choose a hotel for your table.'); if (!/^\d{4}-\d{2}-\d{2}$/.test(String(b.date || ''))) throw bad('Choose a valid date.'); if (b.date < today) throw bad('The date cannot be in the past.'); if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(String(b.time || ''))) throw bad('Choose a valid time.'); const gn = Number(b.guests); if (!Number.isInteger(gn) || gn < 1 || gn > 30) throw bad('Guests must be a whole number from 1 to 30.'); b.guests = gn; b.venue = b.venue === 'Cafe' ? 'Cafe' : 'Restaurant'; const ov = DB.amenities.find((a) => a.hotel === b.hotel && a.type === b.venue); if (ov && ov.status !== 'Open') throw bad(`The ${b.venue.toLowerCase()} is currently ${ov.status.toLowerCase()}.`); b.status = 'Confirmed'; const gu = DB.users.find((x) => x._id === b.guest); if (gu) mail(gu.email, 'Table reserved', [`${b.date} at ${b.time} for ${b.guests} guests`]); }
    if (resource === 'services') { b.status = 'Pending'; note(b.hotel, `Service request: ${b.type}`, `${b.guestName || 'Guest'} · room ${b.roomNumber || '-'}: ${b.details || ''}`, ['receptionist', 'manager']); }
    if (resource === 'maintenance') { b.status = b.status || 'open'; note(b.hotel, 'Maintenance issue reported', `${b.room || 'Area'}: ${b.issue}`, ['housekeeping', 'manager']); }
    DB[resource].push(b); audit('Create', `Created ${resource}`, resource, targetOf(b)); return clone(b);
  },
  async update(resource, id, body) { await wait(80); const u = cur(); const r = DB[resource].find((x) => x._id === id); if (!r) throw bad('Record not found.', 404);
    let b = { ...body }; delete b._id; if (!b.password) delete b.password; if (u.role !== 'admin') delete b.hotel;
    if (resource === 'tasks') { if (u.role === 'housekeeping') b = { status: b.status }; else if (b.assignee && b.assignee !== r.assignee) { const h = DB.users.find((x) => x._id === b.assignee && x.role === 'housekeeping'); if (!h) throw bad('Choose a housekeeper.'); b.assignedTo = h.name; note(r.hotel, 'Task assigned to you', `${r.task} · ${r.room}`, [], h._id); } }
    if (resource === 'orders' && b.status === 'Cancelled' && r.billed) { DB.bookings.forEach((x) => { x.charges = (x.charges || []).filter((c) => c.ref !== r._id); }); removeWalkin(r._id); b.billed = false; }
    if (resource === 'amenity-bookings' && b.status === 'Cancelled' && r.billed) { DB.bookings.forEach((x) => { x.charges = (x.charges || []).filter((c) => c.ref !== r._id); }); removeWalkin(r._id); b.billed = false; }
    const ch = Object.keys(b).filter((k) => !SKIPK.includes(k) && short(r[k]) !== short(b[k])).slice(0, 8).map((k) => `${k}: ${short(r[k])} → ${short(b[k])}`).join('; '); audit('Update', `Updated ${resource}`, resource, targetOf(r), ch);
    Object.assign(r, b, { updatedAt: now() }); return safe(r); },
  async remove(resource, id) { await wait(80); { const d = DB[resource].find((x) => x._id === id); if (d) audit('Delete', `Deleted ${resource}`, resource, targetOf(d)); } DB[resource] = DB[resource].filter((x) => x._id !== id); return { success: true }; },
  async searchRooms(q) { await wait(); if (!q.checkIn && !q.checkOut) return clone(DB.rooms.filter((r) => r.hotel === q.hotel && r.status !== 'Out of service' && r.capacity >= (Number(q.guests) || 1) && (!q.type || r.type === q.type))); checkDates(q.checkIn, q.checkOut); return clone(freeRooms(q)); },
  async calendar(q) { await wait(60); const rooms = DB.rooms.filter((r) => r.hotel === q.hotel && r.status !== 'Out of service' && r.capacity >= (Number(q.guests) || 1) && (!q.type || r.type === q.type)); return clone(bookedNights({ rooms, bookings: DB.bookings.filter((b) => b.hotel === q.hotel && ['Pending', 'Confirmed', 'Checked-in'].includes(b.status)), from: today })); },
  async offers(hotel) { await wait(60); return clone(DB.offers.filter((o) => o.active && (!o.hotel || o.hotel === hotel))); },
  async quote(b) { await wait(120); const hotel = hotelOf(b.hotel); if (!hotel) throw bad('Hotel not found.', 404); checkDates(b.checkIn, b.checkOut); const room = DB.rooms.find((r) => r._id === b.room); if (!room) throw bad('Room not found.', 404);
    const nights = nightsBetween(b.checkIn, b.checkOut); let addonTotal = 0; (b.addons || []).slice(0, 8).forEach((ad) => { const a = DB.amenities.find((x) => x._id === ad.amenity && x.hotel === hotel._id && x.status === 'Open'); if (a?.price) addonTotal += a.price * Math.max(1, Math.min(+ad.persons || +b.guests || 1, a.capacity || 50)); });
    const subtotal = room.price * nights + addonTotal; const r = computeOffers({ offers: DB.offers, hotel: hotel._id, subtotal, nights, checkIn: b.checkIn, today, code: b.promo }); const tax = hotel.taxRate;
    return { nights, roomTotal: room.price * nights, addonTotal, subtotal, ...r, tax, total: Math.round((subtotal - r.discount) * (1 + tax / 100)), advancePct: ADVANCE_PCT, advance: advanceOf(Math.round((subtotal - r.discount) * (1 + tax / 100))) }; },
  // ---- verified reviews: guest only, own booking, only after check-out, one per stay ----
  async reviews(hotel, limit = 20) { await wait(60); const rows = DB.reviews.filter((r) => !r.hidden && (!hotel || r.hotel === hotel)).slice().sort((a, b) => b.createdAt.localeCompare(a.createdAt)).slice(0, limit);
    return { data: rows.map((r) => ({ _id: r._id, hotel: r.hotel, name: pubName(r.guestName), roomType: r.roomType, nights: r.nights, stayFrom: r.stayFrom, stayTo: r.stayTo, rating: r.rating, scores: r.scores, title: r.title, comment: r.comment, verified: true, reply: r.reply, repliedAt: r.repliedAt, createdAt: r.createdAt })), summary: reviewSummary(hotel) }; },
  async pendingReviews() { await wait(60); const u = optUser(); if (!u || u.role !== 'guest') return []; const since = addDays(today, -90);
    return DB.bookings.filter((b) => b.guest === u._id && b.status === 'Checked-out' && !b.reviewed && b.checkOut >= since).sort((a, b) => b.checkOut.localeCompare(a.checkOut)).map((b) => { const h = hotelOf(b.hotel); return { _id: b._id, code: b.code, hotel: b.hotel, hotelName: h?.name, city: h?.city, roomType: b.roomType, checkIn: b.checkIn, checkOut: b.checkOut, nights: b.nights }; }); },
  async submitReview(id, b = {}) { await wait(250); const u = cur(); if (u.role !== 'guest') throw bad('You do not have permission to do that.', 403);
    const bk = DB.bookings.find((x) => x._id === id && x.guest === u._id); if (!bk) throw bad('Booking not found.', 404);
    if (bk.status !== 'Checked-out') throw bad('You can review a stay only after you have checked out.', 403); if (bk.reviewed) throw bad('You have already reviewed this stay.', 409);
    const rating = Number(b.rating); if (!Number.isInteger(rating) || rating < 1 || rating > 5) throw bad('Choose a star rating from 1 to 5.');
    const title = String(b.title || '').trim(), comment = String(b.comment || '').trim(); if (title.length > 80) throw bad('Title is too long (max 80 characters).');
    if (comment && comment.length < 10) throw bad('Please write at least a short sentence (10 characters) or leave the comment empty.'); if (comment.length > 1000) throw bad('Review is too long (max 1000 characters).');
    const scores = {}; RCATS.forEach((c) => { const v = Number(b.scores?.[c]); if (Number.isInteger(v) && v >= 1 && v <= 5) scores[c] = v; });
    const r = { _id: nid(), hotel: bk.hotel, booking: bk._id, guest: u._id, guestName: bk.guestName || u.name, roomType: bk.roomType, nights: bk.nights, stayFrom: bk.checkIn, stayTo: bk.checkOut, rating, scores, title, comment, verified: true, hidden: false, createdAt: now(), updatedAt: now() };
    DB.reviews.push(r); bk.reviewed = true; refreshHotel(bk.hotel); note(bk.hotel, 'New guest review', `${pubName(r.guestName)} rated their stay ${rating}/5${title ? `: "${title}"` : ''}.`, ['manager']);
    audit('Create', 'Guest review posted', 'reviews', bk.code, `${rating}/5 · ${bk.guestName}`); return { data: clone(r), message: 'Thank you! Your review is now live.' }; },
  async moderateReview(id, b = {}) { await wait(120); const u = cur(); if (!['admin', 'manager'].includes(u.role)) throw bad('You do not have permission to do that.', 403);
    const r = DB.reviews.find((x) => x._id === id && (u.role === 'admin' || x.hotel === u.hotel)); if (!r) throw bad('Review not found.', 404);
    if (b.reply !== undefined) { const t = String(b.reply).trim(); if (t.length > 500) throw bad('Reply is too long (max 500 characters).'); r.reply = t; r.repliedAt = t ? now() : undefined; }
    if (b.hidden !== undefined) { if (u.role !== 'admin') throw bad('Only the admin can hide a review.', 403); r.hidden = !!b.hidden; refreshHotel(r.hotel); }
    audit('Update', b.hidden !== undefined ? (r.hidden ? 'Review hidden' : 'Review restored') : 'Review reply', 'reviews', String(r._id).slice(-6), `${r.rating}/5 · ${r.guestName}`); return { data: clone(r) }; },
  async book(b) { await wait(250); const u = cur(); const hotel = hotelOf(u.role === 'admin' || u.role === 'guest' ? b.hotel : u.hotel); if (!hotel) throw bad('Hotel not found.', 404); if (u.role === 'guest' && b.datesConfirmed !== true) throw bad('Please confirm your check-in and check-out dates before booking.'); checkDates(b.checkIn, b.checkOut);
    let gw = null; if (u.role === 'guest') { if (!['Card', 'Easypaisa', 'JazzCash'].includes(b.method)) throw bad('Choose Card, Easypaisa or JazzCash to pay the advance.'); gw = gateway(b.method, b.card || {}, b.wallet || {}); }
    const free = freeRooms({ hotel: hotel._id, ...b }); const room = b.room ? free.find((r) => r._id === b.room) : free[0]; if (!room) throw bad('No room of that type is available for those dates. Try different dates or another room type.', 409);
    let info = { name: u.name, email: u.email, phone: u.phone }, guest = u; if (u.role !== 'guest') { if (!b.guestName) throw bad('Guest name is required.'); guest = DB.users.find((x) => x._id === b.guest || (b.guestEmail && x.email === b.guestEmail.toLowerCase())); info = { name: b.guestName, email: b.guestEmail || guest?.email, phone: b.guestPhone || guest?.phone }; }
    const nights = nightsBetween(b.checkIn, b.checkOut); const total = Math.round(room.price * nights * (1 + hotel.taxRate / 100));
    const bk = { _id: nid(), code: 'WP-' + Math.random().toString(36).slice(2, 8).toUpperCase(), hotel: hotel._id, room: room._id, roomNumber: room.number, roomType: room.type, guest: guest?._id, guestName: info.name, guestEmail: info.email, guestPhone: info.phone, checkIn: b.checkIn, checkOut: b.checkOut, nights, guests: +b.guests || 1, status: 'Confirmed', paymentStatus: 'Unpaid', paid: 0, payMethod: 'Pay at hotel', taxRate: hotel.taxRate, total, charges: [], source: u.role === 'guest' ? 'Online' : 'Walk-in', keyIssued: false, createdAt: now() };
    const extras = []; (b.addons || []).slice(0, 8).forEach((ad) => { const a = DB.amenities.find((x) => x._id === ad.amenity && x.hotel === hotel._id && x.status === 'Open'); if (!a || !a.price) return; const persons = Math.max(1, Math.min(+ad.persons || bk.guests, a.capacity || 50)); let time = a.openTime > '10:00' ? a.openTime : '10:00'; if (time > a.closeTime) time = a.openTime;
      const ab = { _id: nid(), hotel: hotel._id, amenity: a._id, amenityName: a.name, amenityType: a.type, guest: bk.guest, guestName: bk.guestName, roomNumber: bk.roomNumber, date: bk.checkIn, time, persons, amount: a.price * persons, status: 'Confirmed', pass: 'PASS-' + Math.floor(1000 + Math.random() * 9000), billed: true, createdAt: now() }; DB['amenity-bookings'].push(ab); bk.charges.push({ label: `${a.name} (${persons})`, amount: a.price * persons, kind: 'Amenity', ref: ab._id }); extras.push(ab); });
    { const sub = room.price * nights + bk.charges.reduce((x, c) => x + c.amount, 0); const r = computeOffers({ offers: DB.offers, hotel: hotel._id, subtotal: sub, nights, checkIn: b.checkIn, today, code: b.promo });
      if (b.promo && r.error) { extras.forEach((x) => { DB['amenity-bookings'] = DB['amenity-bookings'].filter((y) => y._id !== x._id); }); throw bad(r.error); }
      if (r.discount > 0) { bk.discount = r.discount; bk.offers = r.applied.map((a) => ({ title: a.title, code: a.code, amount: a.amount })); bk.offerCode = b.promo ? String(b.promo).toUpperCase() : undefined; } }
    DB.bookings.push(bk); let payment = null; if (gw) { const bill = billOf(bk); const adv = Math.min(bill, advanceOf(bill)); payment = { _id: nid(), hotel: bk.hotel, booking: bk._id, bookingCode: bk.code, guest: bk.guest, guestName: bk.guestName, amount: adv, method: b.method, status: 'Paid', ref: 'TXN-' + Date.now().toString(36).toUpperCase(), last4: gw.last4, brand: gw.brand, recordedBy: 'online', createdAt: now() }; DB.payments.unshift(payment); bk.paid = adv; bk.paymentStatus = adv >= bill ? 'Paid' : 'Partial'; bk.payMethod = b.method; audit('Payment', 'Advance received', 'payments', bk.code, `Rs ${adv} (${ADVANCE_PCT}% of Rs ${bill}) via ${b.method}`); }
    audit('Booking', 'New booking', 'bookings', bk.code, `${bk.roomType} ${bk.roomNumber} · ${bk.checkIn} to ${bk.checkOut} · ${bk.guestName}${bk.discount ? ` · discount Rs ${bk.discount}` : ''}${extras.length ? ` · ${extras.length} amenities` : ''}`); mail(bk.guestEmail, `Booking confirmed: ${bk.code} · ${hotel.name}`, [`Dear ${bk.guestName}, thank you for choosing ${hotel.name}.`, `Booked on: ${new Date(bk.createdAt).toLocaleString('en-GB', { dateStyle: 'medium', timeStyle: 'short' })}`, `Room: ${bk.roomType} · ${bk.roomNumber}`, `Check-in ${bk.checkIn} · Check-out ${bk.checkOut} (${nights} nights)`, ...extras.map((a) => `${a.amenityName}: ${a.date} ${a.time} · pass ${a.pass} · Rs ${a.amount.toLocaleString()}`), `Total bill (incl. ${hotel.taxRate}% tax): Rs ${billOf(bk).toLocaleString()}`]);
    note(hotel._id, 'New booking', `${bk.guestName} booked ${bk.roomType} ${bk.roomNumber} (${bk.checkIn} to ${bk.checkOut})${extras.length ? ' + ' + extras.length + ' amenities' : ''}.`); return { data: clone(bk), payment: payment && clone(payment), advancePct: ADVANCE_PCT, emailed: !!bk.guestEmail }; },
  async bookingAction(id, action, body = {}) { await wait(150); const bk = myBooking(id); const hotel = hotelOf(bk.hotel);
    if (action === 'cancel') { if (!['Pending', 'Confirmed'].includes(bk.status)) throw bad(`A ${bk.status.toLowerCase()} booking cannot be cancelled.`); bk.status = 'Cancelled'; mail(bk.guestEmail, `Booking cancelled: ${bk.code}`, [`Booking ${bk.code} at ${hotel.name} has been cancelled.`]); }
    if (action === 'check-in') { if (bk.status !== 'Confirmed') throw bad('Only confirmed bookings can be checked in.'); bk.status = 'Checked-in'; bk.keyIssued = true; Object.assign(DB.rooms.find((r) => r._id === bk.room), { status: 'Occupied', hk: 'occupied' }); }
    if (action === 'check-out') { if (bk.status !== 'Checked-in') throw bad('Only checked-in guests can be checked out.'); bk.status = 'Checked-out'; Object.assign(DB.rooms.find((r) => r._id === bk.room), { status: 'Available', hk: 'dirty' });
      const hk = pickHk(bk.hotel); DB.tasks.unshift({ _id: nid(), hotel: bk.hotel, room: bk.roomNumber, task: 'Clean checkout room', area: 'Room', priority: 'high', status: 'pending', assignedTo: hk?.name || '', assignee: hk?._id, time: '12:30', date: today, createdAt: now() }); if (hk) note(bk.hotel, 'New cleaning task', `Room ${bk.roomNumber} needs cleaning after check-out.`, [], hk._id);
      const inv = buildInvoice(bk, hotel); DB.invoices.unshift(inv); mail(inv.guestEmail, `Invoice ${inv.number} · ${hotel.name}`, [...inv.items.map((i) => `${i.label}: Rs ${i.amount}`), `Tax: Rs ${inv.tax}`, `Total: Rs ${inv.total}`]); if (bk.guest) note(bk.hotel, 'How was your stay?', `Thank you for staying at ${hotel.name}. Please rate your stay from My bookings.`, [], bk.guest); mail(bk.guestEmail, `How was your stay at ${hotel.name}?`, ['Thank you for staying with us. Your honest review helps future guests.', 'Only guests who have stayed can write a review. Open My bookings and tap "Rate your stay".']); window.dispatchEvent(new Event('wp-review-check')); return { data: clone(bk), invoice: clone(inv), reviewRequested: !!bk.guest }; }
    if (action === 'invoice') { const inv = buildInvoice(bk, hotel); DB.invoices.unshift(inv); return { data: clone(inv) }; }
    if (action === 'charges') { if (!body.label || !(+body.amount > 0)) throw bad('Enter a charge description and a positive amount.'); if (['Checked-out', 'Cancelled'].includes(bk.status)) throw bad('This booking is closed.'); bk.charges.push({ label: body.label, amount: +body.amount, kind: body.kind || 'Extra' }); }
    { const L = { cancel: ['Booking', 'Booking cancelled'], 'check-in': ['Stay', 'Guest checked in'], 'check-out': ['Stay', 'Guest checked out'], charges: ['Payment', 'Charge added to bill'] }[action]; if (L) audit(L[0], L[1], 'bookings', bk.code, `${bk.guestName} · room ${bk.roomNumber}${action === 'charges' ? ` · ${body.label}: Rs ${body.amount}` : ''}`); }
    return { data: clone(bk) }; },
  async emailInvoice(id) { await wait(); const inv = DB.invoices.find((i) => i._id === id); if (!inv?.guestEmail) throw bad('This guest has no email address on file.'); mail(inv.guestEmail, `Invoice ${inv.number}`, inv.items.map((i) => `${i.label}: Rs ${i.amount}`).concat([`Total: Rs ${inv.total}`])); return `Invoice emailed to ${inv.guestEmail}. (Demo: see the inbox button.)`; },
  async pay({ booking: id, method, amount, card = {}, wallet = {} }) { await wait(900); const u = cur(); if (u.role === 'housekeeping') throw bad('You do not have permission to do that.');
    const wi = DB.invoices.find((x) => x._id === id && x.kind === 'Amenities' && (u.role === 'guest' ? x.guest === u._id : u.role === 'admin' || x.hotel === u.hotel));
    if (wi) { const due = wi.total - (wi.paid || 0); if (due <= 0) throw bad('This bill is already fully paid.'); const amt = amount ? Math.min(Math.round(+amount), due) : due; const { last4, brand } = gateway(method, card, wallet);
      const p = { _id: nid(), hotel: wi.hotel, invoice: wi._id, bookingCode: wi.number, guest: wi.guest, guestName: wi.guestName, amount: amt, method, status: 'Paid', ref: 'TXN-' + Date.now().toString(36).toUpperCase(), last4, brand, recordedBy: u.role === 'guest' ? 'online' : u.name, createdAt: now() }; DB.payments.unshift(p);
      wi.paid = (wi.paid || 0) + amt; wi.status = wi.paid >= wi.total ? 'Paid' : 'Partial'; audit('Payment', 'Payment received', 'payments', wi.number, `Rs ${amt} via ${method} (amenities bill)`); return { data: clone(p), booking: { _id: wi._id, paid: wi.paid, paymentStatus: wi.status } }; }
    const bk = DB.bookings.find((x) => x._id === id && (u.role === 'guest' ? x.guest === u._id : u.role === 'admin' || x.hotel === u.hotel)); if (!bk) throw bad('Booking not found.', 404); if (bk.status === 'Cancelled') throw bad('This booking is cancelled.');
    const bill = billOf(bk); const due = bill - (bk.paid || 0); if (due <= 0) throw bad('This booking is already fully paid.'); const amt = amount ? Math.min(Math.round(+amount), due) : due; let last4, brand;
    ({ last4, brand } = gateway(method, card, wallet));
    const p = { _id: nid(), hotel: bk.hotel, booking: bk._id, bookingCode: bk.code, guest: bk.guest, guestName: bk.guestName, amount: amt, method, status: 'Paid', ref: 'TXN-' + Date.now().toString(36).toUpperCase(), last4, brand, recordedBy: u.role === 'guest' ? 'online' : u.name, createdAt: now() }; DB.payments.unshift(p);
    audit('Payment', 'Payment received', 'payments', bk.code, `Rs ${amt} via ${method}${last4 ? ' ····' + last4 : ''} · ref ${p.ref}`); bk.paid = (bk.paid || 0) + amt; bk.paymentStatus = bk.paid >= bill ? 'Paid' : 'Partial'; bk.payMethod = method; DB.invoices.filter((i) => i.booking === bk._id).forEach((i) => { i.status = bk.paymentStatus; });
    mail(bk.guestEmail, `Payment received ${p.ref}`, [`Method: ${method}${last4 ? ' ····' + last4 : ''}`, `Amount paid: Rs ${amt.toLocaleString()}`, `Balance due: Rs ${Math.max(0, bill - bk.paid).toLocaleString()}`]); return { data: clone(p), booking: clone(bk) }; },
  async analytics(hotel) { await wait(80); const u = cur(); const src = u.role === 'housekeeping' ? { ...DB, tasks: DB.tasks.filter((t) => t.assignee === u._id) } : DB; const d = computeAnalytics(src, u.role === 'admin' ? hotel || null : u.hotel, today); if (u.role === 'housekeeping') { const t = d.totals; return { totals: Object.fromEntries(['rooms', 'occupied', 'available', 'dirty', 'outOfService', 'pendingTasks', 'activeTasks', 'doneTasks', 'openIssues', 'lowStock'].map((k) => [k, t[k]])) }; } return clone(d); },
  async health() { return { ok: true, database: 'demo (in-browser)', email: 'simulated' }; },
  async backup() { const out = {}; Object.entries(DB).forEach(([k, v]) => (out[k] = v.map((r) => { const { password, ...x } = r; return x; }))); return new Blob([JSON.stringify(out, null, 2)], { type: 'application/json' }); },
};
