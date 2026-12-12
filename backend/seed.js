// Loads 5 cities / 28 hotels / rooms / amenities / menu + demo data into MongoDB Atlas.
//   npm run seed            -> seeds only if the database is empty
//   npm run seed -- --reset -> wipes all Waypoint collections first
const path = require('path');
const { pathToFileURL } = require('url');
require('dotenv').config({ path: path.join(__dirname, '.env') });
const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
const connectDB = require('./config/db');
const M = require('./models');

const MODELS = { hotels: M.Hotel, users: M.User, rooms: M.Room, bookings: M.Booking, invoices: M.Invoice, amenities: M.Amenity, packages: M.Package, offers: M.Offer, menu: M.Menu, orders: M.Order, tables: M.Table, 'amenity-bookings': M.AmenityBooking, tasks: M.Task, maintenance: M.Maintenance, supplies: M.Supply, services: M.Service, feedback: M.Feedback, notifications: M.Notification, approvals: M.Approval, payments: M.Payment, logs: M.Log };
const BASE = ['hotels', 'rooms', 'amenities', 'menu', 'packages', 'offers', 'supplies', 'users'];

(async () => {
  try {
    await connectDB();
    const { buildSeed, PASSWORD } = await import(pathToFileURL(path.join(__dirname, 'shared/catalog.mjs')).href);
    if (process.argv.includes('--reset')) { for (const m of Object.values(MODELS)) await m.deleteMany({}); console.log('Existing data wiped.'); }
    else if (await M.Hotel.countDocuments()) { console.log('Database already has hotels. Use "npm run seed -- --reset" to wipe and re-seed.'); return; }
    const demo = String(process.env.SEED_DEMO ?? 'false') === 'true'; // sample guests/bookings only when SEED_DEMO=true
    const data = buildSeed(undefined, { sample: demo }); const pw = await bcrypt.hash(PASSWORD, 10);
    let users = data.users;
    if (!demo) users = users.filter((u) => u.role === 'admin' || (u.role !== 'guest'));
    const adminPw = process.env.SEED_ADMIN_PASSWORD ? await bcrypt.hash(process.env.SEED_ADMIN_PASSWORD, 10) : pw;
    data.users = users.map((u) => ({ ...u, password: u.role === 'admin' ? adminPw : pw, email: u.role === 'admin' && process.env.SEED_ADMIN_EMAIL ? process.env.SEED_ADMIN_EMAIL.toLowerCase() : u.email }));
    for (const [key, Model] of Object.entries(MODELS)) {
      if (!demo && !BASE.includes(key)) continue;
      if (data[key]?.length) { await Model.insertMany(data[key], { ordered: false }); console.log(`  ${key}: ${data[key].length}`); }
    }
    console.log(`\nDone. Sign in with admin@gmail.com / ${process.env.SEED_ADMIN_PASSWORD ? '(your SEED_ADMIN_PASSWORD)' : PASSWORD}`);
    console.log('Other demo logins (password ' + PASSWORD + '): manager@gmail.com, reception@gmail.com, housekeeping@gmail.com, guest@gmail.com');
  } catch (e) { console.error('SEED ERROR:', e.message); process.exitCode = 1; }
  finally { if (mongoose.connection.readyState) await mongoose.disconnect(); }
})();
