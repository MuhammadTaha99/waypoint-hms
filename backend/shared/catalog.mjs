// Waypoint catalog: 5 Pakistani cities, 28 hotels + all sample data.
// Used by backend/seed.js (MongoDB) AND by the frontend demo mode, so both always match.
// Want different hotels or photos? Edit CITY_DATA / IMG below and run `npm run seed` again.
const UN = (id, w = 1200) => `https://images.unsplash.com/${id}?auto=format&fit=crop&w=${w}&q=75`;
// 'local:name' = photo bundled in frontend/src/assets/images/name.jpg ; anything else is a normal URL / Unsplash id
const U = (id, w = 1200) => (id.startsWith('local:') ? id : UN(id, w));

export const AMENITY_IMG = { Pool: 'local:hx-2', Gym: 'photo-1534438327276-14e5300c3a48', 'Game Zone': 'local:game-1', Restaurant: 'local:hl-1', Cafe: 'photo-1495474472287-4d71bcdd2085', Kids: 'photo-1503454537195-1dcabb73ffb9' };
export const IMG = {
  exterior: Array.from({ length: 13 }, (_, i) => `local:hx-${i + 1}`),
  lobby: ['local:hl-1'],
  roomPool: Array.from({ length: 18 }, (_, i) => `local:hr-${i + 1}`),
  pools: ['local:hx-2', 'local:hx-3', 'local:hx-6', 'local:hx-11', 'local:hx-12', 'local:hx-13'],
  cafe: ['photo-1495474472287-4d71bcdd2085', 'photo-1509042239860-f550ce710b93', 'photo-1578985545062-69928b1d9587', 'photo-1517433670267-08bbd4be890f', 'photo-1551024601-bec78aea704b', 'photo-1485808191679-5f86510681a2'],
  food: ['photo-1414235077428-338989a2e8c0', 'photo-1504674900247-0877df9cc836', 'photo-1555939594-58d7cb561ad1', 'photo-1567620905732-2d1ec7ab7445', 'photo-1546069901-ba9599a7e63c', 'photo-1540189549336-e6e99c3679fe', 'photo-1512621776951-a57141f2eefd', 'photo-1565299624946-b28f40a0ae38'],
};

// Every hotel gets its OWN photo set: 28 hotels = 28 different hero photos (13 exteriors, the lobby, then 14 suites), no repeats.
const ROOM_ORDER = ['Standard', 'Deluxe', 'Executive', 'Suite', 'Presidential Suite'];
const HEROES = [...IMG.exterior, ...IMG.lobby, ...IMG.roomPool.slice(1, 15)];
const uniq = (list, avoid, n) => { const out = []; for (const x of list) { if (x !== avoid && !out.includes(x)) out.push(x); if (out.length === n) break; } return out; };
export const hotelPhotos = (hi) => { const hero = HEROES[hi % HEROES.length]; const R = IMG.roomPool, E = IMG.exterior; const k = hi * 3;
  const gal = uniq([R[(k + 9) % R.length], E[(hi + 4) % E.length], R[(k + 10) % R.length], E[(hi + 8) % E.length], R[(k + 11) % R.length], R[(k + 12) % R.length]], hero, 5);
  return { image: hero, gallery: gal }; };
export const roomPhoto = (hi, type) => { const hero = HEROES[hi % HEROES.length]; const R = IMG.roomPool; const ring = uniq(Array.from({ length: R.length }, (_, i) => R[(hi * 5 + i) % R.length]), hero, 5);
  return ring[Math.max(0, ROOM_ORDER.indexOf(type))]; };
export const poolPhoto = (hi) => IMG.pools[hi % IMG.pools.length];

