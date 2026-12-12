import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Baby, Coffee, Dumbbell, Gamepad2, UtensilsCrossed, Waves } from 'lucide-react';
import { AMENITY_IMG } from '@shared/catalog.mjs';
import { api } from '../services/api.js';
import { useAuth } from '../context/AuthContext.jsx';
import { useHotels } from '../context/HotelContext.jsx';
import { Field, Img, Modal, money, todayISO } from './ui.jsx';
import { PayModal } from './Pay.jsx';

export const amImg = (type, w = 900) => { const v = AMENITY_IMG[type]; return v.startsWith('local:') ? v : `https://images.unsplash.com/${v}?auto=format&fit=crop&w=${w}&q=75`; };
const GALLERY = { 'Game Zone': ['local:game-2', 'local:game-3', 'local:game-4', 'local:game-5'], Pool: ['local:hx-9', 'local:hx-12', 'local:hx-1'] };
export const AMENITIES = [
  { type: 'Pool', name: 'Swimming Pool', icon: Waves, tag: 'Heated rooftop pools', kind: 'water' },
  { type: 'Gym', name: 'Gym & Fitness Center', icon: Dumbbell, tag: 'Open 5am to 11pm' },
  { type: 'Game Zone', name: 'Game Zone', icon: Gamepad2, tag: 'Snooker, arcade, consoles' },
  { type: 'Restaurant', name: 'Restaurant', icon: UtensilsCrossed, tag: 'Desi classics and fine dining' },
  { type: 'Cafe', name: 'Cafe', icon: Coffee, tag: 'Specialty coffee, chai and fresh bakes' },
  { type: 'Kids', name: 'Kids Play Area', icon: Baby, tag: 'Supervised fun for children' },
];

const nowTime = () => new Date().toTimeString().slice(0, 5); // e.g. "18:42"
const isPast = (date, time) => new Date(`${date}T${time}`) <= new Date();

/* Book a slot for any amenity. Needs a guest account; staff are pointed to their desk. */
export function SlotBooking({ amenity, onClose }) {
  const { user } = useAuth(); const nav = useNavigate(); const { setActive } = useHotels();
  const [f, setF] = useState({ date: todayISO(), time: amenity.openTime > '10:00' ? amenity.openTime : '10:00', persons: 1 }); const [err, setErr] = useState(''); const [done, setDone] = useState(null); const [busy, setBusy] = useState(false);
  const [bill, setBill] = useState(null); const [paying, setPaying] = useState(false); const [paid, setPaid] = useState(false);
  // A guest without a room booking gets a separate amenities bill: find it and open the payment popup.
  const openPayment = async (d) => {
    const label = `${d.amenityName} (${d.persons}) · ${d.date} ${d.time}`;
    const list = await api.list('invoices');
    const inv = list.find((i) => i.kind === 'Amenities' && i.total > (i.paid || 0) && (i.items || []).some((x) => x.ref === d._id || x.label === label));
    if (!inv) return;
    setBill({ _id: inv._id, code: inv.number, total: inv.total, paid: inv.paid || 0, taxRate: 0, charges: [], discount: 0, guestEmail: inv.guestEmail });
    setPaying(true);
  };
  const minTime = f.date === todayISO() && nowTime() > amenity.openTime && nowTime() < amenity.closeTime ? nowTime() : amenity.openTime;
  const submit = async (e) => {
    e.preventDefault(); setErr('');
    if (!user) return nav('/login', { state: { next: `/hotel/${amenity.hotel}` } });
    if (user.role !== 'guest') return setErr('Staff book amenities for guests from the Receptionist panel.');
    if (isPast(f.date, f.time)) return setErr('This time has already passed. Please choose a later time or another date.');
    setBusy(true); try { setActive(amenity.hotel); const d = await api.create('amenity-bookings', { hotel: amenity.hotel, amenity: amenity._id, ...f }); setDone(d); if (d.amount > 0) await openPayment(d).catch(() => {}); } catch (x) { setErr(x.message); } setBusy(false);
  };
  if (paying && bill) return <PayModal booking={bill} onClose={() => setPaying(false)} onPaid={() => setPaid(true)} />;
  return (
    <Modal title={done ? 'Slot booked 🎉' : `Book · ${amenity.name}`} onClose={onClose}>
      {done ? <div className="stack" style={{ textAlign: 'center', gap: 8 }}><p className="display gold" style={{ fontSize: '2.6rem', lineHeight: 1 }}>{done.pass}</p><p>{done.date} at {done.time} · {done.persons} {done.persons > 1 ? 'people' : 'person'}</p><p className="muted">Show this pass at the entrance. A confirmation email was sent to {user.email}.</p>{bill && !paid && <button className="btn primary lux" onClick={() => setPaying(true)}>Pay now</button>}{!bill && done.amount > 0 && <p className="muted">{money(done.amount)} is on your bill. You can pay it from My bookings.</p>}<Link className="btn primary" to="/app/amenity-bookings">My amenity bookings</Link></div>
        : <form className="stack" style={{ gap: 14 }} onSubmit={submit}><p className="muted">Open {amenity.openTime} – {amenity.closeTime} · {amenity.price ? `${money(amenity.price)} per person` : 'No entry charge'} · up to {amenity.capacity} per slot</p>
          <div className="grid2"><Field label="Date"><input type="date" min={todayISO()} value={f.date} onChange={(e) => setF({ ...f, date: e.target.value })} required /></Field><Field label="Time"><input type="time" min={minTime} max={amenity.closeTime} value={f.time} onChange={(e) => setF({ ...f, time: e.target.value })} required /></Field></div>
          <Field label="People"><input type="number" min="1" max={amenity.capacity} value={f.persons} onChange={(e) => setF({ ...f, persons: +e.target.value })} /></Field>
          {err && <p className="err">{err}</p>}<button className="btn primary lg" disabled={busy}>{user ? (busy ? 'Booking…' : `Book ${amenity.price ? money(amenity.price * f.persons) : 'slot'}`) : 'Sign in to book'}</button></form>}
    </Modal>
  );
}

