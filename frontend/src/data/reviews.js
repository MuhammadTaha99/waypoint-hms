// Review helpers. There are NO sample reviews here any more: everything shown on the site comes from real, verified guests
// (guests who checked out of a stay) through the API. A hotel with no reviews is shown as "New".
export const label = (r, n = 1) => (!n ? 'New' : r >= 4.8 ? 'Exceptional' : r >= 4.5 ? 'Superb' : r >= 4.2 ? 'Excellent' : r >= 3.5 ? 'Very good' : r >= 3 ? 'Good' : 'Fair');
export const CATEGORIES = [['cleanliness', 'Cleanliness'], ['staff', 'Staff'], ['comfort', 'Comfort'], ['value', 'Value for money']];
export const ratingText = (r, n) => (n ? Number(r).toFixed(1) : 'New');
