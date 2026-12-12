// System history & audit trail: one row per important action (who, role, what, which record, details, IP, time).
// Never throws, so a logging problem can never break a booking or a payment.
const { Log } = require('../models');
const { locate } = require('./geoip');
const SKIP = new Set(['password', 'photo', 'resetHash', 'resetExpires', '_id', 'createdAt', 'updatedAt', '__v', 'charges']);
const show = (v) => { if (v == null || v === '') return 'empty'; const s = typeof v === 'object' ? JSON.stringify(v) : String(v); return s.length > 40 ? s.slice(0, 37) + '...' : s; };

exports.targetOf = (d) => (d ? (d.code || d.name || d.title || d.number || d.item || d.task || d.issue || d.guestName || d.email || d.amenityName || (d._id && String(d._id).slice(-6)) || '') : '');

/* "price: 12000 → 15000; status: Open → Closed" for the fields that really changed. */
exports.changes = (before, body) => Object.keys(body || {}).filter((k) => !SKIP.has(k) && show(before[k]) !== show(body[k]))
  .slice(0, 8).map((k) => `${k}: ${show(before[k])} → ${show(body[k])}`).join('; ');

exports.audit = async (req, o) => {
  const u = o.actor || req?.user || {};
  const ip = req?.ip || req?.headers?.['x-forwarded-for'];
  const kind = o.kind || 'Update';
  // Approximate city/country for the IP on every row: looked up just for admins' audit trail, never shown to the user it is about.
  // (geoip.js caches each IP for an hour, so repeated actions from the same person do not re-query the lookup service.)
  const location = await locate(ip).catch(() => '');
  return Log.create({ hotel: o.hotel || u.hotel, user: u._id, userName: o.userName || u.name, role: o.role || u.role, kind, action: o.action, resource: o.resource, target: o.target, details: o.details, ip, location }).catch(() => {});
};