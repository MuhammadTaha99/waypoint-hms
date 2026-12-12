exports.notFound = (req, res) => res.status(404).json({ success: false, message: `Route not found: ${req.method} ${req.originalUrl}` });
exports.errorHandler = (err, req, res, next) => { // eslint-disable-line no-unused-vars
  let status = err.status || 500; let message = err.message || 'Server error';
  if (err.name === 'ValidationError') { status = 400; message = Object.values(err.errors).map((e) => e.message).join(' '); }
  else if (err.code === 11000) { status = 409; message = `That ${Object.keys(err.keyPattern || {})[0] || 'value'} already exists.`; }
  else if (err.name === 'CastError') { status = 400; message = 'Invalid value supplied.'; }
  if (status >= 500) console.error(err);
  res.status(status).json({ success: false, message });
};
