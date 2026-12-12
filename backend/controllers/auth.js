const jwt = require('jsonwebtoken');
const crypto = require('crypto');
const { User } = require('../models');
const asyncHandler = require('../middleware/asyncHandler');
const { sendMail } = require('../utils/mailer');

const sign = (u) => jwt.sign({ id: u._id, role: u.role }, process.env.JWT_SECRET, { expiresIn: process.env.JWT_EXPIRES_IN || '7d' });
const fail = (status, message) => Object.assign(new Error(message), { status });
const client = () => (process.env.CLIENT_URL || 'http://localhost:5173').split(',')[0].trim();
const hash = (t) => crypto.createHash('sha256').update(t).digest('hex');
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const PHONE_RE = /^\+?[0-9][0-9\s\-()]{6,18}[0-9]$/;
const NAME_RE = /^[\p{L}][\p{L}\s.'-]{1,59}$/u;
// A password needs 8+ characters with at least one letter and one number.
const checkPassword = (p, label = 'Password') => {
  const v = String(p || '');
  if (v.length < 8) throw fail(400, `${label} must be at least 8 characters.`);
  if (v.length > 72) throw fail(400, `${label} is too long (max 72 characters).`);
  if (!/[A-Za-z]/.test(v) || !/\d/.test(v)) throw fail(400, `${label} must contain at least one letter and one number.`);
};
const checkName = (n) => { if (!NAME_RE.test(String(n || '').trim())) throw fail(400, 'Enter your full name (letters only, 2 to 60 characters).'); };
const checkPhone = (p) => { if (p && !PHONE_RE.test(String(p).trim())) throw fail(400, 'Enter a valid phone number, for example 0300 1234567 or +92 300 1234567.'); };

exports.register = asyncHandler(async (req, res) => {
  const { name, email, password, phone } = req.body;
  if (!name || !email || !password) throw fail(400, 'Name, email and password are required.');
  checkName(name); checkPhone(phone); checkPassword(password);
  const mail = String(email).trim().toLowerCase();
  if (!EMAIL_RE.test(mail)) throw fail(400, 'Enter a valid email address.');
  if (await User.findOne({ email: mail })) throw fail(409, 'This email is already registered.');
  const user = await User.create({ name: String(name).trim(), email: mail, password, phone: phone ? String(phone).trim() : undefined, role: 'guest' }); // role is always guest here
  audit(req, { actor: user, kind: 'Create', action: 'New guest account registered', resource: 'users', target: user.email });
  sendMail('welcome', user.email, { name: user.name });
  res.status(201).json({ success: true, token: sign(user), user });
});

const { audit } = require('../utils/audit');
exports.login = asyncHandler(async (req, res) => {
  const { email, password } = req.body;
  if (!email || !password) throw fail(400, 'Enter your email and password.');
  const user = await User.findOne({ email: String(email).trim().toLowerCase() }).select('+password');
  if (!user || !(await user.matchPassword(password))) { audit(req, { kind: 'Security', action: 'Failed sign-in', resource: 'auth', userName: String(email).trim().toLowerCase(), role: user?.role, hotel: user?.hotel, target: String(email).trim().toLowerCase(), details: user ? 'Wrong password' : 'Unknown email' }); throw fail(401, 'Incorrect email or password.'); }
  if (user.status !== 'Active') throw fail(403, 'This account is deactivated. Contact an administrator.');
  audit(req, { actor: user, kind: 'Login', action: 'Signed in', resource: 'auth', target: user.email });
  res.json({ success: true, token: sign(user), user });
});

exports.me = (req, res) => res.json({ success: true, user: req.user });

exports.updateProfile = asyncHandler(async (req, res) => {
  const { name, phone, photo, preferences } = req.body;
  const u = req.user;
  if (name !== undefined) { checkName(name); u.name = String(name).trim(); }
  if (phone !== undefined) { checkPhone(phone); u.phone = String(phone).trim(); }
  if (preferences !== undefined) u.preferences = preferences;
  if (photo !== undefined) {
    if (photo && !/^data:image\/(jpeg|png|webp);base64,/i.test(photo)) throw fail(400, 'Photo must be a JPEG, PNG or WebP image.');
    if (photo && photo.length > 2_000_000) throw fail(400, 'Photo is too large. Please choose a smaller image.');
    u.photo = photo;
  }
  await u.save();
  res.json({ success: true, user: u });
});

exports.changePassword = asyncHandler(async (req, res) => {
  const { currentPassword, newPassword } = req.body;
  const user = await User.findById(req.user._id).select('+password');
  if (!currentPassword || !(await user.matchPassword(currentPassword))) throw fail(400, 'Current password is incorrect.');
  checkPassword(newPassword, 'New password');
  if (currentPassword === newPassword) throw fail(400, 'Choose a new password that is different from the current one.');
  user.password = newPassword; await user.save();
  audit(req, { kind: 'Security', action: 'Password changed', resource: 'auth', target: user.email });
  sendMail('passwordChanged', user.email, { name: user.name });
  res.json({ success: true, message: 'Password updated.' });
});

// Always answers the same way, so nobody can discover which emails are registered.
exports.forgotPassword = asyncHandler(async (req, res) => {
  const user = await User.findOne({ email: String(req.body.email || '').trim().toLowerCase() });
  if (user && user.status === 'Active') {
    const token = crypto.randomBytes(32).toString('hex');
    user.resetHash = hash(token); user.resetExpires = new Date(Date.now() + 30 * 60 * 1000);
    await user.save({ validateBeforeSave: false });
    await sendMail('reset', user.email, { name: user.name, link: `${client()}/reset-password/${token}` });
  }
  res.json({ success: true, message: 'If that email is registered, a reset link has been sent.' });
});

exports.resetPassword = asyncHandler(async (req, res) => {
  const { password } = req.body;
  checkPassword(password);
  const user = await User.findOne({ resetHash: hash(req.params.token), resetExpires: { $gt: new Date() } }).select('+resetHash +resetExpires');
  if (!user) throw fail(400, 'This reset link is invalid or has expired. Request a new one.');
  user.password = password; user.resetHash = undefined; user.resetExpires = undefined;
  await user.save();
  sendMail('passwordChanged', user.email, { name: user.name });
  res.json({ success: true, message: 'Password reset. You can sign in now.' });
});

exports.issueSetupLink = async (user) => {
  const token = crypto.randomBytes(32).toString('hex');
  user.resetHash = hash(token); user.resetExpires = new Date(Date.now() + 24 * 3600 * 1000);
  await user.save({ validateBeforeSave: false });
  return `${client()}/reset-password/${token}`;
};
