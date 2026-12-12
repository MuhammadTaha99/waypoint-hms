// Fills ONLY the collections that are empty / missing in your Atlas database (e.g. bookings, amenities,
// amenity-bookings, approvals) and links them to the hotels, rooms, users and payments you already have.
// It never changes or deletes anything in collections that already contain data.
//
//   npm run seed:missing -- --dry-run          show what would be added, change nothing
//   npm run seed:missing                       add the missing collections
//   npm run seed:missing -- --only=bookings    only those collections (comma separated seed names)
//
// Run it BEFORE starting the server for the first time: on start-up the server adds Cafe amenities, which would
// otherwise make an empty "amenities" collection look "already filled".
const path = require('path');
const { pathToFileURL } = require('url');
require('dotenv').config({ path: path.join(__dirname, '.env') });
const mongoose = require('mongoose');
const connectDB = require('./config/db');
const M = require('./models');
const { planFill, BASE } = require('./utils/fillMissing');

const MODELS = { hotels: M.Hotel, users: M.User, rooms: M.Room, bookings: M.Booking, invoices: M.Invoice, amenities: M.Amenity, packages: M.Package, offers: M.Offer, menu: M.Menu, orders: M.Order, tables: M.Table, 'amenity-bookings': M.AmenityBooking, tasks: M.Task, maintenance: M.Maintenance, supplies: M.Supply, services: M.Service, feedback: M.Feedback, notifications: M.Notification, approvals: M.Approval, payments: M.Payment, logs: M.Log };
const plain = (docs) => docs.map((d) => ({ ...d, _id: String(d._id) }));
const lean = async (Model, fields) => plain(await Model.find({}, fields).lean());

(async () => {
  if (!process.argv.includes('--sample')) { console.log('This script fills the database with SAMPLE (made-up) bookings, orders etc. Real data only? Do nothing.\nTo really add sample data run:  npm run seed:missing -- --sample'); return; }
  const dry = process.argv.includes('--dry-run');
  const onlyArg = process.argv.find((a) => a.startsWith('--only='));
  const only = onlyArg ? onlyArg.slice(7).split(',').map((x) => x.trim()).filter(Boolean) : null;
  try {
    await connectDB();
    const { buildSeed } = await import(pathToFileURL(path.join(__dirname, 'shared/catalog.mjs')).href);
    const fresh = buildSeed();

    const counts = {};
    for (const [k, Model] of Object.entries(MODELS)) counts[k] = await Model.countDocuments();
    if (!counts.hotels || !counts.users) { console.log('hotels/users are empty, so there is nothing to link to. Run "npm run seed" instead.'); return; }

    const existing = {
      counts,
      hotels: await lean(M.Hotel, 'name'), users: await lean(M.User, 'email'), rooms: await lean(M.Room, 'hotel number'),
      amenities: await lean(M.Amenity, 'hotel name'), payments: await lean(M.Payment, 'booking bookingCode'), invoices: await lean(M.Invoice, 'booking number'),
    };
    const plan = planFill(existing, fresh, { only });

    console.log('\nCollection            in database   action');
    for (const k of Object.keys(MODELS)) {
      if (BASE.includes(k)) { console.log(`${k.padEnd(20)} ${String(counts[k]).padStart(8)}      (left alone)`); continue; }
      const add = plan.docs[k]; const act = counts[k] ? 'has data, untouched' : !fresh[k].length ? 'nothing to seed' : only && !only.includes(k) ? 'skipped (--only)' : `${dry ? 'would add' : 'adding'} ${add.length}${plan.skipped[k] ? ` (${plan.skipped[k]} skipped: linked hotel/room/guest not found)` : ''}`;
      console.log(`${k.padEnd(20)} ${String(counts[k]).padStart(8)}      ${act}`);
    }
    if (Object.keys(plan.notes).length) { console.log('\nLinking:'); Object.entries(plan.notes).forEach(([k, v]) => console.log(`  ${k}: ${v}`)); }
    if (!plan.targets.length) { console.log('\nNothing to add: every collection already has data.'); return; }
    if (dry) { console.log('\nDry run only, nothing was written.'); return; }

    for (const k of plan.targets) if (plan.docs[k].length) await MODELS[k].insertMany(plan.docs[k], { ordered: false });
    console.log('\nDone. Missing collections are now filled and linked to your existing data.');
  } catch (e) { console.error('SEED-MISSING ERROR:', e.message); process.exitCode = 1; }
  finally { if (mongoose.connection.readyState) await mongoose.disconnect(); }
})();
