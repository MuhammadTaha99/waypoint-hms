// Online bookings: the guest pays this share of the WHOLE bill (room + add-ons + tax, after discounts) when reserving.
// The rest is paid later (at the hotel or from My bookings). Used by the API (controllers/bookings.js) and by the in-browser demo.
export const ADVANCE_PCT = 15;
export const advanceOf = (total) => Math.max(1, Math.round((Number(total) || 0) * ADVANCE_PCT / 100));
