// Which nights can NOT be booked? A night is "booked" when every room that fits the search is taken that night.
// Pure function, used by both the real API (controllers/bookings.js) and the in-browser demo (frontend/src/demo/mock.js).
const addDays = (iso, n) => { const d = new Date(iso + 'T00:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };

export function bookedNights({ rooms, bookings, from, days = 180 }) {
  const ids = new Set(rooms.map((r) => String(r._id)));
  const booked = [];
  for (let i = 0; i < days; i++) {
    const d = addDays(from, i);
    const busy = new Set(bookings.filter((b) => ids.has(String(b.room)) && b.checkIn <= d && b.checkOut > d).map((b) => String(b.room)));
    if (!ids.size || busy.size >= ids.size) booked.push(d);
  }
  return { from, to: addDays(from, days), booked };
}
