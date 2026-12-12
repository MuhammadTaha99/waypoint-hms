import { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { api } from '../services/api.js';

const Ctx = createContext({ hotels: [], byId: {}, active: '', setActive: () => {}, loading: true });
export function HotelProvider({ children }) {
  const [hotels, setHotels] = useState([]); const [loading, setLoading] = useState(true);
  const [active, setActiveState] = useState(() => localStorage.getItem('wp_hotel') || '');
  useEffect(() => { const load = () => api.list('hotels').then(setHotels).catch(() => {}).finally(() => setLoading(false)); load(); window.addEventListener('wp-reviews-changed', load); return () => window.removeEventListener('wp-reviews-changed', load); }, []); // a new review changes the hotel's score, so reload the cards
  const byId = useMemo(() => Object.fromEntries(hotels.map((h) => [h._id, h])), [hotels]);
  const setActive = (id) => { localStorage.setItem('wp_hotel', id); setActiveState(id); };
  const value = useMemo(() => ({ hotels, byId, active: active || hotels[0]?._id || '', setActive, loading }), [hotels, byId, active, loading]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}
export const useHotels = () => useContext(Ctx);
