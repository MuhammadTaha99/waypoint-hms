// Pure analytics used by GET /api/analytics (backend) and the demo mode (frontend).
import { addDays } from './catalog.mjs';
const sum = (a, f) => a.reduce((s, x) => s + (f(x) || 0), 0);
const sid = (v) => (v == null ? '' : String(v));
const dayKey = (v) => {
  if (!v) return '';
  const date = new Date(v);

  return Number.isNaN(date.getTime())
    ? ''
    : date.toISOString().slice(0, 10);
};
export function computeAnalytics(d, hotel, today) {
  const f = (k) => (d[k] || []).filter((x) => !hotel || sid(x.hotel) === sid(hotel));
  const rv = f('reviews').filter((x) => !x.hidden);
  const rooms = f('rooms'), bookings = f('bookings'), tasks = f('tasks'), issues = f('maintenance'), orders = f('orders'), ab = f('amenity-bookings'), inv = f('invoices'), sup = f('supplies'), fb = f('feedback'), tables = f('tables'), services = f('services'), menu = f('menu'), approvals = f('approvals');
  const live = bookings.filter((b) => b.status !== 'Cancelled');
  const occupiedOn = (day) => live.filter((b) => b.checkIn <= day && b.checkOut > day).length;
  const pct = (n) => (rooms.length ? Math.round((n / rooms.length) * 100) : 0);
  const days = (from, count) => Array.from({ length: count }, (_, i) => addDays(from, i));
  const label = (day) => day.slice(5);
  const month = today.slice(0, 7);
  const roomRev = (day) => sum(live.filter((b) => b.checkIn <= day && b.checkOut > day), (b) => (b.total || 0) / Math.max(1, b.nights));
  const hours = {}; ab.forEach((a) => { const h = (a.time || '').slice(0, 2); hours[h] = (hours[h] || 0) + 1; });
  const am = {}; ab.forEach((a) => { const k = a.amenityName; am[k] = am[k] || { name: k, bookings: 0, revenue: 0, persons: 0 }; am[k].bookings++; am[k].revenue += a.amount || 0; am[k].persons += a.persons || 0; });
  const dish = {}; orders.filter((o) => o.status !== 'Cancelled').forEach((o) => (o.items || []).forEach((i) => { dish[i.name] = dish[i.name] || { name: i.name, qty: 0, revenue: 0 }; dish[i.name].qty += i.qty; dish[i.name].revenue += i.qty * i.price; }));
  const totalOrders = sum(orders.filter((o) => o.status !== 'Cancelled'), (o) => o.total);
  const forecast = days(today, 14).map((day) => { const booked = occupiedOn(day); const dow = new Date(day).getUTCDay(); const lift = dow === 5 || dow === 6 ? 12 : 0; return { d: label(day), pct: Math.min(100, pct(booked) + lift), booked: pct(booked) }; });
  const avgForecast = Math.round(sum(forecast, (x) => x.pct) / forecast.length);
  return {
    totals: {
      rooms: rooms.length, occupied: rooms.filter((r) => r.status === 'Occupied').length, occupancyPct: pct(rooms.filter((r) => r.status === 'Occupied').length),
      available: rooms.filter((r) => r.status === 'Available').length, dirty: rooms.filter((r) => r.hk === 'dirty').length, outOfService: rooms.filter((r) => r.status === 'Out of service' || r.hk === 'maintenance').length,
      arrivals: live.filter((b) => b.checkIn === today && b.status !== 'Checked-out').length, departures: live.filter((b) => b.checkOut === today).length, inHouse: live.filter((b) => b.status === 'Checked-in').length,
      revenueToday: Math.round(roomRev(today)), revenueMonth: Math.round(sum(inv.filter((i) => (i.issuedAt || '').startsWith(month)), (i) => i.total) + sum(live.filter((b) => b.status === 'Checked-in'), (b) => b.total)),
      bookings: bookings.length, pendingApprovals: approvals.filter((a) => a.status === 'Pending').length,
      pendingTasks: tasks.filter((t) => t.status === 'pending').length, activeTasks: tasks.filter((t) => t.status === 'in-progress').length, doneTasks: tasks.filter((t) => t.status === 'completed').length,
      openIssues: issues.filter((i) => i.status !== 'resolved').length, lowStock: sup.filter((s) => s.stock <= s.min).length, openOrders: orders.filter((o) => ['Placed', 'Preparing'].includes(o.status)).length, openServices: services.filter((s) => s.status !== 'Completed').length,
      foodSales: totalOrders, amenityRevenue: sum(ab, (a) => a.amount), tablesToday: tables.filter((t) => t.date === today).length, rating: rv.length ? Math.round((sum(rv, (x) => x.rating) / rv.length) * 10) / 10 : 0, reviewCount: rv.length, feedback: fb.length, menuItems: menu.length, lowMenuStock: menu.filter((m) => m.stock < 12).length,
    },
    revenue7: days(addDays(today, -6), 7).map((day) => ({ d: label(day), revenue: Math.round(roomRev(day)), occupancy: pct(occupiedOn(day)) })),
    // foodSales7: days(addDays(today, -6), 7).map((day) => ({ d: label(day), sales: sum(orders.filter((o) => (o.createdAt || '').slice(0, 10) === day && o.status !== 'Cancelled'), (o) => o.total) })),
    foodSales7: days(addDays(today, -6), 7).map((day) => ({
  d: label(day),
  sales: sum(
    orders.filter(
      (o) =>
        dayKey(o.createdAt) === day &&
        o.status !== 'Cancelled'
    ),
    (o) => o.total
  ),
})),
    roomMix: ['Available', 'Occupied', 'Out of service'].map((s) => ({ name: s, value: rooms.filter((r) => r.status === s).length })),
    bookingStatus: ['Confirmed', 'Checked-in', 'Checked-out', 'Cancelled'].map((s) => ({ name: s, value: bookings.filter((b) => b.status === s).length })),
    amenityUsage: Object.values(am).sort((a, b) => b.revenue - a.revenue),
    peakHours: Object.keys(hours).sort().map((h) => ({ hour: `${h}:00`, count: hours[h] })),
    topDishes: Object.values(dish).sort((a, b) => b.qty - a.qty).slice(0, 8),
    arrivals: live.filter((b) => b.checkIn === today && b.status !== 'Checked-out').slice(0, 8), departures: live.filter((b) => b.checkOut === today).slice(0, 8),
    forecast, forecastAvg: avgForecast,
    insight: avgForecast >= 75 ? 'High demand ahead: consider raising rates 8-12% on weekends.' : avgForecast >= 45 ? 'Steady demand: keep rates, promote packages to fill weekdays.' : 'Soft demand ahead: run a package offer or a midweek discount.',
  };
}
