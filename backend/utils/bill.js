// Total bill of a booking = room (tax included) + extras (amenities, food, laundry...) with the same tax, minus discount.
exports.extrasOf = (b) => (b.charges || []).reduce((s, c) => s + (c.amount || 0), 0);
exports.billOf = (b) => Math.round((b.total || 0) + (exports.extrasOf(b) - (b.discount || 0)) * (1 + (b.taxRate ?? 16) / 100));