// [name, area, stars, tagline]
export const CITY_DATA = [
  { city: 'Karachi', blurb: 'City of Lights on the Arabian Sea', mult: 1.05, hotels: [
    ['The Arabian Pearl', 'Clifton', 5, 'Sea-facing luxury at the edge of the city'],
    ['Seaview Regency', 'DHA Phase 8', 5, 'Beachfront elegance with panoramic ocean views'],
    ['Marina Crest Hotel', 'Gulshan-e-Iqbal', 4, 'Modern comfort in the heart of Karachi'],
    ['Coral Bay Suites', 'Clifton Block 4', 4, 'Spacious suites minutes from the beach'],
    ['Saddar Heritage House', 'Saddar', 4, 'Colonial charm meets contemporary service'],
    ['Palm Court Boutique', 'PECHS', 4, 'An intimate boutique stay with garden courtyards'],
  ] },
  { city: 'Lahore', blurb: 'The cultural heart of Pakistan', mult: 1, hotels: [
    ['Mughal Crown Palace', 'Gulberg III', 5, 'Royal Mughal-inspired grandeur'],
    ['Gulberg Grand Imperial', 'Gulberg', 5, 'Skyline luxury with a signature spa'],
    ['Walled City Haveli', 'Old City', 4, 'A restored haveli with courtyard dining'],
    ["Emperor's Court Lahore", 'Model Town', 5, 'Palatial rooms and legendary hospitality'],
    ['Liberty Park Residency', 'Liberty Market', 4, "Stylish stays beside the city's best shopping"],
    ['Ravi Garden Resort', 'DHA Phase 6', 5, 'A green resort escape inside the city'],
  ] },
  { city: 'Islamabad', blurb: 'Capital elegance beneath the Margalla Hills', mult: 1.1, hotels: [
    ['Margalla Vista Hotel', 'F-6', 5, 'Mountain views and refined service'],
    ['Blue Area Towers Hotel', 'Blue Area', 5, "Business luxury in the capital's core"],
    ['Faisal Heights Residency', 'F-7', 4, 'Contemporary comfort near the markets'],
    ['Pine Crest Hotel', 'F-10', 4, 'Quiet pine-lined retreat in the city'],
    ['Constitution Avenue Grand', 'Constitution Avenue', 5, 'Landmark luxury with sweeping city views'],
    ['Lakeview Retreat', 'Rawal Lake', 4, 'Lakeside calm just outside the city'],
  ] },
  { city: 'Murree', blurb: 'Misty pine forests and cool mountain air', mult: 0.92, hotels: [
    ['Mall Road Grand', 'Mall Road', 5, 'A grand address at the heart of the hill station'],
    ['Pine Ridge Resort', 'Bhurban', 5, 'Forest resort with a signature spa and trails'],
    ['Cloudmont Lodge', 'Patriata', 4, 'Cable-car views above the clouds'],
    ['Kashmir Point Hotel', 'Kashmir Point', 4, 'Sunrise valley views from every window'],
    ['Highland Mist Residency', 'Jhika Gali', 4, 'Cosy mountain suites and fireplaces'],
  ] },
  { city: 'Multan', blurb: 'The City of Saints, rich in Sufi heritage', mult: 0.85, hotels: [
    ['Sufi Palace Hotel', 'Gulgasht Colony', 5, 'Blue-tile artistry and warm Multani hospitality'],
    ['Blue Tile Grand', 'Multan Cantt', 5, 'A grand stay inspired by Multani blue pottery'],
    ['Mango Grove Resort', 'Bosan Road', 4, 'Orchard-side resort with a lush pool garden'],
    ['Fort View Residency', 'Qasim Bagh', 4, 'Steps from the historic fort district'],
    ['Cantt Crown Hotel', 'Multan Cantt', 4, 'Reliable luxury for business and leisure'],
  ] },
];

