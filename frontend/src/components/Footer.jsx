import { Link } from 'react-router-dom';
import { ArrowRight, ArrowUp, ArrowUpRight, BadgeCheck, Facebook, Headphones, Instagram, Mail, MapPin, Phone, ShieldCheck, Wallet, Youtube } from 'lucide-react';
import { useHotels } from '../context/HotelContext.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { Logo } from './Layout.jsx';
import { homeFor } from '../pages/panels.jsx';
import { money } from './ui.jsx';

/* Edit these with your real details. */
const CONTACT = { phone: '+92 21 111 000 000', email: 'concierge@waypointhotels.pk', address: 'Head office: Clifton, Karachi, Pakistan' };
const SOCIAL = [[Instagram, 'Instagram', '#'], [Facebook, 'Facebook', '#'], [Youtube, 'YouTube', '#']];
const DEVELOPER = { name: 'Muhammad Taha' };


export default function Footer() {
  const { hotels } = useHotels(); const { user } = useAuth();
  const cities = [...new Set(hotels.map((h) => h.city))].map((c) => { const l = hotels.filter((h) => h.city === c); return { c, n: l.length, from: Math.min(...l.map((h) => h.fromPrice || 0)) }; });
  const year = new Date().getFullYear();
  return (
    <footer className="wf">
      <div className="wf-cta">
        <div><p className="eyebrow" style={{ color: 'var(--champ)' }}>Your next stay</p><h2>Ready to stay somewhere <em>you will remember?</em></h2></div>
        <div className="row wrap" style={{ gap: 12 }}>
          <Link to="/#hotels" className="btn lg lux">Book a stay <ArrowRight size={18} className="arr" /></Link>
          {!user && <Link to="/register" className="btn lg wf-ghost">Create free account</Link>}
        </div>
      </div>

      <div className="wf-grid">
        <div className="wf-brand">
          <Logo />
          <p>{hotels.length || 28} handpicked luxury hotels across Pakistan, with pools, spas, fine dining and warm Pakistani hospitality.</p>
          <ul className="wf-trust"><li><BadgeCheck size={16} />Free cancellation</li><li><Wallet size={16} />Pay at the hotel</li><li><ShieldCheck size={16} />Verified stays</li></ul>
        </div>
        <div><h4>Destinations</h4><ul>{cities.map(({ c, n, from }) => <li key={c}><Link to={`/?city=${encodeURIComponent(c)}#hotels`}>{c}<span>{n} hotels · from {money(from)}</span></Link></li>)}</ul></div>
        <div><h4>Explore</h4><ul>
          <li><Link to="/#hotels">All hotels</Link></li><li><Link to="/#cities">Trending destinations</Link></li>
          <li><Link to="/#amenities">Amenities &amp; spa</Link></li><li><Link to="/#reviews">Guest reviews</Link></li>
        </ul></div>
        <div><h4>Your account</h4><ul>
          {user ? <><li><Link to={homeFor(user.role)}>My panel</Link></li>{user.role === 'guest' && <li><Link to="/app/my-bookings">My bookings</Link></li>}</>
            : <><li><Link to="/login">Sign in</Link></li><li><Link to="/register">Register</Link></li><li><Link to="/forgot-password">Forgot password</Link></li></>}
          <li><Link to="/login">Staff login</Link></li>
        </ul></div>
        <div><h4>24/7 concierge</h4><ul className="wf-contact">
          <li><Phone size={16} /><a href={`tel:${CONTACT.phone.replace(/\s/g, '')}`}>{CONTACT.phone}</a></li>
          <li><Mail size={16} /><a href={`mailto:${CONTACT.email}`}>{CONTACT.email}</a></li>
          <li><MapPin size={16} /><span>{CONTACT.address}</span></li>
          <li><Headphones size={16} /><span>Real people, day and night</span></li>
        </ul>
          <div className="wf-social">{SOCIAL.map(([I, l, href]) => <a key={l} href={href} aria-label={l} target="_blank" rel="noreferrer"><I size={18} /></a>)}</div>
        </div>
      </div>

      <div className="wf-bottom">
        <span>© {year} Waypoint Hotels. All rights reserved.</span>
      <div className="wf-sign" aria-label={`Built by ${DEVELOPER.name}`}>
  <span className="wf-sign-mono">{DEVELOPER.name.charAt(0)}</span>
  <span className="wf-sign-txt"><small>Project Created by</small><b>{DEVELOPER.name}</b></span>
</div>
        <span className="wf-cities">Karachi · Lahore · Islamabad · Murree · Multan</span>
        <button className="wf-top" onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })} aria-label="Back to top">Back to top <ArrowUp size={15} /></button>
      </div>
    </footer>
  );
}
