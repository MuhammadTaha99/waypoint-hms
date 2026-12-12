import { useEffect, useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import { Link } from 'react-router-dom';
import { ChefHat, Coffee, Minus, Plus, Search, ShoppingBag, Table2, UtensilsCrossed } from 'lucide-react';
import { api } from '../services/api.js';
import { useAuth } from '../context/AuthContext.jsx';
import { useHotels } from '../context/HotelContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import { Badge, Empty, Field, Img, Modal, Spinner, addDays, dateFmt, money, todayISO } from '../components/ui.jsx';
import { PageHead } from '../components/ResourcePage.jsx';
import { HotelCityPicker } from '../components/Pickers.jsx';
import { emailError, nameError, phoneError } from '../utils/validate.js';

/* admin picks a hotel; everyone else is locked to theirs */
export function useHotelPick() {
  const { user } = useAuth(); const { hotels, active } = useHotels(); const [h, setH] = useState('');
  const hotel = user.role === 'admin' ? (h || hotels[0]?._id || '') : user.hotel;
  const picker = user.role === 'admin' ? <select className="input" style={{ width: 'auto' }} value={hotel} onChange={(e) => setH(e.target.value)} aria-label="Hotel">{hotels.map((x) => <option key={x._id} value={x._id}>{x.name} · {x.city}</option>)}</select> : null;
  return { hotel: user.role === 'guest' ? active : hotel, picker };
}

const HK = ['clean', 'dirty', 'cleaning', 'inspected', 'maintenance', 'occupied'];
export function RoomBoard() {
  const { user } = useAuth(); const readOnly = user.role === 'manager'; const { hotel, picker } = useHotelPick(); const toast = useToast(); const [rooms, setRooms] = useState(null); const [sel, setSel] = useState(null); const [f, setF] = useState('');
  const load = () => api.list('rooms', { hotel }).then(setRooms);
  useEffect(() => { if (hotel) { setRooms(null); load(); } }, [hotel]); // eslint-disable-line
  const set = async (r, hk) => { try { await api.update('rooms', r._id, { hk }); toast(`Room ${r.number} marked ${hk}.`, 'good'); setSel(null); load(); } catch (e) { toast(e.message, 'bad'); } };
  const list = (rooms || []).filter((r) => !f || r.hk === f).sort((a, b) => a.number.localeCompare(b.number));
  const counts = Object.fromEntries(HK.map((k) => [k, (rooms || []).filter((r) => r.hk === k).length]));
  return (<>
    <PageHead title="Room status" sub={readOnly ? 'Overview of cleaning, vacant and occupied rooms. Housekeeping updates these.' : 'Cleaning, vacant and occupied rooms in real time. Click a room to update it.'}>{picker}</PageHead>
    <div className="row wrap" style={{ marginBottom: 16 }}><button className={`chip ${!f ? 'gold' : ''}`} onClick={() => setF('')}>All ({rooms?.length || 0})</button>{HK.map((k) => <button key={k} className="chip" style={f === k ? { borderColor: 'var(--gold)', color: 'var(--gold)' } : {}} onClick={() => setF(f === k ? '' : k)}>{k} ({counts[k]})</button>)}</div>
    {!rooms ? <Spinner /> : <div className="rooms">{list.map((r, i) => <motion.div key={r._id} className={`tile hk-${r.hk}`} initial={{ opacity: 0, scale: .9 }} animate={{ opacity: 1, scale: 1 }} transition={{ delay: i * .02 }} onClick={() => !readOnly && setSel(r)} role="button" tabIndex={0} onKeyDown={(e) => e.key === 'Enter' && !readOnly && setSel(r)}><b>{r.number}</b><div className="muted" style={{ fontSize: '.75rem' }}>{r.type}</div><div style={{ marginTop: 8 }}><Badge>{r.hk}</Badge></div></motion.div>)}</div>}
    {sel && <Modal title={`Room ${sel.number} · ${sel.type}`} onClose={() => setSel(null)}><p className="muted" style={{ marginBottom: 14 }}>Current: <Badge>{sel.hk}</Badge> · {sel.status}</p><div className="row wrap">{HK.map((k) => <button key={k} className={`btn ${sel.hk === k ? 'primary' : ''}`} onClick={() => set(sel, k)}>{k}</button>)}</div></Modal>}
  </>);
}

export function Calendar() {
  const { hotel, picker } = useHotelPick(); const [rooms, setRooms] = useState(null); const [bks, setBks] = useState([]); const t = todayISO(); const days = Array.from({ length: 14 }, (_, i) => addDays(t, i));
  useEffect(() => { if (!hotel) return; setRooms(null); Promise.all([api.list('rooms', { hotel }), api.list('bookings', { hotel })]).then(([r, b]) => { setRooms(r.sort((a, b2) => a.number.localeCompare(b2.number))); setBks(b.filter((x) => x.status !== 'Cancelled')); }); }, [hotel]);
  return (<>
    <PageHead title="Room availability calendar" sub="Next 14 days. Gold = reserved, green = in-house, empty = free.">{picker}</PageHead>
    {!rooms ? <Spinner /> : <div className="card" style={{ overflowX: 'auto' }}><div className="cal" style={{ gridTemplateColumns: `90px repeat(14,1fr)` }}>
      <div className="h rn">Room</div>{days.map((d) => <div key={d} className="h">{d.slice(8)}<br /><small>{new Date(d).toLocaleDateString('en', { weekday: 'short', timeZone: 'UTC' })}</small></div>)}
      {rooms.map((r) => [<div key={r._id} className="rn">{r.number}<small className="muted"> {r.type.split(' ')[0]}</small></div>, ...days.map((d) => { const b = bks.find((x) => x.room === r._id && x.checkIn <= d && x.checkOut > d); return <div key={r._id + d} className={b ? (b.status === 'Checked-in' ? 'in' : 'bk') : ''} title={b ? `${b.guestName} · ${b.code}` : 'Free'}>{b ? b.guestName.split(' ')[0].slice(0, 6) : ''}</div>; })])}
    </div></div>}
  </>);
}

export function NewBooking() {
  const { user } = useAuth(); const { hotel, picker } = useHotelPick(); const toast = useToast();
  const [f, setF] = useState({ guestName: '', guestEmail: '', guestPhone: '', checkIn: todayISO(), checkOut: addDays(todayISO(), 1), guests: 2, type: '' });
  const [rooms, setRooms] = useState(null); const [busy, setBusy] = useState(false); const [done, setDone] = useState(null); const [err, setErr] = useState('');
  const set = (k, v) => setF((s) => ({ ...s, [k]: v })); const types = ['Standard', 'Deluxe', 'Executive', 'Suite', 'Presidential Suite'];
  const [fe, setFe] = useState({});
  const validate = (needGuest) => { const e = {}; if (needGuest || f.guestName) e.guestName = nameError(f.guestName, 'Guest name'); e.guestEmail = emailError(f.guestEmail, false); e.guestPhone = phoneError(f.guestPhone); if (!f.checkIn || f.checkIn < todayISO()) e.checkIn = 'Check-in cannot be in the past.'; if (!f.checkOut || f.checkOut <= f.checkIn) e.checkOut = 'Check-out must be after check-in.'; if (!(Number(f.guests) >= 1 && Number(f.guests) <= 12)) e.guests = 'Guests must be between 1 and 12.'; const c = Object.fromEntries(Object.entries(e).filter(([, m]) => m)); setFe(c); return !Object.keys(c).length; };
  const search = async (e) => { e?.preventDefault(); setErr(''); if (!validate(false)) return; setBusy(true); try { setRooms(await api.searchRooms({ hotel, checkIn: f.checkIn, checkOut: f.checkOut, guests: f.guests, type: f.type })); } catch (x) { setErr(x.message); setRooms(null); } setBusy(false); };
  const book = async (room) => { if (!validate(true)) return setErr('Please fix the highlighted fields first.'); setBusy(true); setErr(''); try { const r = await api.book({ hotel, room: room._id, checkIn: f.checkIn, checkOut: f.checkOut, guests: f.guests, guestName: f.guestName.trim(), guestEmail: f.guestEmail.trim(), guestPhone: f.guestPhone.trim() }); setDone(r); toast('Booking created.', 'good'); } catch (x) { setErr(x.message); } setBusy(false); };
  if (done) return <><PageHead title="Booking confirmed" /><div className="card" style={{ maxWidth: 560 }}><h2 className="gold" style={{ fontSize: '2.4rem' }}>{done.data.code}</h2><p>{done.data.guestName} · {done.data.roomType} {done.data.roomNumber}</p><p className="muted">{dateFmt(done.data.checkIn)} to {dateFmt(done.data.checkOut)} · {money(done.data.total)}</p><p style={{ marginTop: 10 }}>{done.emailed ? '📧 A confirmation email was sent to the guest.' : 'No guest email was given, so no email was sent.'}</p><button className="btn primary" style={{ marginTop: 16 }} onClick={() => { setDone(null); setRooms(null); setF({ ...f, guestName: '', guestEmail: '', guestPhone: '' }); }}>New booking</button></div></>;
  return (<>
    <PageHead title="New reservation / walk-in" sub={user.role === 'admin' ? 'Choose the hotel, enter guest details and dates.' : 'Enter guest details and dates, then pick a room.'}>{picker}</PageHead>
    <div className="cols"><form noValidate className="card stack" style={{ gap: 14 }} onSubmit={search}>
      <div className="grid2"><Field label="Guest name" required error={fe.guestName}><input className={fe.guestName ? 'invalid' : ''} value={f.guestName} maxLength={60} onChange={(e) => set('guestName', e.target.value)} /></Field><Field label="Guest email (for confirmation)" error={fe.guestEmail}><input className={fe.guestEmail ? 'invalid' : ''} type="email" value={f.guestEmail} onChange={(e) => set('guestEmail', e.target.value)} /></Field></div>
      <div className="grid2"><Field label="Phone" error={fe.guestPhone} hint="Example: 0300 1234567"><input className={fe.guestPhone ? 'invalid' : ''} type="tel" value={f.guestPhone} onChange={(e) => set('guestPhone', e.target.value)} /></Field><Field label="Guests" required error={fe.guests}><input className={fe.guests ? 'invalid' : ''} type="number" min="1" max="12" value={f.guests} onChange={(e) => set('guests', +e.target.value)} /></Field></div>
      <div className="grid2"><Field label="Check-in" required error={fe.checkIn}><input className={fe.checkIn ? 'invalid' : ''} type="date" min={todayISO()} value={f.checkIn} onChange={(e) => set('checkIn', e.target.value)} /></Field><Field label="Check-out" required error={fe.checkOut}><input className={fe.checkOut ? 'invalid' : ''} type="date" min={addDays(f.checkIn, 1)} value={f.checkOut} onChange={(e) => set('checkOut', e.target.value)} /></Field></div>
      <Field label="Room type"><select value={f.type} onChange={(e) => set('type', e.target.value)}><option value="">Any type</option>{types.map((t) => <option key={t}>{t}</option>)}</select></Field>
      {err && <p className="err" role="alert">⚠ {err}</p>}<button className="btn primary" disabled={busy || !hotel}><Search size={16} />Search available rooms</button></form>
      <div className="stack" style={{ gap: 10 }}>{rooms === null ? <div className="card"><Empty>Search to see available rooms.</Empty></div> : !rooms.length ? <div className="card"><Empty>No rooms free for those dates.</Empty></div> : rooms.map((r) => <div key={r._id} className="card row sp"><div><b>{r.type} · {r.number}</b><div className="muted">Floor {r.floor} · sleeps {r.capacity}</div></div><div className="row"><b className="gold">{money(r.price)}</b><button className="btn primary sm" disabled={busy} onClick={() => book(r)}>Book</button></div></div>)}</div></div>
  </>);
}

/* Menu browse + cart for the Restaurant AND the Cafe of any hotel.
   Guests can pick any city / hotel / outlet. Staff take orders for their own hotel (admin picks one). */
const VENUES = [['All', 'All outlets', UtensilsCrossed], ['Restaurant', 'Restaurant', ChefHat], ['Cafe', 'Café', Coffee]];
const venueOf = (m) => m.venue || 'Restaurant';
export function MenuCart({ staff, onDone }) {
  const { hotel, picker } = useHotelPick(); const { byId } = useHotels(); const { user } = useAuth(); const toast = useToast(); const guest = user.role === 'guest';
  const [menu, setMenu] = useState(null); const [outlets, setOutlets] = useState([]); const [stay, setStay] = useState(null); const [cart, setCart] = useState({});
  const [g, setG] = useState({ guestName: '', roomNumber: '' }); const [errs, setErrs] = useState({}); const [busy, setBusy] = useState(false); const [cat, setCat] = useState('All'); const [venue, setVenue] = useState('All');
  useEffect(() => {
    if (!hotel) return; setMenu(null); setCart({}); setCat('All');
    api.list('menu', { hotel }).then(setMenu).catch(() => setMenu([]));
    api.list('amenities', { hotel }).then((a) => setOutlets(a.filter((x) => ['Restaurant', 'Cafe'].includes(x.type)))).catch(() => setOutlets([]));
  }, [hotel]);
  useEffect(() => { if (!guest || !hotel) return; api.list('bookings').then((b) => setStay(b.find((x) => x.hotel === hotel && x.status === 'Checked-in') || null)).catch(() => setStay(null)); }, [guest, hotel]);
  const inVenue = (menu || []).filter((m) => venue === 'All' || venueOf(m) === venue);
  const cats = ['All', ...new Set(inVenue.map((m) => m.category))]; const items = inVenue.filter((m) => cat === 'All' || m.category === cat);
  const lines = Object.entries(cart).filter(([, q]) => q > 0).map(([id, qty]) => ({ id, qty, ...(menu || []).find((m) => m._id === id) })).filter((l) => l.name); const total = lines.reduce((s, l) => s + l.qty * l.price, 0);
  const bump = (id, d) => setCart((c) => ({ ...c, [id]: Math.min(20, Math.max(0, (c[id] || 0) + d)) }));
  const count = (v) => (menu || []).filter((m) => v === 'All' || venueOf(m) === v).length; const outlet = (v) => outlets.find((o) => o.type === v);
  const place = async () => {
    const e = {}; if (staff) { if (!/^[A-Za-z0-9-]{1,10}$/.test(g.roomNumber.trim())) e.roomNumber = 'Enter a valid room number.'; if (g.guestName && nameError(g.guestName, 'Guest name')) e.guestName = nameError(g.guestName, 'Guest name'); }
    setErrs(e); if (Object.keys(e).length) return;
    setBusy(true); try { await api.create('orders', { hotel, items: lines.map((l) => ({ id: l.id, qty: l.qty })), ...(staff ? { guestName: g.guestName.trim(), roomNumber: g.roomNumber.trim() } : {}) }); toast(staff ? 'Order placed.' : stay ? 'Order placed. The kitchen has it, and it will be added to your room bill.' : 'Order placed. Please collect it at the venue and pay there.', 'good'); setCart({}); onDone?.(); } catch (x) { toast(x.message, 'bad'); } setBusy(false);
  };
  return (<>
    {!onDone && <PageHead title={staff ? 'Take a food order' : 'Restaurant & Cafe'} sub={guest ? 'Choose any hotel in Pakistan, then its restaurant or its cafe. Order to your room or reserve a table.' : 'Fresh from the kitchen, delivered to your room or served at your table.'}>{guest ? <HotelCityPicker /> : picker}{guest && <Link to="/app/tables" className="btn"><Table2 size={16} />Reserve a table</Link>}</PageHead>}
    {guest && byId[hotel] && <motion.div key={hotel} className="card vinfo" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}><div className="grow"><b className="display" style={{ fontSize: '1.4rem' }}>{byId[hotel].name}</b><div className="muted">{byId[hotel].area}, {byId[hotel].city}</div></div>
      {['Restaurant', 'Cafe'].map((v) => outlet(v) && <div key={v} className="row" style={{ gap: 8 }}>{v === 'Cafe' ? <Coffee size={18} className="gold" /> : <ChefHat size={18} className="gold" />}<div style={{ lineHeight: 1.25 }}><b>{v === 'Cafe' ? 'Café' : 'Restaurant'}</b><div className="muted" style={{ fontSize: '.78rem' }}>{outlet(v).openTime} – {outlet(v).closeTime}</div></div><Badge>{outlet(v).status}</Badge></div>)}</motion.div>}
    <div className="venues" role="tablist" aria-label="Outlet">{VENUES.map(([k, l, I]) => <button key={k} role="tab" aria-selected={venue === k} className={`venue ${venue === k ? 'on' : ''}`} onClick={() => { setVenue(k); setCat('All'); }}><I size={18} />{l} <small>{count(k)} items</small></button>)}</div>
    <div className="row wrap" style={{ marginBottom: 14 }}>{cats.map((c) => <button key={c} className="chip" style={cat === c ? { borderColor: 'var(--gold)', color: 'var(--gold)' } : {}} onClick={() => setCat(c)}>{c}</button>)}</div>
    {!menu ? <Spinner /> : !items.length ? <div className="card"><Empty>This outlet has no dishes listed right now.</Empty></div> : <div className="cols" style={{ gridTemplateColumns: 'minmax(0,2fr) minmax(300px,1fr)' }}>
      <div className="stack" style={{ gap: 10 }}>{items.map((m) => <div key={m._id} className="dish" style={m.available ? {} : { opacity: .5 }}><div className="im"><Img src={m.image} seed={m.name} kind="hill" /></div><div><b>{m.name}</b> <span className="badge">{m.category}</span> <span className="badge b-info">{venueOf(m) === 'Cafe' ? 'Café' : 'Restaurant'}</span><div className="muted" style={{ fontSize: '.85rem' }}>{m.description}</div><b className="gold">{money(m.price)}</b></div>
        {m.available ? <div className="qty"><button onClick={() => bump(m._id, -1)} aria-label={`Less ${m.name}`}><Minus size={14} /></button><b>{cart[m._id] || 0}</b><button onClick={() => bump(m._id, 1)} aria-label={`More ${m.name}`}><Plus size={14} /></button></div> : <Badge>Unavailable</Badge>}</div>)}</div>
      <div className="card cart" style={{ alignSelf: 'start' }}><h3 className="h3"><ShoppingBag size={17} className="gold" />Your order</h3>
        {!lines.length ? <Empty>Add dishes to start.</Empty> : <>{lines.map((l) => <div key={l.id} className="row sp" style={{ padding: '6px 0' }}><span>{l.qty} × {l.name}</span><span>{money(l.qty * l.price)}</span></div>)}<hr style={{ borderColor: 'var(--line)' }} /><div className="row sp"><b>Total</b><b className="gold">{money(total)}</b></div>
          {staff && <div className="grid2" style={{ marginTop: 12 }}><Field label="Guest" error={errs.guestName}><input className={errs.guestName ? 'invalid' : ''} value={g.guestName} maxLength={60} onChange={(e) => setG({ ...g, guestName: e.target.value })} /></Field><Field label="Room no." required error={errs.roomNumber}><input className={errs.roomNumber ? 'invalid' : ''} value={g.roomNumber} maxLength={10} onChange={(e) => setG({ ...g, roomNumber: e.target.value })} /></Field></div>}
          <p className="muted" style={{ fontSize: '.8rem', margin: '10px 0' }}>{staff ? 'Added to the room bill automatically when the guest is checked in.' : stay ? `You are checked in (room ${stay.roomNumber}). This order is added to your room bill.` : 'You are not checked in at this hotel, so your order is served at the venue and paid there.'}</p><button className="btn primary" style={{ width: '100%' }} disabled={busy} onClick={place}>{busy ? 'Placing…' : 'Place order'}</button></>}
      </div></div>}
  </>);
}
export function NewOrderButton({ onDone }) {
  const [open, setOpen] = useState(false);
  return <><button className="btn primary" onClick={() => setOpen(true)}><Plus size={16} />New order</button>{open && <Modal wide title="Take a food order" onClose={() => setOpen(false)}><MenuCart staff onDone={() => { setOpen(false); onDone?.(); }} /></Modal>}</>;
}