// [type, floor, base price PKR, capacity, rooms per hotel]
export const ROOM_TYPES = [
  ['Standard', 1, 28000, 2, 2], ['Deluxe', 2, 38000, 4, 2], ['Executive', 3, 52000, 5, 2], ['Suite', 4, 85000, 6, 2], ['Presidential Suite', 5, 180000, 10, 1],
];
// [name, type, price PKR, capacity per slot, opens, closes, rules, description]
export const AMENITY_TYPES = [
  ['Swimming Pool', 'Pool', 2500, 40, '07:00', '22:00', 'Shower before entering. Children under 12 need an adult.', 'A heated rooftop infinity pool with loungers, cabanas, towel service and a poolside bar.'],
  ['Gym / Fitness Center', 'Gym', 1500, 20, '05:00', '23:00', 'Sports shoes required. Towels provided.', 'Technogym cardio and strength equipment, free weights, studio classes and personal trainers on request.'],
  ['Game Zone', 'Game Zone', 2000, 16, '12:00', '23:30', 'Snooker, table tennis, console gaming and arcade.', 'Snooker and pool tables, table tennis, PlayStation lounge and arcade machines for all ages.'],
  ['Restaurant', 'Restaurant', 0, 60, '07:00', '23:59', 'Dine in, order to your room, or book a table.', 'Signature desi and continental dining, live grill and 24-hour room service.'],
  ['Cafe', 'Cafe', 0, 40, '08:00', '23:59', 'Walk in, order to your room, or reserve a corner table.', 'An all-day cafe with specialty coffee, Kashmiri chai, fresh bakes, light bites and desserts.'],
  ['Kids Play Area', 'Kids', 1000, 15, '09:00', '20:00', 'Supervised play for children aged 3 to 12.', 'A bright indoor play world with soft play, art corner and trained supervisors.'],
];
// [name, category, price PKR, venue]  venue = which outlet serves it: Restaurant or Cafe
export const MENU = [
  ['Chicken Karahi', 'Mains', 2400, 'Restaurant'], ['Mutton Biryani', 'Mains', 2100, 'Restaurant'], ['Beef Nihari', 'Mains', 2300, 'Restaurant'], ['Grilled Fish', 'Mains', 2900, 'Restaurant'],
  ['Seekh Kebab Platter', 'Starters', 1800, 'Restaurant'], ['Caesar Salad', 'Starters', 1300, 'Restaurant'], ['Wood-fired Pizza', 'Mains', 2200, 'Restaurant'],
  ['Gulab Jamun', 'Desserts', 750, 'Restaurant'], ['Kheer', 'Desserts', 650, 'Restaurant'],
  ['Club Sandwich', 'Snacks', 1450, 'Cafe'], ['Chicken Croissant', 'Snacks', 1250, 'Cafe'], ['Cappuccino', 'Beverages', 650, 'Cafe'], ['Iced Latte', 'Beverages', 700, 'Cafe'],
  ['Doodh Patti Chai', 'Beverages', 350, 'Cafe'], ['Kashmiri Chai', 'Beverages', 450, 'Cafe'], ['Fresh Mint Lemonade', 'Beverages', 500, 'Cafe'],
  ['Chocolate Brownie', 'Desserts', 800, 'Cafe'], ['Blueberry Cheesecake', 'Desserts', 950, 'Cafe'],
];
// Used by the server on start-up to tag old menu rows that do not have a venue yet.
export const CAFE_ITEMS = MENU.filter((m) => m[3] === 'Cafe').map((m) => m[0]);
const NAMES = ['Ahsan Raza', 'Sana Malik', 'Bilal Chaudhry', 'Hira Siddiqui', 'Usman Farooq', 'Ayesha Khan', 'Danish Qureshi', 'Mariam Sheikh'];
const AREAS = { Pool: 'Pool deck', Gym: 'Gym floor', 'Game Zone': 'Game zone', Restaurant: 'Restaurant', Cafe: 'Cafe' };

