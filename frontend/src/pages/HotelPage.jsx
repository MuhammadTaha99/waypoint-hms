import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { ArrowLeft, ArrowRight, BadgeCheck, Check, Images, MapPin, ShieldCheck, Star, Users, Wallet, CalendarCheck, ScrollText } from 'lucide-react';
import { api } from '../services/api.js';
import { useAuth } from '../context/AuthContext.jsx';
import { cyc, alt, Badge, Empty, Field, Img, Modal, Reveal, Score, billOf, Spinner, Stars, Tilt, addDays, dateFmt, dateTimeFmt, money, todayISO } from '../components/ui.jsx';
import { PayForm, payload } from '../components/Pay.jsx';
import { OfferStrip, PriceSummary } from '../components/Offers.jsx';
import { SlotBooking, amImg, AMENITIES } from '../components/Amenity.jsx';
import { label } from '../data/reviews.js';
import { ReviewSection } from '../components/Reviews.jsx';
import { PublicNav } from './Landing.jsx';
import AvailCal from '../components/AvailCal.jsx';
import Lightbox from '../components/Lightbox.jsx';
import Footer from '../components/Footer.jsx';

const SecHead = ({ eyebrow, title, sub, id }) => <Reveal from="left"><div id={id} className="sec-head"><p className="eyebrow">{eyebrow}</p><h2>{title}</h2>{sub && <p className="muted">{sub}</p>}<i className="sec-bar" /></div></Reveal>;
const NAVS = [['overview', 'Overview'], ['amenities', 'Amenities'], ['rooms', 'Rooms'], ['offers', 'Offers'], ['reviews', 'Reviews'], ['policy', 'Policy']];
const nights = (a, b) => (a && b ? Math.max(1, Math.round((new Date(b) - new Date(a)) / 864e5)) : 0);
export default function HotelPage() {
  const { id } = useParams(); const [sp] = useSearchParams(); const { user } = useAuth(); const nav = useNavigate();
  const [addons, setAddons] = useState({}); const [method, setMethod] = useState('Card'); const [pv, setPv] = useState({}); const [qt, setQt] = useState(null); const [ams, setAms] = useState([]); const [slot, setSlot] = useState(null); const [h, setH] = useState(null); const [pk, setPk] = useState([]); const [rooms, setRooms] = useState(null); const [err, setErr] = useState(''); const [pick, setPick] = useState(null); const [done, setDone] = useState(null); const [busy, setBusy] = useState(false); const [promo, setPromo] = useState(''); const [datesOk, setDatesOk] = useState(false); const [lb, setLb] = useState(null); const [calKey, setCalKey] = useState(0); // index of the photo open in the viewer
  const [guestLoc, setGuestLoc] = useState(null); const [locMsg, setLocMsg] = useState('');
  const shareMyLocation = () => {
    if (!navigator.geolocation) { setLocMsg('Location is not supported on this device.'); return; }
    setLocMsg('Getting your location…');
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => { setGuestLoc({ lat: coords.latitude, lng: coords.longitude, accuracy: coords.accuracy }); setLocMsg('Location added ✓'); },
      () => setLocMsg('Location not shared. You can still book.'),
      { enableHighAccuracy: true, timeout: 10000 }
    );
  };
  const [f, setF] = useState({ checkIn: sp.get('checkIn') || '', checkOut: sp.get('checkOut') || '', guests: +sp.get('guests') || 2, type: sp.get('type') || '' });
  useEffect(() => { window.scrollTo(0, 0); api.get('hotels', id).then(setH).catch((e) => setErr(e.message)); api.list('packages', { hotel: id }).then(setPk).catch(() => {}); api.list('amenities', { hotel: id }).then(setAms).catch(() => {}); }, [id]);
  const [act, setAct] = useState('overview'); const [bar, setBar] = useState(false); const [need, setNeed] = useState(false); const hasDates = !!(f.checkIn && f.checkOut); const [shown, setShown] = useState(false); // `shown` = the room list on screen was checked against dates
  const search = async (e) => { e?.preventDefault(); setErr(''); if (e && !hasDates) { setErr('Please choose your check-in and check-out dates, then press Check availability.'); return; } setRooms(null); setShown(hasDates); try { setRooms(await api.searchRooms({ hotel: id, ...f })); } catch (x) { setErr(x.message); setRooms([]); } };
  useEffect(() => { if (h) search(); }, [h]); // eslint-disable-line
  useEffect(() => { // highlight the section the guest is reading + show the floating booking bar after the top of the page
    if (!h) return undefined;
    const io = new IntersectionObserver((es) => es.forEach((e) => e.isIntersecting && setAct(e.target.id)), { rootMargin: '-35% 0px -55% 0px' });
    NAVS.forEach(([id]) => { const el = document.getElementById(id); el && io.observe(el); });
    const sc = () => { const df = document.getElementById('date-form'); const r = df?.getBoundingClientRect(); setBar(window.scrollY > 520 && !(r && r.top < window.innerHeight * .8 && r.bottom > 80)); };
    sc(); window.addEventListener('scroll', sc, { passive: true });
    return () => { io.disconnect(); window.removeEventListener('scroll', sc); };
  }, [h, rooms]);
  const types = useMemo(() => { const m = new Map(); (rooms || []).forEach((r) => { if (!m.has(r.type)) m.set(r.type, { ...r, left: 0 }); m.get(r.type).left++; }); return [...m.values()]; }, [rooms]);
  const askDates = (msg) => { setNeed(true); setTimeout(() => setNeed(false), 4000); setErr(msg || 'Please select your check-in and check-out dates first, then press Check availability and reserve your room.'); document.getElementById('date-form')?.scrollIntoView({ behavior: 'smooth', block: 'center' }); setTimeout(() => document.getElementById('f-checkin')?.focus({ preventScroll: true }), 500); };
  const reserve = (r) => { if (!hasDates) return askDates(); if (!shown) return askDates('You changed the dates. Press Check availability to refresh the rooms, then reserve.'); if (!user) return nav('/login', { state: { next: `/hotel/${id}?checkIn=${f.checkIn}&checkOut=${f.checkOut}&guests=${f.guests}` } }); setDatesOk(false); setPick(r); };
  const bookPackage = (p) => {
    const r = (rooms || []).find((x) => x.type === p.roomType);
    if (!hasDates) return askDates(); if (!shown) return askDates('You changed the dates. Press Check availability first, then book the package.');
    if (!r) { setErr(`No ${p.roomType} room is free for ${dateFmt(f.checkIn)} → ${dateFmt(f.checkOut)}. Change the dates above and press Check availability.`); document.getElementById('rooms')?.scrollIntoView({ behavior: 'smooth' }); return; }
    setErr(''); reserve(r);
  };
  const chosen = ams.filter((a) => addons[a._id] && a.price);
  const addonTotal = chosen.reduce((t, a) => t + a.price * f.guests, 0);
  const confirm = async () => {
    setBusy(true); setErr('');
    try {
      const r = await api.book({ hotel: id, room: pick._id, ...f, datesConfirmed: datesOk, guestLocation: guestLoc || undefined, addons: chosen.map((a) => ({ amenity: a._id, persons: f.guests })), promo: promo || undefined, method, card: { number: pv.number, expiry: pv.expiry, cvv: pv.cvv }, wallet: { number: pv.wallet } });
      setDone({ ...r, paid: r.payment, payErr: '' }); setCalKey((k) => k + 1);
    } catch (x) { setErr(x.message); if (!/card|declin|mobile|expiry|security|Easypaisa|JazzCash|pay/i.test(x.message)) { setPick(null); setCalKey((k) => k + 1); search(); } } setBusy(false);
  };
  if (!h) return <div className="pub" style={{ minHeight: '100vh' }}><PublicNav alwaysSolid />{err ? <p className="err" style={{ padding: 120 }}>{err}</p> : <div style={{ paddingTop: 200 }}><Spinner /></div>}</div>;
  const n = nights(f.checkIn, f.checkOut);
  const photos = [...new Set([h.image, ...(h.gallery || [])].filter(Boolean))]; const kind = h.city === 'Murree' ? 'hill' : 'city';
  return (
    <div className="pub" style={{ minHeight: '100vh' }}><PublicNav alwaysSolid />
      <motion.div className="sec" style={{ paddingTop: 110 }} initial={{ opacity: 0, y: 28 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: .6, ease: [.22, .8, .2, 1] }}>
        <Link to="/#hotels" className="muted row" style={{ gap: 6, marginBottom: 16 }}><ArrowLeft size={16} />All hotels</Link>
        <div className="gallery">{photos.slice(0, 5).map((src, i) => <motion.div key={i} role="button" tabIndex={0} aria-label={`Open photo ${i + 1} of ${photos.length}`} onClick={() => setLb(i)} onKeyDown={(e) => e.key === 'Enter' && setLb(i)} initial={{ opacity: 0, ...[{ x: -70 }, { y: -40 }, { x: 70 }, { y: 40 }, { x: 70 }][i % 5], scale: 1.04 }} animate={{ opacity: 1, x: 0, y: 0, scale: 1 }} transition={{ delay: .1 + i * .12, duration: .9, ease: [.16, 1, .3, 1] }}><Img src={src} seed={h.name + i} kind={kind} /></motion.div>)}
          <button className="gal-all" onClick={() => setLb(0)}><Images size={16} />Show all {photos.length} photos</button></div>
        <div id="overview" className="hp-head">
          <Reveal from="left"><div><p className="eyebrow">{'★'.repeat(h.stars)} · {h.city}</p><h1 className="hp-title">{h.name}</h1><p className="muted row" style={{ gap: 6 }}><MapPin size={15} />{h.address}</p>
            <div className="hp-chips"><span><CalendarCheck size={14} />Free cancellation</span><span><Wallet size={14} />Pay at the hotel</span><span><ShieldCheck size={14} />{h.taxRate}% tax, all shown upfront</span></div></div></Reveal>
          <Reveal from="right"><div className="card hp-score row" style={{ gap: 14 }}><Score r={h.rating} n={h.reviews} /><div style={{ lineHeight: 1.25 }}><b>{label(h.rating, h.reviews)}</b><div className="muted" style={{ fontSize: '.82rem' }}>{h.reviews ? `${h.reviews.toLocaleString()} verified review${h.reviews > 1 ? 's' : ''}` : 'No reviews yet'}</div></div></div></Reveal></div>
        <Reveal><p className="hp-desc">{h.description}</p></Reveal>
        <nav className="hp-nav" aria-label="Page sections">{NAVS.map(([id, l]) => <a key={id} href={`#${id}`} className={act === id ? 'on' : ''} onClick={(e) => { e.preventDefault(); document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' }); }}>{l}</a>)}</nav>
        <SecHead id="amenities" eyebrow="Experiences" title="Amenities & experiences" sub="Book a slot at the pool, gym, game zone and more. Passes are emailed instantly." />
        <div className="amgrid" style={{ marginBottom: 44 }}>{ams.map((a, i) => { const m = AMENITIES.find((x) => x.type === a.type); return <Reveal key={a._id} delay={(i % 3) * .1} from={cyc(i)}><Tilt max={7}><div className="amcard spot"><Img src={a.image || amImg(a.type)} seed={a.name} kind={m?.kind || 'city'} style={{ position: 'absolute', inset: 0 }} /><div className="ov">{m && <m.icon size={24} className="gold" />}<h3>{a.name}</h3><span className="muted" style={{ fontSize: '.85rem' }}>{a.openTime} – {a.closeTime} · {a.price ? `${money(a.price)} / person` : 'Dining extra'}</span>
          <div className="row" style={{ marginTop: 8 }}><button className="btn primary sm lux" onClick={() => setSlot(a)}>{['Restaurant', 'Cafe'].includes(a.type) ? 'Reserve' : 'Book slot'}</button>{['Restaurant', 'Cafe'].includes(a.type) && user?.role === 'guest' && <Link className="btn sm" to="/app/menu" onClick={() => localStorage.setItem('wp_hotel', id)}>Menu & order</Link>}</div></div></div></Tilt></Reveal>; })}</div>
        <SecHead id="rooms" eyebrow="Stay" title="Choose your room" sub="Pick your dates first, then reserve the room you like." />
        <form id="date-form" className={`search rsearch${need ? ' need-dates' : ''}`} style={{ marginTop: 0, marginBottom: 22 }} onSubmit={search}>
          <Field label="Check-in"><input id="f-checkin" type="date" required min={todayISO()} value={f.checkIn} onChange={(e) => { setShown(false); setF({ ...f, checkIn: e.target.value, checkOut: f.checkOut && f.checkOut <= e.target.value ? '' : f.checkOut }); }} /></Field><Field label="Check-out"><input type="date" required min={addDays(f.checkIn || todayISO(), 1)} value={f.checkOut} onChange={(e) => { setShown(false); setF({ ...f, checkOut: e.target.value }); }} /></Field><Field label="Guests"><input type="number" min="1" max="10" value={f.guests} onChange={(e) => setF({ ...f, guests: +e.target.value })} /></Field><Field label="Room type"><select value={f.type} onChange={(e) => setF({ ...f, type: e.target.value })}><option value="">Any type</option>{['Standard', 'Deluxe', 'Executive', 'Suite', 'Presidential Suite'].map((t) => <option key={t}>{t}</option>)}</select></Field><button className="btn primary lg lux">Check availability</button></form>
        <AvailCal hotel={id} type={f.type} guests={f.guests} checkIn={f.checkIn} checkOut={f.checkOut} refresh={calKey} onChange={(a, b) => { setShown(false); setErr(''); setF((x) => ({ ...x, checkIn: a, checkOut: b })); }} />
        {!shown && !err && <p className="muted" style={{ marginBottom: 12 }}>Choose your check-in and check-out dates above and press <b>Check availability</b> to see which rooms are free and to book.</p>}
        {err && <p className="err" style={{ marginBottom: 12 }}>{err}</p>}
        {rooms === null ? <Spinner /> : !types.length ? <div className="card"><Empty>{!hasDates ? 'No rooms are listed for this hotel yet.' : <>Not available: {f.type ? `no ${f.type} room` : 'no room'} is free at {h.name} for {dateFmt(f.checkIn)} → {dateFmt(f.checkOut)}{f.guests > 1 ? ` (${f.guests} guests)` : ''}. Please pick different dates{f.type ? ' or another room type' : ''}.</>}</Empty></div> : <div className="stack" style={{ gap: 14 }}>{types.map((r, i) => <Reveal key={r.type} delay={.05} from={alt(i)}><Tilt max={3}><div className="rt spot"><div className="im"><Img src={r.image} seed={r.type + h.name} kind="hill" /></div>
          <div><h3 style={{ fontFamily: 'var(--display)', fontSize: '1.7rem' }}>{r.type}</h3><p className="muted">{r.description}</p><p className="muted row" style={{ gap: 6, marginTop: 6 }}><Users size={14} />Sleeps {r.capacity}{shown && <> · <Badge>{r.left} left</Badge></>}</p></div>
          <div className="right"><b className="gold" style={{ fontSize: '1.5rem' }}>{money(r.price)}</b><div className="muted" style={{ fontSize: '.8rem' }}>per night · +{h.taxRate}% tax</div><button className="btn primary lux" style={{ marginTop: 10, padding: '11px 22px' }} onClick={() => reserve(r)}>Reserve <ArrowRight size={16} className="arr" /></button></div></div></Tilt></Reveal>)}</div>}

        <SecHead id="offers" eyebrow="Savings" title="Offers & discounts" /><OfferStrip hotel={id} />
        {pk.length > 0 && <><SecHead eyebrow="Bundles" title="Packages" /><div className="cols">{pk.filter((p) => p.active).map((p, i) => <Reveal key={p._id} from={cyc(i)}><div className="card spot"><Badge>{p.roomType}</Badge><h3 style={{ fontFamily: 'var(--display)', fontSize: '1.6rem', margin: '8px 0' }}>{p.name}</h3><p className="muted">{p.includes}</p><p style={{ marginTop: 10 }}><b className="gold">{money(p.price)}</b> <span className="muted">· valid till {dateFmt(p.validTill)}</span></p><button className="btn primary sm lux" style={{ marginTop: 12 }} onClick={() => bookPackage(p)}>Book this package</button></div></Reveal>)}</div></>}
        <SecHead id="reviews" eyebrow="Verified guests" title="Guest reviews" />
        <ReviewSection hotel={id} limit={12} />
        <Reveal><div id="policy" className="card hp-policy"><ScrollText size={22} className="gold" /><div><h3 className="h3">Hotel policy</h3><p className="muted">{h.policy}</p></div></div></Reveal>
      </motion.div>
      <AnimatePresence>{bar && !pick && !done && <motion.div className="hp-bar" initial={{ y: 90, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: 90, opacity: 0 }} transition={{ duration: .45, ease: [.16, 1, .3, 1] }}><div><small className="muted">{h.name}</small><div>From <b className="gold">{money(h.fromPrice)}</b> <span className="muted">/ night</span></div></div><button className="btn primary lux" onClick={() => document.getElementById(hasDates ? 'rooms' : 'date-form')?.scrollIntoView({ behavior: 'smooth', block: hasDates ? 'start' : 'center' })}>{hasDates ? 'Choose a room' : 'Pick your dates'} <ArrowRight size={16} /></button></motion.div>}</AnimatePresence>
      <Footer />
      <AnimatePresence>{lb !== null && <Lightbox photos={photos} start={lb} title={h.name} kind={kind} onClose={() => setLb(null)} />}</AnimatePresence>
      {slot && <SlotBooking amenity={slot} onClose={() => setSlot(null)} />}
      {pick && !done && <Modal title="Confirm your booking" onClose={() => { setPick(null); setAddons({}); }}>
        {user.role !== 'guest' ? <p>Staff accounts book through the <Link className="gold" to="/app/new-booking">reservation desk</Link>.</p> : <div className="stack" style={{ gap: 10 }}>
          <div className="row sp"><span className="muted">Hotel</span><b>{h.name}</b></div><div className="row sp"><span className="muted">Room</span><b>{pick.type}</b></div><div className="row sp"><span className="muted">Dates</span><b>{dateFmt(f.checkIn)} → {dateFmt(f.checkOut)} ({n} night{n > 1 ? 's' : ''})</b></div><div className="row sp"><span className="muted">Guests</span><b>{f.guests}</b></div>
          {ams.filter((a) => a.price).length > 0 && <><p className="muted" style={{ fontSize: '.78rem', letterSpacing: '.08em', textTransform: 'uppercase', marginTop: 6 }}>Add amenities to the same bill (per person, on arrival day)</p>
            <div className="stack" style={{ gap: 6 }}>{ams.filter((a) => a.price).map((a) => <label key={a._id} className="row sp" style={{ padding: '8px 10px', border: '1px solid var(--line)', borderRadius: 10, cursor: 'pointer' }}><span className="row" style={{ gap: 8 }}><input type="checkbox" style={{ width: 17 }} checked={!!addons[a._id]} onChange={(e) => setAddons({ ...addons, [a._id]: e.target.checked })} />{a.name}</span><span className="muted">{money(a.price)} × {f.guests}</span></label>)}</div></>}
          <p className="muted" style={{ fontSize: '.78rem', letterSpacing: '.08em', textTransform: 'uppercase', marginTop: 6 }}>{pick.type} availability: your dates are free</p>
          <AvailCal hotel={id} type={pick.type} guests={f.guests} checkIn={f.checkIn} checkOut={f.checkOut} refresh={calKey} />
          <PriceSummary hotel={id} room={pick._id} f={f} tax={h.taxRate} addons={chosen.map((a) => ({ amenity: a._id, persons: f.guests }))} onQuote={(q, code) => { setQt(q && !q.error ? q : null); setPromo(code && !q.error ? code : ''); }} />
          <p className="muted" style={{ fontSize: '.78rem', letterSpacing: '.08em', textTransform: 'uppercase', marginTop: 4 }}>Payment</p>
          <div className="card" style={{ padding: 12, fontSize: '.9rem' }}><div className="row sp"><span>Pay now ({qt?.advancePct || 15}% advance)</span><b className="gold">{qt ? money(qt.advance) : '—'}</b></div><div className="row sp"><span className="muted">Balance {100 - (qt?.advancePct || 15)}% (pay at the hotel / later)</span><b>{qt ? money(qt.total - qt.advance) : '—'}</b></div></div>
          <PayForm method={method} setMethod={setMethod} v={pv} setV={setPv} />
          {err && <p className="err">{err}</p>}
          <div className="row" style={{ gap: 10, alignItems: 'center', padding: '12px 14px', border: '1px solid var(--line)', borderRadius: 12 }}>
            <button type="button" className="btn" onClick={shareMyLocation} disabled={!!guestLoc}>📍 {guestLoc ? 'Location shared' : 'Share my location'}</button>
            <span className="muted" style={{ fontSize: '.85rem' }}>{locMsg || 'Optional — helps the hotel find you faster.'}</span>
          </div>
          <label className="row" style={{ gap: 10, alignItems: 'flex-start', padding: '12px 14px', border: `1px solid ${datesOk ? 'var(--gold)' : 'var(--line)'}`, borderRadius: 12, cursor: 'pointer' }}><input type="checkbox" style={{ width: 18, marginTop: 3 }} checked={datesOk} onChange={(e) => setDatesOk(e.target.checked)} /><span style={{ fontSize: '.92rem' }}>I have checked my dates: <b>check-in {dateFmt(f.checkIn)}</b> and <b>check-out {dateFmt(f.checkOut)}</b> ({n} night{n > 1 ? 's' : ''}, {f.guests} guest{f.guests > 1 ? 's' : ''}), and I want to book.</span></label>
          <p className="muted" style={{ fontSize: '.85rem' }}>A confirmation email with your full bill will be sent to {user.email}.</p><button className="btn primary lg" disabled={busy || !datesOk} onClick={confirm}>{busy ? 'Processing…' : !datesOk ? 'Confirm your dates to continue' : qt ? `Pay ${money(qt.advance)} & confirm` : 'Confirm & pay'}</button></div>}</Modal>}
      {done && <Modal title="You're booked! 🎉" onClose={() => { setDone(null); setPick(null); search(); }}><div className="stack" style={{ gap: 10, textAlign: 'center' }}><p className="display gold" style={{ fontSize: '3rem', lineHeight: 1 }}>{done.data.code}</p><p>{done.data.roomType} {done.data.roomNumber} · {h.name}</p><p className="muted">{dateFmt(done.data.checkIn)} → {dateFmt(done.data.checkOut)} · bill {money(billOf(done.data))}</p><p style={{ fontSize: '.9rem' }}>🕒 Booked on <b>{dateTimeFmt(done.data.createdAt || new Date())}</b></p><p>📧 Confirmation email sent to <b>{done.data.guestEmail}</b></p>{done.paid && <p style={{ color: 'var(--good)' }}>✔ Advance paid {money(done.paid.amount)} via {done.paid.method} · {done.paid.ref}<br /><span className="muted">Balance {money(billOf(done.data) - done.paid.amount)} to pay later</span></p>}{done.payErr && <p className="err">Booking saved, but payment failed: {done.payErr}. You can pay from My bookings.</p>}<Link className="btn primary" to="/app/my-bookings">View my bookings</Link></div></Modal>}
    </div>
  );
}
