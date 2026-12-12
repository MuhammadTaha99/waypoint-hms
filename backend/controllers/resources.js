// Generic, role-aware CRUD used by every module (rooms, bookings, tasks, menu ...).
const asyncHandler = require('../middleware/asyncHandler');
const { Notification } = require('../models');
const { audit, targetOf, changes } = require('../utils/audit');

const fail = (status, message) => Object.assign(new Error(message), { status });
const esc = (s) => String(s).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const RESERVED = ['search', 'sort', 'limit', 'page'];
const pickKeys = (o, keys) => Object.fromEntries(Object.entries(o).filter(([k]) => keys.includes(k)));

module.exports = (cfg) => {
  const { model, search = [], owner, hotelScoped = true, sort = '-createdAt', hooks = {}, guestCreate = false, guestCancel = false, staffFields = {} } = cfg;
  const isStaff = (u) => u && u.role !== 'guest';

  const scope = (req) => {
    const u = req.user; const f = {};
    if (!u) return f;
    if (hotelScoped && isStaff(u) && u.role !== 'admin') f.hotel = u.hotel;
    if (u.role === 'guest' && owner) f[owner] = u._id;
    if (cfg.scope) Object.assign(f, cfg.scope(u));
    return f;
  };

  const list = asyncHandler(async (req, res) => {
    const filter = {};
    Object.entries(req.query).forEach(([k, v]) => {
      if (RESERVED.includes(k) || !model.schema.path(k.split('.')[0]) || typeof v !== 'string') return;
      filter[k] = v.includes(',') ? { $in: v.split(',') } : v;
    });
    Object.assign(filter, scope(req));
    if (req.query.search && search.length) filter.$and = [{ $or: search.map((k) => ({ [k]: new RegExp(esc(req.query.search), 'i') })) }];
    const limit = Math.min(Number(req.query.limit) || 1000, 2000);
    const rows = await model.find(filter).sort(req.query.sort || sort).limit(limit);
    res.json({ success: true, data: rows });
  });

  const get = asyncHandler(async (req, res) => {
    const doc = await model.findOne({ _id: req.params.id, ...scope(req) });
    if (!doc) throw fail(404, 'Record not found.');
    res.json({ success: true, data: doc });
  });

  const log = (req, kind, doc, details) => audit(req, { hotel: doc.hotel, kind, action: `${kind === 'Create' ? 'Created' : kind === 'Delete' ? 'Deleted' : 'Updated'} ${cfg.label || cfg.path}`, resource: cfg.path, target: targetOf(doc), details });

  const create = asyncHandler(async (req, res) => {
    const u = req.user; let body = { ...req.body }; delete body._id; delete body.createdAt; delete body.updatedAt;
    if (u.role === 'guest') {
      if (!guestCreate) throw fail(403, 'You do not have permission to do that.');
      body[owner] = u._id; if (model.schema.path('guestName')) body.guestName = u.name; if (model.schema.path('reportedBy')) body.reportedBy = u.name;
      delete body.status; delete body.billed;
    } else if (u.role !== 'admin' && hotelScoped) body.hotel = u.hotel;
    if (hooks.beforeCreate) body = (await hooks.beforeCreate(body, req)) || body;
    const doc = await model.create(body);
    if (hooks.afterCreate) await hooks.afterCreate(doc, req);
    log(req, 'Create', doc);
    res.status(201).json({ success: true, data: doc });
  });

  const update = asyncHandler(async (req, res) => {
    const u = req.user; const doc = await model.findOne({ _id: req.params.id, ...scope(req) });
    if (!doc) throw fail(404, 'Record not found.');
    let body = { ...req.body }; delete body._id; delete body.hotel; if (u.role === 'admin' && req.body.hotel) body.hotel = req.body.hotel;
    if (u.role === 'guest' && cfg.guestFields) body = pickKeys(body, cfg.guestFields);
    else if (u.role === 'guest') { if (!guestCancel || body.status !== 'Cancelled') throw fail(403, 'You can only cancel your own bookings.'); body = { status: 'Cancelled' }; }
    else if (staffFields[u.role]) body = pickKeys(body, staffFields[u.role]);
    if (hooks.beforeUpdate) body = (await hooks.beforeUpdate(body, doc, req)) || body;
    const before = doc.toObject(); doc.set(body); await doc.save();
    if (hooks.afterUpdate) await hooks.afterUpdate(doc, req);
    log(req, 'Update', doc, changes(before, body));
    res.json({ success: true, data: doc });
  });

  const remove = asyncHandler(async (req, res) => {
    const doc = await model.findOne({ _id: req.params.id, ...scope(req) });
    if (!doc) throw fail(404, 'Record not found.');
    if (hooks.beforeRemove) await hooks.beforeRemove(doc, req);
    await doc.deleteOne();
    log(req, 'Delete', doc);
    res.json({ success: true, data: {} });
  });
  return { list, get, create, update, remove };
};
module.exports.notify = (hotel, title, message, roles = ['manager', 'receptionist']) => Notification.create({ hotel, title, message, roles }).catch(() => {});
