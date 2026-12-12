import { useEffect, useRef, useState } from 'react';
import { NavLink, Outlet, Link, useLocation } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { Bell, ChevronDown, Globe, LogOut, Mail, Menu, UserRound, X } from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';
import { useHotels } from '../context/HotelContext.jsx';
import { api, DEMO } from '../services/api.js';
import { outbox } from '../demo/mock.js';
import { Modal } from './ui.jsx';
import { LogoMark } from './Brand.jsx';
import Chat from './Chat.jsx';
import { Avatar } from './Avatar.jsx';
import ThemeSwitch from './ThemeSwitch.jsx';
import { ReviewPrompt } from './Reviews.jsx';

export function Logo({ small }) { return <Link to="/" className="logo" aria-label="Waypoint Hotels home"><i><LogoMark size={small ? 32 : 40} /></i><span>WAYPOINT{!small && <small>HOTELS</small>}</span></Link>; }

export function DemoInbox() {
  const [open, setOpen] = useState(false); const [n, setN] = useState(0); const [flash, setFlash] = useState(null);
  useEffect(() => { const f = (e) => { setN((x) => x + 1); setFlash(e.detail); setTimeout(() => setFlash(null), 3500); }; window.addEventListener('wp-mail', f); return () => window.removeEventListener('wp-mail', f); }, []);
  if (!DEMO) return null;
  return (<div className="inbox">
    <AnimatePresence>{flash && <motion.div className="toast good" initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} style={{ marginBottom: 10 }}>📧 Email sent to <b>{flash.to}</b><br /><small className="muted">{flash.subject}</small></motion.div>}</AnimatePresence>
    <button className="btn" onClick={() => setOpen(true)}><Mail size={16} />Demo email inbox {n > 0 && <span className="badge b-gold">{n}</span>}</button>
    {open && <Modal wide title="Demo email inbox" onClose={() => setOpen(false)}><p className="muted" style={{ marginBottom: 12 }}>In the real app these go out through your SMTP account. Here they are only simulated.</p>{!outbox.length ? <p className="muted">No emails yet. Try booking a room or using "Forgot password".</p> : outbox.map((m) => <div key={m.id} className="card" style={{ marginBottom: 10 }}><b>{m.subject}</b><div className="muted">To: {m.to}</div>{m.lines.map((l, i) => l.startsWith('RESET_LINK:') ? <p key={i}><Link className="btn sm primary" style={{ marginTop: 8 }} to={l.slice(11)} onClick={() => setOpen(false)}>Open reset link</Link></p> : <p key={i}>{l}</p>)}</div>)}</Modal>}
  </div>);
}

export default function PanelLayout({ nav }) {
  const { user, logout } = useAuth(); const { hotels, byId } = useHotels(); const { pathname } = useLocation(); const [drawer, setDrawer] = useState(false); const [menu, setMenu] = useState(false); const [unread, setUnread] = useState(0);
  useEffect(() => { setDrawer(false); setMenu(false); }, [pathname]);
  const menuRef = useRef(null);
  useEffect(() => { if (!menu) return undefined; const f = (e) => { if (!menuRef.current?.contains(e.target)) setMenu(false); }; const k = (e) => e.key === 'Escape' && setMenu(false); document.addEventListener('mousedown', f); document.addEventListener('keydown', k); return () => { document.removeEventListener('mousedown', f); document.removeEventListener('keydown', k); }; }, [menu]);
  useEffect(() => { const f = () => api.list('notifications').then((r) => setUnread(r.filter((x) => !x.read).length)).catch(() => {}); f(); const t = setInterval(f, 30000); window.addEventListener('wp-notif', f); return () => { clearInterval(t); window.removeEventListener('wp-notif', f); }; }, [pathname]);
  const label = { admin: 'Admin Panel', manager: 'Manager Panel', receptionist: 'Reception Panel', housekeeping: 'Housekeeping Panel', guest: 'Guest Panel' }[user.role];
  return (
    <div className="app">
      <aside className={`side ${drawer ? 'open' : ''}`}><div className="row sp"><Logo /><button className="btn sm ghost menu-btn" onClick={() => setDrawer(false)} aria-label="Close menu"><X size={18} /></button></div>
        <div className="muted" style={{ padding: '0 12px 10px', fontSize: '.72rem', letterSpacing: '.2em', textTransform: 'uppercase' }}>{label}</div>
        <Link to="/app/profile" className="userchip" aria-label="Open my profile"><Avatar user={user} size={40} ring /><div style={{ minWidth: 0 }}><b>{user.name}</b><small>{user.role}</small></div></Link>
        <nav className="nav">{nav.map(({ path, label: l, icon: I, amen }, i) => <div key={path}>{amen && !nav[i - 1]?.amen && <div className="nav-grp">Amenities & restaurant</div>}{!amen && nav[i - 1]?.amen && <div className="nav-grp">General</div>}<NavLink to={`/app/${path}`} className={({ isActive }) => (isActive ? 'on' : '')}><I size={18} />{l}</NavLink></div>)}</nav></aside>
      <div className="main">
        <header className="top"><button className="btn sm menu-btn" onClick={() => setDrawer(true)} aria-label="Open menu"><Menu size={18} /></button>
          <div className="grow muted">{user.role === 'admin' ? `${hotels.length} hotels across Pakistan` : byId[user.hotel]?.name ? `${byId[user.hotel].name} · ${byId[user.hotel].city}` : 'Welcome back'}</div>
          <ThemeSwitch /><Link to="/" className="btn sm"><Globe size={15} />Website</Link>
          <Link to="/app/notifications" className="btn sm" aria-label="Notifications" style={{ position: 'relative' }}><Bell size={16} />{unread > 0 && <span className="badge b-bad" style={{ position: 'absolute', top: -7, right: -7 }}>{unread}</span>}</Link>
          <div style={{ position: 'relative' }} ref={menuRef}><button className="row btn ghost" onClick={() => setMenu(!menu)} style={{ padding: 4 }} aria-haspopup="menu" aria-expanded={menu} aria-label="Account menu"><Avatar user={user} /><ChevronDown size={14} /></button>
            <AnimatePresence>{menu && <motion.div className="pop" role="menu" initial={{ opacity: 0, y: -8, scale: .97 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: -8 }} transition={{ duration: .18 }}><div className="row" style={{ padding: '8px 12px' }}><Avatar user={user} size={42} ring /><div><b>{user.name}</b><div className="muted" style={{ fontSize: '.8rem' }}>{user.email}</div></div></div><Link to="/app/profile" onClick={() => setMenu(false)}><UserRound size={15} />Profile, photo & password</Link><button onClick={logout}><LogOut size={15} />Sign out</button></motion.div>}</AnimatePresence></div>
        </header>
        <main className="content"><motion.div key={pathname} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: .3 }}><Outlet /></motion.div></main>
      </div>
      {user.role === 'guest' && <ReviewPrompt />}
      {user.role === 'guest' && <Chat />}
    </div>
  );
}