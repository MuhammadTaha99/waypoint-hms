import { useEffect, useMemo, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { ArrowRight, BadgeCheck, CalendarCheck, Headphones, MapPin, Search, ShieldCheck, Tag, Quote, Wallet } from 'lucide-react';
import { api } from '../services/api.js';
import { useAuth } from '../context/AuthContext.jsx';
import { useHotels } from '../context/HotelContext.jsx';
import { Counter, Img, Magnetic, Reveal, cyc, Stars, Tilt, addDays, dateFmt, money, todayISO, Score } from '../components/ui.jsx';
import { Logo } from '../components/Layout.jsx';
import ThemeSwitch from '../components/ThemeSwitch.jsx';
import AutoRail from '../components/AutoRail.jsx';
import { AMENITIES, AmenityModal, amImg } from '../components/Amenity.jsx';
import { label } from '../data/reviews.js';
import { ReviewSection } from '../components/Reviews.jsx';
import { homeFor } from './panels.jsx';
import HeroPlaylist from '../components/HeroPlaylist.jsx';
import Footer from '../components/Footer.jsx';
import heroPoster from '../assets/video/landing-hero.jpg';

export function PublicNav({ alwaysSolid = false }) {
  const { user } = useAuth(); const [scrolled, setSolid] = useState(false); const solid = alwaysSolid || scrolled;
  useEffect(() => { if (alwaysSolid) return undefined; const f = () => setSolid(window.scrollY > 40); f(); window.addEventListener('scroll', f); return () => window.removeEventListener('scroll', f); }, [alwaysSolid]);
  return (<header className={`nav-pub ${solid ? 'solid' : ''}`}><Logo /><nav><Link className="l" to="/#cities">Destinations</Link><Link className="l" to="/#hotels">Hotels</Link><Link className="l" to="/#amenities">Amenities</Link><Link className="l" to="/#reviews">Reviews</Link><ThemeSwitch />
    {user ? <Link to={homeFor(user.role)} className="btn primary sm">My panel</Link> : <><Link to="/login" className="btn sm">Sign in</Link><Link to="/register" className="btn primary sm">Register</Link></>}</nav></header>);
}
const kindOf = (c) => (c === 'Murree' ? 'hill' : 'city');
const WHY = [[CalendarCheck, 'Free cancellation', 'Cancel up to 48 hours before arrival with no charge.'], [Wallet, 'Pay at the hotel', 'Book now, settle your bill at check-out. No card needed.'], [ShieldCheck, 'Verified stays', 'Every hotel is inspected and personally rated by our team.'], [Headphones, '24/7 concierge', 'Real people ready to help before, during and after your stay.']];

const HotelCard = ({ h, qs, left }) => <Tilt max={5}><Link to={`/hotel/${h._id}${qs}`} className={`hc${left === 0 ? ' na' : ''}`}><div className="im"><Img src={h.image} seed={h.name} kind={kindOf(h.city)} /><span className="tag">{'★'.repeat(h.stars)} · {h.city}</span>{left === 0 ? <span className="free na-badge">Not available for your dates</span> : <span className="free">{left > 0 ? `${left} room${left > 1 ? 's' : ''} available` : 'Free cancellation'}</span>}</div>
  <div className="bd"><div className="row sp" style={{ alignItems: 'flex-start' }}><h3>{h.name}</h3><Score r={h.rating} n={h.reviews} /></div>
    <p className="muted row" style={{ gap: 5 }}><MapPin size={14} />{h.area}, {h.city}</p>
    <p className="muted" style={{ fontSize: '.86rem', lineHeight: 1.45, minHeight: 38 }}>{h.tagline}</p>
    <div className="am">{['Pool', 'Gym', 'Restaurant', 'Cafe'].map((x) => <span key={x}>{x}</span>)}</div>
    <div className="foot2"><div><b style={{ fontSize: '.9rem' }}>{label(h.rating, h.reviews)}</b><div className="muted" style={{ fontSize: '.76rem' }}>{h.reviews ? `${h.reviews.toLocaleString()} verified review${h.reviews > 1 ? 's' : ''}` : 'No reviews yet'}</div></div>
      <div className="right"><div className="price"><small>from </small>{money(h.fromPrice)}</div><small className="muted" style={{ fontSize: '.7rem' }}>per night + taxes</small></div></div>
    <span className="go lux">{left === 0 ? 'Change dates' : 'View deal'}<ArrowRight size={16} className="arr" /></span></div></Link></Tilt>;

export default function Landing() {
  const { hotels, byId } = useHotels(); const nav = useNavigate(); const { hash, search } = useLocation();
  const [city, setCity] = useState(''); const [s, setS] = useState({ checkIn: '', checkOut: '', guests: '' }); const [q, setQ] = useState(''); const [amen, setAmen] = useState(null); const [deals, setDeals] = useState([]); const [avail, setAvail] = useState(null);
  useEffect(() => { if (hash) setTimeout(() => document.getElementById(hash.slice(1))?.scrollIntoView({ behavior: 'smooth' }), 80); else window.scrollTo(0, 0); }, [hash]);
  useEffect(() => { const c = new URLSearchParams(search).get('city'); if (c) setCity(c); }, [search]); // footer city links
  useEffect(() => { api.list('packages').then((p) => { const seen = new Set(); setDeals(p.filter((x) => x.active && !seen.has(x.hotel) && seen.add(x.hotel)).slice(0, 3)); }).catch(() => {}); }, []);
  const cities = useMemo(() => [...new Set(hotels.map((h) => h.city))].map((c) => ({ c, list: hotels.filter((h) => h.city === c) })), [hotels]);
  const top = useMemo(() => [...hotels].sort((a, b) => (b.reviews ? b.rating : -1) - (a.reviews ? a.rating : -1) || b.reviews - a.reviews), [hotels]);
  const availKey = `${s.checkIn}|${s.checkOut}|${s.guests}|${s.type || ''}`; const av = avail?.key === availKey ? avail.map : null; // results only count while the dates still match
  const list = hotels.filter((h) => (!city || h.city === city) && (!q || `${h.name} ${h.area} ${h.city}`.toLowerCase().includes(q.toLowerCase()))).sort((a, b) => (av ? (av[a._id] === 0) - (av[b._id] === 0) : 0)); // sold-out hotels go last
  const go = async (e) => {
    e.preventDefault(); nav('/#hotels'); setTimeout(() => document.getElementById('hotels')?.scrollIntoView({ behavior: 'smooth' }), 50);
    if (!s.checkIn || !s.checkOut) { setAvail(null); return; }
    const key = availKey;
    const res = await Promise.all(hotels.map((h) => api.searchRooms({ hotel: h._id, checkIn: s.checkIn, checkOut: s.checkOut, guests: s.guests || 1, ...(s.type ? { type: s.type } : {}) }).then((r) => [h._id, r.length]).catch(() => [h._id, undefined])));
    setAvail({ key, map: Object.fromEntries(res) });
  };
  const qs = (() => { const u = new URLSearchParams(); if (s.checkIn && s.checkOut) { u.set('checkIn', s.checkIn); u.set('checkOut', s.checkOut); } if (s.guests) u.set('guests', s.guests); if (s.type) u.set('type', s.type); const t = u.toString(); return t ? `?${t}` : ''; })();
  return (
    <div className="pub">
      <PublicNav />
      <section className="hero vid" style={{ '--hero-poster': `url(${heroPoster})` }}>
        <HeroPlaylist poster={heroPoster} /><div className="hero-shade" />
        <div className="hero-grid"><div>
          <motion.p className="eyebrow" initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }}>Handpicked hotels · Pakistan</motion.p>
          <motion.h1 initial={{ opacity: 0, y: 40 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: .15, duration: .9 }}>Stay somewhere<br />you will <em>remember</em></motion.h1>
          <motion.p className="muted" style={{ maxWidth: 480, margin: '18px 0 22px', fontSize: '1.08rem', lineHeight: 1.6 }} initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: .5 }}>{hotels.length} luxury hotels in Karachi, Lahore, Islamabad, Murree and Multan, with pools, gyms, restaurants, cafes and warm Pakistani hospitality.</motion.p>
          <div className="trust"><span><BadgeCheck size={17} />Free cancellation</span><span><Wallet size={17} />Pay at the hotel</span><span><Headphones size={17} />24/7 support</span></div></div></div>
        <motion.form className="search" onSubmit={go} initial={{ opacity: 0, y: 40 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: .7, duration: .8 }}>
          <div className="field"><label>Destination</label><select value={city} onChange={(e) => setCity(e.target.value)}><option value="">All cities</option>{cities.map(({ c }) => <option key={c}>{c}</option>)}</select></div>
          <div className="field"><label>Check-in</label><input type="date" min={todayISO()} value={s.checkIn} onChange={(e) => setS({ ...s, checkIn: e.target.value, checkOut: s.checkOut && s.checkOut <= e.target.value ? '' : s.checkOut })} /></div>
          <div className="field"><label>Check-out</label><input type="date" min={s.checkIn ? addDays(s.checkIn, 1) : todayISO()} value={s.checkOut} onChange={(e) => setS({ ...s, checkOut: e.target.value })} /></div>
          <div className="field"><label>Guests</label><input type="number" min="1" max="10" placeholder="Add guests" value={s.guests} onChange={(e) => setS({ ...s, guests: e.target.value === '' ? '' : +e.target.value })} /></div>
          <div className="field"><label>Room type</label><select value={s.type || ''} onChange={(e) => setS({ ...s, type: e.target.value })}><option value="">Any type</option>{['Standard', 'Deluxe', 'Executive', 'Suite', 'Presidential Suite'].map((t) => <option key={t}>{t}</option>)}</select></div>
          <Magnetic><button className="btn primary lg"><Search size={18} />Search</button></Magnetic>
        </motion.form>
      </section>

      <section className="sec" id="cities"><Reveal><p className="eyebrow">Trending destinations</p><h2>Popular with travellers from Pakistan</h2></Reveal>
        <div className="trend">{cities.map(({ c, list: l }, i) => <Reveal key={c} delay={(i % 3) * .1} from={cyc(i)}><Tilt className={`city spot ${city === c ? 'on' : ''}`} onClick={() => { setCity(city === c ? '' : c); document.getElementById('hotels')?.scrollIntoView({ behavior: 'smooth' }); }}><Img src={l[0].image} seed={c} kind={kindOf(c)} style={{ position: 'absolute', inset: 0 }} /><div className="ov"><h3>{c}</h3><span className="muted" style={{ fontSize: '.85rem' }}>{l.length} hotels · from {money(Math.min(...l.map((h) => h.fromPrice)))}</span></div></Tilt></Reveal>)}</div></section>

      <section className="sec" style={{ paddingTop: 20 }}><Reveal><p className="eyebrow">Guests love these</p><h2>Top-rated hotels</h2></Reveal><AutoRail>{top.slice(0, 10).map((h) => <HotelCard key={h._id} h={h} qs={qs} />)}</AutoRail></section>

      {deals.length > 0 && <section className="sec" style={{ paddingTop: 20 }}><Reveal><p className="eyebrow">Offers</p><h2>Packages worth booking</h2><p className="lead">Room plus experiences, bundled for less fuss.</p></Reveal>
        <div className="cols" style={{ marginTop: 26 }}>{deals.map((d, i) => <Reveal key={d._id} delay={(i % 3) * .1} from={cyc(i)}><Tilt max={6}><Link to={`/hotel/${d.hotel}`} className="deal spot"><span className="off"><Tag size={12} style={{ verticalAlign: -2 }} /> Package deal</span><h3 className="display" style={{ fontSize: '1.9rem' }}>{d.name}</h3><p className="muted">{byId[d.hotel]?.name} · {byId[d.hotel]?.city}</p><p style={{ margin: '8px 0' }}>{d.includes}</p><p><b className="gold" style={{ fontSize: '1.3rem' }}>{money(d.price)}</b> <span className="muted">· till {dateFmt(d.validTill)}</span></p></Link></Tilt></Reveal>)}</div></section>}

      <section className="sec" id="hotels"><Reveal><div className="row sp wrap"><div><p className="eyebrow">Our collection</p><h2>{city ? `Hotels in ${city}` : 'All hotels'}</h2></div>
        <div className="row wrap"><div style={{ position: 'relative' }}><Search size={16} style={{ position: 'absolute', left: 12, top: 12, color: 'var(--muted)' }} /><input className="input" style={{ paddingLeft: 36, width: 240 }} placeholder="Search hotel or area" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search hotels" /></div>{city && <button className="btn" onClick={() => setCity('')}>Show all cities</button>}</div></div></Reveal>
        {av && (() => { const open = list.filter((h) => av[h._id] !== 0).length; return <p className={open ? 'muted' : 'err'} style={{ margin: '14px 0 0' }}>{open ? `${open} of ${list.length} hotels have rooms for ${dateFmt(s.checkIn)} → ${dateFmt(s.checkOut)}.` : `Not available: no hotel has a free room for ${dateFmt(s.checkIn)} → ${dateFmt(s.checkOut)}. Please try different dates.`}</p>; })()}
        <div className="hotels">{list.map((h, i) => <Reveal key={h._id} delay={(i % 3) * .1} from={cyc(i)}><HotelCard h={h} qs={qs} left={av ? av[h._id] : undefined} /></Reveal>)}</div>{!list.length && <p className="muted" style={{ marginTop: 30 }}>No hotels match your search.</p>}</section>

      <section className="sec" id="amenities"><Reveal><p className="eyebrow">Hotel amenities</p><h2>Everything you need, under one roof</h2><p className="lead">Tap any amenity to see timings and prices at your hotel and book a slot.</p></Reveal>
        <div className="amgrid">{AMENITIES.map((a, i) => <Reveal key={a.type} delay={(i % 3) * .1} from={cyc(i)}><Tilt max={8}><div className="amcard spot" role="button" tabIndex={0} onClick={() => setAmen(a)} onKeyDown={(e) => e.key === 'Enter' && setAmen(a)}><Img src={amImg(a.type)} seed={a.name} kind={a.kind || 'city'} style={{ position: 'absolute', inset: 0 }} /><div className="ov"><a.icon size={26} className="gold" /><h3>{a.name}</h3><span className="muted">{a.tag}</span><span className="gold row" style={{ gap: 6, marginTop: 6, fontWeight: 700 }}>Explore & book <ArrowRight size={15} /></span></div></div></Tilt></Reveal>)}</div></section>

      <section className="sec" id="reviews"><Reveal><p className="eyebrow">Guest reviews</p><h2>Honest reviews from guests who stayed</h2><p className="muted" style={{ maxWidth: 620 }}>Every review here is written by a guest after check-out. No sample or paid reviews.</p></Reveal>
        <ReviewSection limit={6} emptyText="No reviews yet. They appear here as soon as our guests check out and share how their stay was." /></section>

      <section className="sec" style={{ paddingTop: 20 }}><div className="why">{WHY.map(([I, t, d], i) => <Reveal key={t} delay={(i % 4) * .08} from={['left', 'up', 'up', 'right'][i % 4]}><div className="card spot" style={{ height: '100%' }}><I size={28} /><h3 style={{ fontFamily: 'var(--display)', fontSize: '1.35rem', marginBottom: 6 }}>{t}</h3><p className="muted">{d}</p></div></Reveal>)}</div></section>
      <Footer />
      {amen && <AmenityModal item={amen} onClose={() => setAmen(null)} />}
    </div>
  );
}