export const PASSWORD = 'Waypoint@123';
export const slug = (s) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');
export const addDays = (iso, n) => { const d = new Date(iso + 'T00:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
export const nightsBetween = (a, b) => Math.max(0, Math.round((new Date(b) - new Date(a)) / 864e5));

function rng(seed) { let a = seed; return () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

// opts.sample = false -> ONLY the real catalogue (hotels, rooms, amenities, menu, packages, offers, supplies, staff + admin accounts).
// No made-up guests, bookings, payments, orders, tasks, approvals, logs or notifications. The in-browser demo build keeps sample = true.
export function buildSeed(today = new Date().toISOString().slice(0, 10), opts = {}) {
  const sample = opts.sample !== false;
  const r = rng(2026); const pick = (a) => a[Math.floor(r() * a.length)]; const int = (a, b) => a + Math.floor(r() * (b - a + 1));
  let n = 0; const id = () => (++n).toString(16).padStart(24, '0');
  const D = { hotels: [], users: [], rooms: [], bookings: [], invoices: [], amenities: [], packages: [], offers: [], menu: [], orders: [], tables: [], 'amenity-bookings': [], payments: [], tasks: [], maintenance: [], supplies: [], services: [], feedback: [], notifications: [], approvals: [], logs: [] };
  const add = (k, o) => { const d = { _id: id(), ...o, createdAt: o.createdAt || new Date().toISOString(), updatedAt: new Date().toISOString() }; D[k].push(d); return d; };

  add('users', { name: 'Waypoint Admin', email: 'admin@gmail.com', password: PASSWORD, role: 'admin', phone: '+92 300 0000001', status: 'Active' });
  const demoGuest = add('users', { name: 'Ahsan Raza', email: 'guest@gmail.com', password: PASSWORD, role: 'guest', phone: '+92 321 5550101', status: 'Active' });
  const others = NAMES.slice(1).map((nm, i) => add('users', { name: nm, email: `${slug(nm)}@example.pk`, password: PASSWORD, role: 'guest', phone: `+92 30${i} 555${1000 + i}`, status: 'Active' }));
  const guestPool = [demoGuest, ...others];

  let hi = 0;
  CITY_DATA.forEach((c) => c.hotels.forEach(([name, area, stars, tagline]) => {
    const first = hi === 0; const hs = slug(name); 
    const hotel = add('hotels', {
      name, city: c.city, area, stars, tagline, address: `${area}, ${c.city}, Pakistan`, phone: `+92 21 3${String(100000 + hi * 137).slice(0, 6)}`, email: `stay@${hs}.pk`,
      rating: 0, reviews: 0, taxRate: 16, policy: 'Check-in 14:00, check-out 12:00. Free cancellation up to 48 hours before arrival.',
      description: `${name} in ${area}, ${c.city} offers ${stars === 5 ? 'five-star' : 'refined four-star'} comfort with elegant rooms, signature dining, a rooftop pool and attentive 24-hour service. ${tagline}.`,
      ...hotelPhotos(hi),
      amenities: AMENITY_TYPES.map((a) => a[0]), fromPrice: 0, featured: hi % 4 === 0,
    });
    const hid = hotel._id; const mult = c.mult * (stars === 5 ? 1 : 0.55);
    const rooms = [];
    ROOM_TYPES.forEach(([type, floor, price, cap, count]) => { for (let k = 1; k <= count; k++) {
      rooms.push(add('rooms', { hotel: hid, number: `${floor}0${k}`, type, floor, price: Math.round(price * mult / 500) * 500, capacity: cap, status: 'Available', hk: 'clean', image: roomPhoto(hi, type), description: `${type} room with plush bedding, a work desk, rain shower and ${type.includes('Suite') ? 'a separate lounge' : 'city views'}.` }));
    } });
    AMENITY_TYPES.forEach(([nm, type, price, cap, open, close, rules, desc]) => add('amenities', { hotel: hid, name: nm, type, price, capacity: cap, openTime: open, closeTime: close, rules, description: desc, image: type === 'Pool' ? poolPhoto(hi) : U(AMENITY_IMG[type], 900), status: 'Open' }));
    MENU.forEach(([nm, cat, price, venue], i) => add('menu', { hotel: hid, name: nm, category: cat, venue, price: Math.round(price * (stars === 5 ? 1.1 : 0.9) / 10) * 10, available: true, stock: int(8, 60), wastage: int(0, 4), image: U(venue === 'Cafe' ? IMG.cafe[i % IMG.cafe.length] : IMG.food[i % IMG.food.length], 600), description: `${nm}, freshly prepared by our chefs.` }));
    add('packages', { hotel: hid, name: 'Signature Escape', roomType: 'Suite', includes: 'Suite, chef\'s tasting dinner, spa session, late check-out', price: Math.round(rooms[6].price * 1.15), validTill: addDays(today, 120), active: true });
    add('packages', { hotel: hid, name: 'Family Fun', roomType: 'Deluxe', includes: 'Deluxe room, kids play area, pool access, breakfast', price: Math.round(rooms[2].price * 1.2), validTill: addDays(today, 90), active: true });
    ['Towels', 'Bath soap', 'Shampoo', 'Toilet paper', 'Pool towels', 'Gym towels', 'Laundry detergent'].forEach((it, i) => add('supplies', { hotel: hid, item: it, stock: [40, 120, 90, 24, 12, 9, 30][i] + (i >= 4 && i < 6 ? 0 : int(0, 20)), min: [30, 60, 50, 30, 20, 15, 10][i], unit: i === 6 ? 'litres' : 'pcs' }));
    const staff = (role, label, mail, extra = {}) => add('users', { name: `${label} · ${name.split(' ').slice(0, 2).join(' ')}`, email: first ? `${mail}@gmail.com` : `${mail}.${hs}@gmail.com`, password: PASSWORD, role, hotel: hid, phone: '+92 300 1112233', shift: 'Morning', department: label, status: 'Active', ...extra });
    const mgr = staff('manager', 'Manager', 'manager'); const rec = staff('receptionist', 'Receptionist', 'reception'); const hk = staff('housekeeping', 'Housekeeper', 'housekeeping'); const hks = [hk];
    if (first) [['Kamran Ali', 'housekeeping', 'Evening', 'Housekeeping'], ['Saira Bano', 'housekeeping', 'Morning', 'Housekeeping'], ['Chef Rashid', 'receptionist', 'Morning', 'Kitchen'], ['Waiter Imran', 'receptionist', 'Evening', 'Kitchen'], ['Lifeguard Hasan', 'receptionist', 'Morning', 'Amenities - Lifeguard'], ['Trainer Faizan', 'receptionist', 'Evening', 'Amenities - Gym trainer']].forEach(([nm, role, shift, dept], i) => add('users', { name: nm, email: `staff${i + 1}@gmail.com`, password: PASSWORD, role, hotel: hid, phone: '+92 300 2223344', shift, department: dept, status: 'Active' }));
    if (first) D.users.filter((u) => u.hotel === hid && u.role === 'housekeeping' && u !== hk).forEach((u) => hks.push(u));
    let stay0 = null; // bookings and invoices
    for (let b = 0; b < (first ? 16 : 5); b++) {
      const room = pick(rooms); const guest = first && b < 3 ? demoGuest : pick(guestPool);
      const start = first && b === 0 ? addDays(today, -1) : first && b === 1 ? addDays(today, 6) : first && b === 2 ? addDays(today, -12) : addDays(today, int(-18, 12));
      const nights = first && b === 0 ? 3 : int(1, 4); const end = addDays(start, nights);
      let status = end <= today ? 'Checked-out' : start <= today ? 'Checked-in' : 'Confirmed'; if ((!first || b > 2) && r() < 0.08) status = 'Cancelled';
      const base = room.price * nights; const total = Math.round(base * 1.16);
      const ps = status === 'Checked-out' ? 'Paid' : r() < 0.4 ? 'Partial' : 'Unpaid'; const paid = status === 'Cancelled' ? 0 : ps === 'Paid' ? total : ps === 'Partial' ? Math.round(total / 2) : 0;
      const bk = add('bookings', { code: `WP-${(100000 + n * 7).toString(36).toUpperCase()}`, hotel: hid, room: room._id, roomNumber: room.number, roomType: room.type, guest: guest._id, guestName: guest.name, guestEmail: guest.email, guestPhone: guest.phone, checkIn: start, checkOut: end, nights, guests: int(1, 3), status, paymentStatus: status === 'Cancelled' ? 'Unpaid' : ps, paid, taxRate: 16, payMethod: paid ? pick(['Card', 'Easypaisa', 'JazzCash']) : 'Pay at hotel', total, charges: [], source: r() < 0.3 ? 'Walk-in' : 'Online', keyIssued: status === 'Checked-in' });
      if (paid) add('payments', { hotel: hid, booking: bk._id, bookingCode: bk.code, guest: guest._id, guestName: guest.name, amount: paid, method: bk.payMethod, status: 'Paid', ref: 'TXN-' + (500000 + n * 11).toString(36).toUpperCase(), createdAt: new Date(Date.parse(start) - 864e5).toISOString() });
      if (first && b === 0) stay0 = bk;
      if (status === 'Checked-in') { room.status = 'Occupied'; room.hk = 'occupied'; }
      if (status === 'Checked-out') add('invoices', { number: `INV-${(200000 + n * 3).toString(36).toUpperCase()}`, hotel: hid, booking: bk._id, guest: guest._id, guestName: guest.name, guestEmail: guest.email, roomNumber: room.number, items: [{ label: `${room.type} x ${nights} night${nights > 1 ? 's' : ''}`, qty: nights, amount: base }], subtotal: base, tax: total - base, total, status: 'Paid', issuedAt: end });
    }
    const ams = D.amenities.filter((a) => a.hotel === hid); const dishes = D.menu.filter((m) => m.hotel === hid);
    for (let k = 0; k < (first ? 10 : 3); k++) { const a = pick(ams.slice(0, 6)); const g = first && k < 3 ? demoGuest : pick(guestPool); const p = int(1, 4);
      add('amenity-bookings', { hotel: hid, amenity: a._id, amenityName: a.name, amenityType: a.type, guest: g._id, guestName: g.name, roomNumber: pick(rooms).number, date: first && k < 3 ? addDays(today, -(k % 2)) : addDays(today, int(-6, 4)), time: pick(['08:00', '10:00', '12:00', '16:00', '18:00', '20:00']), persons: p, amount: a.price * p, status: pick(['Confirmed', 'Confirmed', 'Used']), pass: `PASS-${int(1000, 9999)}` });
      if (first && k < 3 && stay0 && a.price) { const ab = D['amenity-bookings'][D['amenity-bookings'].length - 1]; ab.billed = true; ab.roomNumber = stay0.roomNumber; stay0.charges.push({ label: `${a.name} (${p})`, amount: a.price * p, kind: 'Amenity', ref: ab._id }); } }
    for (let k = 0; k < (first ? 14 : 4); k++) { const g = first && k < 3 ? demoGuest : pick(guestPool); const items = [pick(dishes), pick(dishes)].map((m) => ({ name: m.name, qty: int(1, 3), price: m.price }));
      add('orders', { hotel: hid, guest: g._id, guestName: g.name, roomNumber: pick(rooms).number, items, total: items.reduce((s, i) => s + i.qty * i.price, 0), status: k === 0 ? 'Preparing' : k === 1 ? 'Placed' : 'Delivered', addToBill: true, billed: first && k < 3, createdAt: new Date(Date.parse(today) - int(0, 6) * 864e5 - int(0, 10) * 36e5).toISOString() });
      if (first && k < 3 && stay0) { const o = D.orders[D.orders.length - 1]; o.roomNumber = stay0.roomNumber; stay0.charges.push({ label: `Room service #${String(o._id).slice(-5)}`, amount: o.total, kind: 'Food' }); } }
    for (let k = 0; k < (first ? 5 : 2); k++) { const g = first && k < 2 ? demoGuest : pick(guestPool); add('tables', { hotel: hid, guest: g._id, guestName: g.name, date: addDays(today, int(0, 5)), time: pick(['19:30', '20:00', '20:30', '21:00']), guests: int(2, 6), status: 'Confirmed' }); }
    [['Clean checkout room', 'Room', 'high'], ['Stock minibar', 'Room', 'low'], ['Deep clean carpets', 'Room', 'medium'], ['Pool deck cleaning', 'Pool', 'medium'], ['Gym equipment sanitising', 'Gym', 'medium'], ['Game zone dusting', 'Game Zone', 'low'], ['Restaurant tables reset', 'Restaurant', 'medium'], ['Collect room service trays', 'Restaurant', 'high']]
      .forEach(([t, area, pr], i) => add('tasks', { hotel: hid, room: area === 'Room' ? pick(rooms).number : AREAS[area], task: t, area, priority: pr, status: i < 2 ? 'pending' : i < 4 ? 'in-progress' : i < 6 ? 'pending' : 'completed', assignedTo: hks[i % hks.length].name, assignee: hks[i % hks.length]._id, time: pick(['09:00', '11:30', '14:00', '16:30']), date: today }));
    [['Air conditioner not cooling', 'high', 'open', 'Room'], ['Pool pump noise', 'medium', 'in-progress', 'Amenity equipment'], ['Treadmill #2 belt slipping', 'medium', 'open', 'Amenity equipment'], ['Leaking bathroom tap', 'low', 'resolved', 'Room']]
      .forEach(([iss, pr, st, cat]) => add('maintenance', { hotel: hid, room: cat === 'Room' ? pick(rooms).number : 'Amenity', issue: iss, priority: pr, status: st, category: cat, reportedBy: rec.name }));
    [['Room service', 'Extra pillows and blankets'], ['Wake-up call', 'Wake-up call at 6:30 AM'], ['Transport', 'Airport drop at 4 AM']].forEach(([type, details], i) => { const g = first && i < 2 ? demoGuest : pick(guestPool); add('services', { hotel: hid, guest: g._id, guestName: g.name, roomNumber: pick(rooms).number, type, details, status: i === 2 ? 'Completed' : 'Pending' }); });
    // No sample feedback or reviews are seeded: ratings come only from real guests after check-out.
    add('notifications', { hotel: hid, roles: ['manager', 'receptionist'], title: 'New booking received', message: 'A new online booking was confirmed.', read: false });
    add('notifications', { hotel: hid, roles: ['manager', 'housekeeping'], title: 'Low stock alert', message: 'Pool towels are below the minimum level.', read: false });
    hks.forEach((u) => add('notifications', { hotel: hid, user: u._id, title: 'New cleaning tasks assigned', message: 'Check your task list for today.', read: false }));
    add('approvals', { hotel: hid, type: 'Discount', bookingCode: 'WP-DEMO1', amount: 5000, reason: 'Loyal guest, 10% discount requested', requestedBy: rec.name, status: 'Pending' });
    add('approvals', { hotel: hid, type: 'Refund', bookingCode: 'WP-DEMO2', amount: 12000, reason: 'Room AC failure, partial refund', requestedBy: rec.name, status: 'Pending' });
    { const at = (d, hh, mm) => `${addDays(today, -d)}T${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}:00.000Z`; const lg = (o) => add('logs', { hotel: hid, ...o });
      lg({ userName: mgr.name, role: 'manager', kind: 'Login', action: 'Signed in', resource: 'auth', target: mgr.email, ip: '39.40.12.8', createdAt: at(0, 3, 12) });
      lg({ userName: rec.name, role: 'receptionist', kind: 'Login', action: 'Signed in', resource: 'auth', target: rec.email, ip: '39.40.14.21', createdAt: at(0, 4, 2) });
      lg({ userName: mgr.name, role: 'manager', kind: 'Update', action: 'Updated rooms', resource: 'rooms', target: `Room ${rooms[2].number}`, details: `price: ${rooms[2].price - 1500} → ${rooms[2].price}`, ip: '39.40.12.8', createdAt: at(1, 9, 41) });
      lg({ userName: rec.name, role: 'receptionist', kind: 'Booking', action: 'New booking', resource: 'bookings', target: 'WP-DEMO1', details: `Deluxe ${rooms[2].number} · walk-in guest`, ip: '39.40.14.21', createdAt: at(1, 7, 18) });
      lg({ userName: rec.name, role: 'receptionist', kind: 'Payment', action: 'Payment received', resource: 'payments', target: 'WP-DEMO1', details: 'Rs 12000 via Cash', ip: '39.40.14.21', createdAt: at(1, 7, 24) });
      lg({ userName: rec.name, role: 'receptionist', kind: 'Stay', action: 'Guest checked in', resource: 'bookings', target: 'WP-DEMO1', details: `room ${rooms[2].number}`, ip: '39.40.14.21', createdAt: at(2, 11, 5) });
      lg({ userName: 'unknown@mail.com', role: '', kind: 'Security', action: 'Failed sign-in', resource: 'auth', target: 'unknown@mail.com', details: 'Unknown email', ip: '103.18.9.77', createdAt: at(2, 22, 47) });
      lg({ userName: mgr.name, role: 'manager', kind: 'Delete', action: 'Deleted menu', resource: 'menu', target: 'Seasonal special', ip: '39.40.12.8', createdAt: at(3, 10, 30) });
      lg({ userName: mgr.name, role: 'manager', kind: 'Create', action: 'Created amenities', resource: 'amenities', target: 'Evening Yoga', ip: '39.40.12.8', createdAt: at(4, 13, 15) }); }
    hotel.fromPrice = rooms[0].price; hi++;
  }));
  const dAdd = (n) => addDays(today, n);
  [
    { code: 'WELCOME10', title: 'Welcome offer', description: '10% off your stay, for first-time guests of Waypoint.', kind: 'percent', value: 10, maxDiscount: 25000, validTill: dAdd(365), auto: false },
    { code: 'STAY3', title: 'Stay 3, save 12%', description: 'Book 3 nights or more and the discount is applied automatically.', kind: 'percent', value: 12, minNights: 3, validTill: dAdd(365), auto: true },
    { code: 'EARLY15', title: 'Early bird 15%', description: 'Book at least 14 days ahead and save 15% automatically.', kind: 'percent', value: 15, advanceDays: 14, maxDiscount: 40000, validTill: dAdd(365), auto: true },
    { code: 'WEEKEND5K', title: 'Flat Rs 5,000 off', description: 'Rs 5,000 off any stay worth Rs 40,000 or more. Use the code at checkout.', kind: 'flat', value: 5000, minAmount: 40000, validTill: dAdd(240), auto: false },
    { code: 'SUMMER20', title: 'Season special 20%', description: 'Up to Rs 30,000 off on 2+ night stays. Use the code at checkout.', kind: 'percent', value: 20, minNights: 2, maxDiscount: 30000, validTill: dAdd(120), auto: false },
  ].forEach((o) => add('offers', { hotel: null, validFrom: '', minNights: 0, minAmount: 0, advanceDays: 0, maxDiscount: 0, active: true, ...o }));
  add('notifications', { user: demoGuest._id, title: 'Welcome to Waypoint', message: 'Thank you for joining. Book your first stay today.', read: false });
  if (!sample) { // strip everything that is not catalogue data
    const keep = ['hotels', 'rooms', 'amenities', 'menu', 'packages', 'offers', 'supplies'];
    Object.keys(D).forEach((k) => { if (!keep.includes(k) && k !== 'users') D[k] = []; });
    D.users = D.users.filter((u) => u.role !== 'guest');
  }
  return D;
}
