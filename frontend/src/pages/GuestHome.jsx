import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, BedDouble, CalendarCheck, ConciergeBell, Dumbbell, Search, Sparkles, UtensilsCrossed } from 'lucide-react';
import { api } from '../services/api.js';
import { useAuth } from '../context/AuthContext.jsx';
import { useHotels } from '../context/HotelContext.jsx';
import { OfferStrip } from '../components/Offers.jsx';
import { dateFmt, dateTimeFmt, money, todayISO } from '../components/ui.jsx';
import heroVideo from '../assets/video/guest-hero.mp4';
import heroPoster from '../assets/video/guest-hero.jpg';

/* Light, slow, premium background video. Muted + looping; paused for people who prefer reduced motion. */
function HeroVideo() {
  const ref = useRef(null); const [still, setStill] = useState(false);
  useEffect(() => {
    const mq = window.matchMedia?.('(prefers-reduced-motion: reduce)'); if (mq?.matches) { setStill(true); return; }
    const v = ref.current; v?.play?.().catch(() => setStill(true));
  }, []);
  return still
    ? <img className="gh-media" src={heroPoster} alt="" />
    : <video ref={ref} className="gh-media" src={heroVideo} poster={heroPoster} autoPlay muted loop playsInline preload="auto" aria-hidden="true" />;
}

const QUICK = [
  ['Book a room', 'Find your next stay', Search, '/#hotels', true], ['Amenities', 'Pool, gym, spa & more', Dumbbell, '/app/amenities'],
  ['Order food', 'Restaurant & café menu', UtensilsCrossed, '/app/menu'], ['Services', 'Housekeeping, laundry, transport', ConciergeBell, '/app/services'],
];

export default function GuestHome() {
  const { user } = useAuth(); const { active, byId } = useHotels(); const [next, setNext] = useState(null);
  useEffect(() => { api.list('bookings').then((r) => setNext(r.filter((b) => ['Confirmed', 'Checked-in'].includes(b.status) && b.checkOut >= todayISO()).sort((a, b) => a.checkIn.localeCompare(b.checkIn))[0] || false)).catch(() => setNext(false)); }, []);
  const first = (user.name || '').split(' ')[0]; const hr = new Date().getHours(); const greet = hr < 12 ? 'Good morning' : hr < 18 ? 'Good afternoon' : 'Good evening';
  return (
    <div className="stack" style={{ gap: 26 }}>
      <section className="gh" aria-label="Welcome">
        <HeroVideo />
        <div className="gh-veil" />
        <div className="gh-copy">
          <span className="gh-eyebrow"><Sparkles size={14} />Waypoint Hotels</span>
          <h1>{greet}, <em>{first}</em></h1>
          <p>Your stay, your way. Book a room, add amenities and pay once, with member offers applied for you.</p>
          <div className="row wrap" style={{ gap: 10 }}>
            <Link className="btn primary lg" to="/#hotels">Book a stay <ArrowRight size={17} /></Link>
            <Link className="btn lg gh-ghost" to="/app/my-bookings"><CalendarCheck size={17} />My bookings</Link>
          </div>
        </div>
      </section>

      <section className="grid4 gh-quick">
        {QUICK.map(([t, d, I, to]) => <Link key={t} to={to} className="gh-q"><I size={22} /><b>{t}</b><small>{d}</small></Link>)}
      </section>

      <section>
        <div className="row sp wrap" style={{ marginBottom: 10 }}><h2 style={{ fontSize: '1.8rem' }}>Offers for you</h2><span className="muted">Auto offers apply by themselves; codes go in at checkout.</span></div>
        <OfferStrip hotel={active} />
      </section>

      {next && <section className="card gh-next">
        <BedDouble size={26} className="gold" />
        <div style={{ flex: 1 }}><small className="muted">Your upcoming stay</small><h3 style={{ margin: '2px 0' }}><Link to={`/hotel/${next.hotel}`} className="hover-gold">{byId[next.hotel]?.name || 'Waypoint hotel'}</Link></h3><p className="muted">{next.roomType} {next.roomNumber} · {dateFmt(next.checkIn)} → {dateFmt(next.checkOut)} · Code <b>{next.code}</b></p>{next.createdAt && <p className="muted" style={{ fontSize: '.85rem' }}>🕒 Booked on {dateTimeFmt(next.createdAt)}</p>}</div>
        <Link className="btn" to="/app/my-bookings">View &amp; pay <ArrowRight size={15} /></Link>
      </section>}
    </div>
  );
}
