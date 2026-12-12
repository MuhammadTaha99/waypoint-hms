const asyncHandler = require('../middleware/asyncHandler');
const M = require('../models');
const path = require('path');
const { pathToFileURL } = require('url');

const KEYS = { hotels: 'Hotel', rooms: 'Room', bookings: 'Booking', tasks: 'Task', maintenance: 'Maintenance', orders: 'Order', 'amenity-bookings': 'AmenityBooking', invoices: 'Invoice', supplies: 'Supply', feedback: 'Feedback', tables: 'Table', services: 'Service', menu: 'Menu', approvals: 'Approval', reviews: 'Review' };

exports.dashboard = asyncHandler(async (req, res) => {
  const { computeAnalytics } = await import(pathToFileURL(path.join(__dirname, '../shared/analytics.mjs')).href);
  const hotel = req.user.role === 'admin' ? (req.query.hotel || null) : req.user.hotel;
  const q = hotel ? { hotel } : {}; const d = {};
  await Promise.all(Object.entries(KEYS).map(async ([k, name]) => { d[k] = await M[name].find(k === 'hotels' ? {} : q).lean(); }));
  if (req.user.role === 'housekeeping') d.tasks = d.tasks.filter((t) => String(t.assignee) === String(req.user._id));
  let data = computeAnalytics(d, hotel, new Date().toISOString().slice(0, 10));
  if (req.user.role === 'housekeeping') { // no revenue, bookings or guest data for housekeeping
    const t = data.totals; data = { totals: Object.fromEntries(['rooms', 'occupied', 'available', 'dirty', 'outOfService', 'pendingTasks', 'activeTasks', 'doneTasks', 'openIssues', 'lowStock'].map((k) => [k, t[k]])) };
  }
  res.json({ success: true, data });
});

// Admin "Backup & system settings": downloads every collection as one JSON file.
exports.backup = asyncHandler(async (req, res) => {
  const out = {}; await Promise.all(Object.entries(M).map(async ([name, model]) => { out[name] = await model.find().lean(); }));
  res.setHeader('Content-Disposition', `attachment; filename=waypoint-backup-${new Date().toISOString().slice(0, 10)}.json`);
  res.json(out);
});