/* Landing-page amenity popup: pick a city + hotel, see real price/timings, then book. */
export function AmenityModal({ item, onClose }) {
  const { hotels } = useHotels(); const cities = [...new Set(hotels.map((h) => h.city))];
  const [city, setCity] = useState(cities[0] || ''); const list = hotels.filter((h) => h.city === city); const [hid, setHid] = useState(''); const [am, setAm] = useState(null); const [book, setBook] = useState(false);
  useEffect(() => { setHid(list[0]?._id || ''); }, [city, hotels.length]); // eslint-disable-line
  useEffect(() => { if (!hid) return; setAm(null); api.list('amenities', { hotel: hid, type: item.type }).then((r) => setAm(r[0] || false)); }, [hid, item.type]);
  const hotel = hotels.find((h) => h._id === hid);
  if (book && am) return <SlotBooking amenity={am} onClose={() => setBook(false)} />;
  return (
    <Modal wide title={item.name} onClose={onClose}>
      <div className="grid2" style={{ alignItems: 'start' }}>
        <div><div style={{ height: 250, borderRadius: 16, overflow: 'hidden' }}><Img src={amImg(item.type)} seed={item.name} kind={item.kind || 'city'} /></div>{GALLERY[item.type] && <div className="row" style={{ gap: 8, marginTop: 8 }}>{GALLERY[item.type].map((g) => <div key={g} style={{ flex: 1, height: 62, borderRadius: 10, overflow: 'hidden' }}><Img src={g} seed={g} /></div>)}</div>}</div>
        <div className="stack" style={{ gap: 12 }}>
          <div className="grid2"><Field label="City"><select value={city} onChange={(e) => setCity(e.target.value)}>{cities.map((c) => <option key={c}>{c}</option>)}</select></Field><Field label="Hotel"><select value={hid} onChange={(e) => setHid(e.target.value)}>{list.map((h) => <option key={h._id} value={h._id}>{h.name}</option>)}</select></Field></div>
          {am === null ? <p className="muted">Loading…</p> : !am ? <p className="muted">This hotel does not offer {item.name}.</p> : <>
            <p>{am.description}</p>
            <div className="row sp"><span className="muted">Timings</span><b>{am.openTime} – {am.closeTime}</b></div><div className="row sp"><span className="muted">Price</span><b className="gold">{am.price ? `${money(am.price)} / person` : 'Included · dining extra'}</b></div><div className="row sp"><span className="muted">Capacity per slot</span><b>{am.capacity}</b></div><p className="muted" style={{ fontSize: '.85rem' }}>{am.rules}</p>
            <div className="row wrap"><button className="btn primary lux" onClick={() => setBook(true)}>{['Restaurant', 'Cafe'].includes(item.type) ? 'Reserve a table' : 'Book a slot'}</button>{hotel && <Link className="btn" to={`/hotel/${hotel._id}`} onClick={onClose}>View hotel</Link>}</div></>}
        </div>
      </div>
    </Modal>
  );
}