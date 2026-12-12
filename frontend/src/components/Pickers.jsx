import { useHotels } from '../context/HotelContext.jsx';

/* City first, then the hotels of that city: easy to move between all 28 hotels. */
export function HotelCityPicker() {
  const { hotels, byId, active, setActive } = useHotels();
  const cities = [...new Set(hotels.map((h) => h.city))]; const city = byId[active]?.city || cities[0] || '';
  const list = hotels.filter((h) => h.city === city);
  return (
    <div className="row wrap" style={{ gap: 8 }}>
      <select className="input" style={{ width: 'auto' }} value={city} onChange={(e) => { const f = hotels.find((h) => h.city === e.target.value); if (f) setActive(f._id); }} aria-label="City">{cities.map((c) => <option key={c}>{c}</option>)}</select>
      <select className="input" style={{ width: 'auto', maxWidth: 260 }} value={active} onChange={(e) => setActive(e.target.value)} aria-label="Hotel">{list.map((h) => <option key={h._id} value={h._id}>{h.name}</option>)}</select>
    </div>
  );
}
