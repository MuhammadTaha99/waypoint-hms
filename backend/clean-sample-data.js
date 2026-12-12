// Removes the made-up SAMPLE data from an existing database so that only real data is left.
//   node clean-sample-data.js           -> shows what would be removed (changes nothing)
//   node clean-sample-data.js --yes     -> removes it
// Removes: all bookings, invoices, payments, orders, table/amenity bookings, tasks, maintenance, services, approvals,
// feedback, reviews, logs, notifications and the sample guest accounts (@example.pk and guest@gmail.com).
// Keeps: hotels, rooms, amenities, menu, packages, offers, supplies, staff and admin accounts. Hotel ratings reset to "New".
// Make a backup first (Admin > Backup & system).
const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '.env') });
const mongoose = require('mongoose');
const connectDB = require('./config/db');
const M = require('./models');

const WIPE = ['Booking', 'Invoice', 'Payment', 'Order', 'Table', 'AmenityBooking', 'Task', 'Maintenance', 'Service', 'Approval', 'Feedback', 'Review', 'Log', 'Notification'];
(async () => {
  const yes = process.argv.includes('--yes');
  try {
    await connectDB();
    const sampleGuest = { role: 'guest', $or: [{ email: /@example\.pk$/i }, { email: { $in: ['guest@gmail.com', 'guest@waypoint.pk'] } }] };
    for (const n of WIPE) if (M[n]) { const c = await M[n].countDocuments(); console.log(`${yes ? 'Removing' : 'Would remove'} ${c} x ${n}`); if (yes && c) await M[n].deleteMany({}); }
    const g = await M.User.countDocuments(sampleGuest); console.log(`${yes ? 'Removing' : 'Would remove'} ${g} sample guest accounts`); if (yes && g) await M.User.deleteMany(sampleGuest);
    if (yes) { await M.Hotel.updateMany({}, { $set: { rating: 0, reviews: 0 } }); await M.Room.updateMany({}, { $set: { status: 'Available', hk: 'clean' } }); console.log('Done. Hotel ratings reset, rooms set to Available.'); }
    else console.log('\nNothing changed. Run again with --yes to apply.');
  } catch (e) { console.error('ERROR:', e.message); process.exitCode = 1; }
  finally { if (mongoose.connection.readyState) await mongoose.disconnect(); }
})();
