import { useEffect, useRef, useState } from 'react';
import { animate, motion, useInView, useMotionValue, useSpring, useTransform } from 'framer-motion';
import { X } from 'lucide-react';

const LOCAL = import.meta.glob('../assets/images/*.jpg', { eager: true, query: '?url', import: 'default' });
export const resolveImg = (s) => (typeof s === 'string' && s.startsWith('local:') ? LOCAL[`../assets/images/${s.slice(6)}.jpg`] : s);
export const extrasOf = (b) => (b.charges || []).reduce((s, c) => s + (c.amount || 0), 0);
export const billOf = (b) => Math.round((b.total || 0) + (extrasOf(b) - (b.discount || 0)) * (1 + (b.taxRate ?? 16) / 100));
export const money = (n) => 'Rs ' + Number(n || 0).toLocaleString('en-PK');
export const timeFmt = (s) => (s ? new Date(s).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', hour12: true }).toUpperCase() : '');
export const dateTimeFmt = (s) => (s ? `${new Date(s).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' })} · ${new Date(s).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', hour12: true }).toUpperCase()}` : '');
export const dateFmt = (s) => (s ? new Date(s).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' }) : '');
export const todayISO = () => new Date().toISOString().slice(0, 10);
export const addDays = (iso, n) => { const d = new Date(iso + 'T00:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
const hash = (s) => { let h = 7; for (const c of String(s)) h = (h * 31 + c.charCodeAt(0)) >>> 0; return h; };

/* Procedural hotel scene: used when a photo cannot load (offline / blocked), so the UI never looks broken. */
export function Scene({ seed = 'x', kind = 'city' }) {
  const h = hash(seed); const hue = 205 + (h % 60); const sun = 20 + (h % 50); const id = 'g' + h;
  const towers = Array.from({ length: 9 }, (_, i) => ({ x: 20 + i * 42 + ((h >>> i) % 12), w: 28 + ((h >>> (i + 2)) % 24), hh: 70 + ((h >>> (i + 1)) % 90) }));
  const mount = kind === 'hill'; const water = kind === 'water';
  return (
    <svg viewBox="0 0 400 260" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      <defs><linearGradient id={id} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor={`hsl(${hue},45%,14%)`} /><stop offset=".55" stopColor={`hsl(${hue + 35},50%,32%)`} /><stop offset="1" stopColor="hsl(28,75%,62%)" /></linearGradient></defs>
      <rect width="400" height="260" fill={`url(#${id})`} /><circle cx={80 + (h % 240)} cy={sun + 60} r="26" fill="#f5dca0" opacity=".85" />
      {water ? <>{[0, 1, 2, 3].map((i) => <path key={i} d={`M0 ${150 + i * 28} Q50 ${130 + i * 28} 100 ${150 + i * 28} T200 ${150 + i * 28} T300 ${150 + i * 28} T400 ${150 + i * 28} V260 H0Z`} fill={`hsl(${hue + 10},60%,${34 - i * 6}%)`} opacity=".85" />)}</>
        : mount ? <><path d="M0 200 L90 110 L160 175 L240 90 L330 180 L400 130 V260 H0Z" fill="#101a2c" opacity=".9" /><path d="M0 225 L110 160 L200 215 L300 150 L400 210 V260 H0Z" fill="#0a1220" /></>
        : <><path d="M0 230 Q100 215 200 228 T400 222 V260 H0Z" fill="#0a1220" />{towers.map((t, i) => <g key={i}><rect x={t.x} y={235 - t.hh} width={t.w} height={t.hh} fill="#0c1424" />{Array.from({ length: 6 }, (_, k) => <rect key={k} x={t.x + 5 + (k % 2) * 11} y={245 - t.hh + Math.floor(k / 2) * 18} width="5" height="7" fill="#f5dca0" opacity={(h >>> (i + k)) % 3 ? .75 : .15} />)}</g>)}</>}
    </svg>
  );
}
export function Img({ src, alt = '', seed, kind, className = '', style }) {
  const [bad, setBad] = useState(!src); useEffect(() => setBad(!src), [src]);
  return (
    <div className={`imgw ${className}`} style={style}>
      {bad ? <Scene seed={seed || alt} kind={kind} /> : <img src={resolveImg(src)} alt={alt} loading="lazy" onError={() => setBad(true)} />}
    </div>
  );
}

export const TONE = { good: ['available', 'clean', 'completed', 'resolved', 'paid', 'delivered', 'active', 'open', 'checked-out', 'confirmed', 'inspected', 'used', 'approved', 'seated'], warn: ['pending', 'dirty', 'cleaning', 'partial', 'preparing', 'in progress', 'in-progress', 'placed', 'medium', 'unpaid', 'maintenance'], bad: ['cancelled', 'inactive', 'out of service', 'high', 'rejected', 'closed'], info: ['occupied', 'checked-in', 'reserved', 'low'] };
export function Badge({ children }) {
  const k = String(children ?? '').toLowerCase(); const t = Object.keys(TONE).find((x) => TONE[x].includes(k));
  return <span className={`badge ${t ? 'b-' + t : ''}`}>{String(children ?? '-')}</span>;
}
export const Spinner = () => <div className="spinner" role="status" aria-label="Loading" />;
export const Empty = ({ children = 'Nothing here yet.' }) => <div className="empty">{children}</div>;

export function Modal({ title, onClose, children, wide }) {
  useEffect(() => { const k = (e) => e.key === 'Escape' && onClose(); window.addEventListener('keydown', k); return () => window.removeEventListener('keydown', k); }, [onClose]);
  return (
    <motion.div className="overlay" initial={{ opacity: 0 }} animate={{ opacity: 1 }} onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <motion.div className={`modal ${wide ? 'wide' : ''}`} initial={{ opacity: 0, y: 24, scale: .96 }} animate={{ opacity: 1, y: 0, scale: 1 }} transition={{ type: 'spring', damping: 24, stiffness: 300 }} role="dialog" aria-modal="true">
        <div className="row sp"><h3>{title}</h3><button className="btn sm ghost" onClick={onClose} aria-label="Close"><X size={18} /></button></div>
        {children}
      </motion.div>
    </motion.div>
  );
}

export function Counter({ value = 0, format = (v) => Math.round(v).toLocaleString('en-PK') }) {
  const ref = useRef(null);
  useEffect(() => { const c = animate(0, Number(value) || 0, { duration: 1.1, ease: 'easeOut', onUpdate: (v) => ref.current && (ref.current.textContent = format(v)) }); return () => c.stop(); }, [value]); // eslint-disable-line
  return <span ref={ref}>{format(0)}</span>;
}
export function StatCard({ icon: Icon, label, value, format, i = 0 }) {
  return (
    <motion.div className="card spot stat" initial={{ opacity: 0, y: 18 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * .05 }} whileHover={{ y: -4 }}>
      <div className="ic">{Icon && <Icon size={19} />}</div><b><Counter value={value} format={format} /></b><span>{label}</span>
    </motion.div>
  );
}

/* Scroll reveal: cards glide in as they enter the screen, from the left, the right or from below.
   `from` = 'up' | 'left' | 'right' | 'zoom'. Use cyc(i) to rotate left -> up -> right across a grid row. */
export const cyc = (i) => ['left', 'up', 'right'][i % 3];
export const alt = (i) => (i % 2 ? 'right' : 'left');
const OFF = { up: { y: 46 }, left: { x: -90 }, right: { x: 90 }, zoom: { scale: .88 } };
export function Reveal({ children, delay = 0, y, from = 'up', className }) {
  const ref = useRef(null); const seen = useInView(ref, { once: false, margin: '0px 0px -8% 0px' }); // not once: the card animates in again every time it scrolls into view
  const reduce = typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  const off = y != null && from === 'up' ? { y } : OFF[from] || OFF.up;
  return <motion.div ref={ref} className={className} initial={reduce ? false : { opacity: 0, scale: .97, ...off }} animate={seen || reduce ? { opacity: 1, x: 0, y: 0, scale: 1 } : {}} transition={seen ? { duration: .9, delay, ease: [.16, 1, .3, 1] } : { duration: .25 }}>{children}</motion.div>;
}

/* Layout wrappers kept for API compatibility (no motion effects) */
/* 3D tilt: the card leans toward the pointer and a soft light follows it. Off on touch screens and with "reduce motion". */
export function Tilt({ children, className = '', max = 6, style, ...rest }) {
  const ref = useRef(null);
  const ok = () => typeof window !== 'undefined' && window.matchMedia?.('(hover: hover) and (pointer: fine)').matches && !window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const move = (e) => {
    const el = ref.current; if (!el || !ok()) return; const b = el.getBoundingClientRect();
    const px = (e.clientX - b.left) / b.width, py = (e.clientY - b.top) / b.height;
    el.style.setProperty('--ry', `${((px - .5) * 2 * max).toFixed(2)}deg`); el.style.setProperty('--rx', `${(-(py - .5) * 2 * max).toFixed(2)}deg`);
    el.style.setProperty('--mx', `${(px * 100).toFixed(1)}%`); el.style.setProperty('--my', `${(py * 100).toFixed(1)}%`);
  };
  const leave = () => { const el = ref.current; if (!el) return; el.style.setProperty('--rx', '0deg'); el.style.setProperty('--ry', '0deg'); };
  return <div ref={ref} className={`tilt ${className}`} style={style} onPointerMove={move} onPointerLeave={leave} {...rest}>{children}</div>;
}
export const Magnetic = ({ children }) => <>{children}</>;

export function Field({ label, children, error, required, hint }) { return <div className="field"><label>{label}{required && <span className="req" aria-hidden="true">*</span>}</label>{children}{hint && !error && <span className="hint">{hint}</span>}{error && <span className="err" role="alert">⚠ {error}</span>}</div>; }
// n = number of real reviews. With n === 0 the badge says "New" instead of inventing a number.
export const Score = ({ r, big, n }) => <span className="score"><b>{n === 0 || !r ? 'New' : Number(r).toFixed(1)}</b>{big && n !== 0 && !!r && <small>/5</small>}</span>;
export const Stars = ({ n = 0 }) => <span className="star" aria-label={`${n} stars`}>{'★'.repeat(Math.round(n))}{'☆'.repeat(5 - Math.round(n))}</span>;
