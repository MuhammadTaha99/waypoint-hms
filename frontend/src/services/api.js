import * as demo from '../demo/mock.js';

export const DEMO = import.meta.env.VITE_DEMO === '1';
const BASE = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';
const KEY = 'wp_token';
export const tokenStore = {
  get: () => localStorage.getItem(KEY) || sessionStorage.getItem(KEY),
  set: (t, remember = true) => { tokenStore.clear(); (remember ? localStorage : sessionStorage).setItem(KEY, t); },
  clear: () => { localStorage.removeItem(KEY); sessionStorage.removeItem(KEY); },
};

async function req(path, method = 'GET', body, query) {
  const qs = query ? '?' + new URLSearchParams(Object.entries(query).filter(([, v]) => v !== undefined && v !== null && v !== '')).toString() : '';
  const headers = { 'Content-Type': 'application/json' }; const t = tokenStore.get(); if (t) headers.Authorization = `Bearer ${t}`;
  let res;
  try { res = await fetch(`${BASE}${path}${qs}`, { method, headers, body: body ? JSON.stringify(body) : undefined }); }
  catch { throw Object.assign(new Error('Cannot reach the server. Check that the backend is running.'), { code: 'NETWORK' }); }
  const json = await res.json().catch(() => ({}));
  if (res.status === 401 && t && !path.startsWith('/auth/login')) { tokenStore.clear(); window.dispatchEvent(new Event('wp-unauth')); }
  if (!res.ok) throw Object.assign(new Error(json.message || `Request failed (${res.status})`), { status: res.status });
  return json;
}

const real = {
  login: (email, password) => req('/auth/login', 'POST', { email, password }),
  register: (v) => req('/auth/register', 'POST', v),
  me: async () => (await req('/auth/me')).user,
  updateProfile: async (b) => (await req('/auth/profile', 'PUT', b)).user,
  changePassword: (b) => req('/auth/change-password', 'POST', b),
  forgot: async (email) => (await req('/auth/forgot-password', 'POST', { email })).message,
  reset: async (token, password) => (await req(`/auth/reset-password/${token}`, 'POST', { password })).message,
  list: async (r, params) => (await req(`/${r}`, 'GET', null, params)).data,
  get: async (r, id) => (await req(`/${r}/${id}`)).data,
  create: async (r, b) => (await req(`/${r}`, 'POST', b)).data,
  update: async (r, id, b) => (await req(`/${r}/${id}`, 'PUT', b)).data,
  remove: (r, id) => req(`/${r}/${id}`, 'DELETE'),
  searchRooms: async (q) => (await req('/rooms/search', 'GET', null, q)).data,
  calendar: async (q) => (await req('/rooms/calendar', 'GET', null, q)).data,
  book: (b) => req('/bookings/book', 'POST', b),
  quote: async (b) => (await req('/bookings/quote', 'POST', b)).data,
  offers: async (hotel) => (await req('/offers/active', 'GET', null, { hotel })).data,
  reviews: async (hotel, limit) => { const j = await req('/reviews', 'GET', null, { hotel, limit }); return { data: j.data, summary: j.summary }; },
  pendingReviews: async () => (await req('/reviews/pending')).data,
  submitReview: (id, b) => req(`/bookings/${id}/review`, 'POST', b),
  moderateReview: (id, b) => req(`/reviews/${id}`, 'PUT', b),
  pay: (b) => req('/payments/pay', 'POST', b),
  bookingAction: (id, action, body) => req(`/bookings/${id}/${action}`, 'POST', body),
  emailInvoice: async (id) => (await req(`/invoices/${id}/email`, 'POST')).message,
  analytics: async (hotel) => (await req('/analytics', 'GET', null, { hotel })).data,
  health: () => req('/health'),
  backup: async () => {
    const res = await fetch(`${BASE}/admin/backup`, { headers: { Authorization: `Bearer ${tokenStore.get()}` } });
    if (!res.ok) throw new Error('Backup failed.');
    return res.blob();
  },
};
export const api = DEMO ? demo.api : real;
