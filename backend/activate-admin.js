// Emergency fix: set an admin account back to Active (e.g. after it was deactivated by mistake).
//   node activate-admin.js                      -> activates EVERY admin account
//   node activate-admin.js admin@gmail.com    -> activates just that e-mail (it must be an admin)
const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '.env') });
const mongoose = require('mongoose');
const connectDB = require('./config/db');
const { User } = require('./models');
(async () => {
  try {
    await connectDB();
    const q = { role: 'admin' }; if (process.argv[2]) q.email = process.argv[2].toLowerCase();
    const r = await User.updateMany(q, { $set: { status: 'Active' } });
    console.log(r.matchedCount ? `Done: ${r.matchedCount} admin account(s) are Active now. Sign in again.` : 'No admin account matched. Check the e-mail spelling.');
  } catch (e) { console.error('ERROR:', e.message); process.exitCode = 1; }
  finally { if (mongoose.connection.readyState) await mongoose.disconnect(); }
})();
