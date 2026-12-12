const jwt = require('jsonwebtoken');
const { User } = require('../models');
const asyncHandler = require('./asyncHandler');

const load = async (req) => {
  const h = req.headers.authorization || '';
  if (!h.startsWith('Bearer ')) return null;
  try {
    const { id } = jwt.verify(h.slice(7), process.env.JWT_SECRET);
    const u = await User.findById(id);
    return u && u.status === 'Active' ? u : null;
  } catch { return null; }
};
exports.protect = asyncHandler(async (req, res, next) => {
  const u = await load(req);
  if (!u) return res.status(401).json({ success: false, message: 'Please sign in to continue.' });
  req.user = u; next();
});
exports.optionalAuth = asyncHandler(async (req, res, next) => { req.user = await load(req); next(); });
exports.authorize = (...roles) => (req, res, next) =>
  roles.includes(req.user.role) ? next() : res.status(403).json({ success: false, message: 'You do not have permission to do that.' });