const MODS = [['Dashboard', 1, 1, 1, 1, 0], ['Users & roles / permissions', 1, 0, 0, 0, 0], ['Staff accounts', 1, 'view', 0, 0, 0], ['Hotels, room types, tax & policies', 1, 0, 0, 0, 0], ['Room inventory & pricing', 1, 1, 0, 0, 0], ['Reservations & check-in/out', 'all', 1, 1, 0, 'own'], ['Billing & invoices', 1, 1, 1, 0, 'own'], ['Approve discounts / refunds', 1, 1, 0, 0, 0], ['Reports, analytics & forecast', 1, 1, 0, 0, 0], ['Housekeeping tasks & room status', 0, 'view', 'view', 1, 0], ['Maintenance requests', 1, 1, 1, 1, 'report'], ['Amenities (pool, gym, game zone)', 'manage', 'reports', 'book for guest', 'cleaning', 'book'], ['Restaurant menu & food orders', 'manage', 'reports', 'orders', 'trays', 'order'], ['Activity logs, backup & system', 1, 0, 0, 0, 0]];
export function Permissions() {
  const cell = (v) => v === 1 ? <span className="gold">✔</span> : v === 0 ? <span className="muted">-</span> : <Badge>{String(v)}</Badge>;
  return (<><PageHead title="Permissions per role" sub="What each panel can do. Enforced on the server by role middleware (backend/routes/index.js)." />
    <div className="tablewrap"><table><thead><tr><th>Module</th>{['Admin', 'Manager', 'Receptionist', 'Housekeeping', 'Guest'].map((r) => <th key={r}>{r}</th>)}</tr></thead><tbody>{MODS.map(([m, ...v]) => <tr key={m}><td>{m}</td>{v.map((x, i) => <td key={i}>{cell(x)}</td>)}</tr>)}</tbody></table></div></>);
}
