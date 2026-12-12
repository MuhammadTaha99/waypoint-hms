/* One place for every form rule, so the whole website validates the same way. */
export const RE = {
  email: /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/,
  phone: /^\+?[0-9][0-9\s\-()]{6,18}[0-9]$/,
  person: /^[\p{L}][\p{L}\s.'-]{1,59}$/u,
  mobilePK: /^03\d{9}$/,
  time: /^([01]\d|2[0-3]):[0-5]\d$/,
  url: /^(https?:\/\/|local:|data:image\/)\S+$/i,
};
const INT_FIELDS = ['guests', 'persons', 'capacity', 'floor', 'stars', 'stock', 'wastage'];
const AUTO_MAX = { stars: 5, taxRate: 100, guests: 30, persons: 50, floor: 100, capacity: 500, rating: 5 };
const todayISO = () => new Date().toISOString().slice(0, 10);

export const passwordScore = (p = '') => {
  let s = 0; if (p.length >= 8) s++; if (/[a-z]/.test(p) && /[A-Z]/.test(p)) s++; if (/\d/.test(p)) s++; if (/[^A-Za-z0-9]/.test(p) || p.length >= 12) s++; return s;
};
export const passwordError = (p, label = 'Password') => {
  if (!p) return `${label} is required.`;
  if (p.length < 8) return `${label} must be at least 8 characters.`;
  if (p.length > 72) return `${label} is too long (max 72 characters).`;
  if (!/[A-Za-z]/.test(p) || !/\d/.test(p)) return `${label} needs at least one letter and one number.`;
  return '';
};
export const emailError = (v, req = true) => { const s = String(v ?? '').trim(); if (!s) return req ? 'Email is required.' : ''; return RE.email.test(s) ? '' : 'Enter a valid email address, like name@example.com.'; };
export const phoneError = (v, req = false) => { const s = String(v ?? '').trim(); if (!s) return req ? 'Phone number is required.' : ''; return RE.phone.test(s) ? '' : 'Enter a valid phone number, for example 0300 1234567 or +92 300 1234567.'; };
export const nameError = (v, label = 'Full name') => { const s = String(v ?? '').trim(); if (!s) return `${label} is required.`; return RE.person.test(s) ? '' : `${label} can only contain letters (2 to 60 characters).`; };

/* Validate one field of a generated form. Returns '' when fine, otherwise a friendly message. */
export function checkField(f, value, values = {}) {
  const label = f.label || f.name; const empty = value === undefined || value === null || (typeof value === 'string' && value.trim() === '');
  if (f.type === 'checkbox') return '';
  if (empty) return f.required ? (f.type === 'select' || f.type === 'ref' ? `Please choose ${label.toLowerCase()}.` : `${label} is required.`) : '';
  const s = typeof value === 'string' ? value.trim() : value;
  const type = f.type || 'text'; const n = String(f.name || '');
  if (type === 'email' || /email$/i.test(n)) return emailError(s);
  if (type === 'tel' || /phone$/i.test(n)) return phoneError(s);
  if (f.person || n === 'guestName') { const e = nameError(s, label); if (e) return e; }
  if (type === 'password') { const e = passwordError(String(s)); if (e) return e; }
  if (type === 'number') {
    const num = Number(s); if (!Number.isFinite(num)) return `${label} must be a number.`;
    const min = f.min ?? 0, max = f.max ?? AUTO_MAX[n];
    if (num < min) return min === 0 ? `${label} cannot be negative.` : `${label} must be at least ${min}.`;
    if (max !== undefined && num > max) return `${label} cannot be more than ${max}.`;
    if ((f.int || INT_FIELDS.includes(n)) && !Number.isInteger(num)) return `${label} must be a whole number.`;
    if (f.positive && num <= 0) return `${label} must be greater than 0.`;
  }
  if (type === 'date') { if (!/^\d{4}-\d{2}-\d{2}$/.test(s) || Number.isNaN(Date.parse(s))) return `${label} must be a valid date.`; if (f.future && s < todayISO()) return `${label} cannot be in the past.`; }
  if (type === 'time' && !RE.time.test(s)) return `${label} must be a valid time.`;
  if (/^image$/.test(n) && !RE.url.test(String(s))) return 'Use a link that starts with https:// (or leave it empty).';
  if (typeof s === 'string') {
    const max = f.maxLength ?? (type === 'textarea' ? 1000 : 200); if (s.length > max) return `${label} is too long (max ${max} characters).`;
    if (f.minLength && s.length < f.minLength) return `${label} must be at least ${f.minLength} characters.`;
    if (f.pattern && !new RegExp(f.pattern).test(s)) return f.message || `${label} is not in the right format.`;
  }
  if (f.validate) return f.validate(s, values) || '';
  return '';
}
export function validateForm(fields, values) {
  const errs = {};
  fields.forEach((f) => { if (f.when && !f.when(values)) return; const e = checkField(f, values[f.name], values); if (e) errs[f.name] = e; });
  return errs;
}
