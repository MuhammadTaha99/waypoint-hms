import { useEffect, useId, useRef, useState } from 'react';
import { AnimatePresence, animate, motion } from 'framer-motion';
import bgA from '../assets/video/clips/clip-14.mp4'; // dark suite, gold lighting
import bgB from '../assets/video/clips/clip-16.mp4'; // night skyline suite

/* ---------- Waypoint logo mark: a compass ring, a "W" route line and a glowing waypoint pin ---------- */
export function LogoMark({ size = 36, draw = false, className = '' }) {
  const id = useId().replace(/:/g, '');
  return (
    <svg className={`logomark ${draw ? 'draw' : ''} ${className}`} width={size} height={size} viewBox="0 0 64 64" role="img" aria-label="Waypoint Hotels logo">
      <defs>
        <linearGradient id={`a${id}`} x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#1d2c4f" /><stop offset="1" stopColor="#0b1426" /></linearGradient>
        <linearGradient id={`b${id}`} x1="0" y1="0" x2="1" y2="0"><stop offset="0" stopColor="#e9cf94" /><stop offset="1" stopColor="#c99a45" /></linearGradient>
      </defs>
      <rect x="2" y="2" width="60" height="60" rx="19" fill={`url(#a${id})`} />
      <rect x="2.75" y="2.75" width="58.5" height="58.5" rx="18.5" fill="none" stroke="rgba(233,207,148,.45)" strokeWidth="1.5" />
            <path className="lm-w" pathLength="1" d="M13 24 L22 45 L32 29 L42 45 L51 24" fill="none" stroke={`url(#b${id})`} strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" />
      <circle className="lm-dot" cx="32" cy="14.5" r="3.4" fill="#e9cf94" />
    </svg>
  );
}

/* ---------- Full-screen splash (shown while the website opens) ----------
   Sequence: gold glow + dust fade in -> the "W" route draws itself, the pin drops, a light sweeps over the badge ->
   a gold ring around the logo fills with the real loading progress -> WAYPOINT appears letter by letter ->
   when the site is ready the logo lifts away and the two navy doors slide apart to reveal the website. */
const WORD = 'WAYPOINT'.split('');
const RING = 2 * Math.PI * 84;
const GRAIN = "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='160' height='160'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='.85' numOctaves='2' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='160' height='160' filter='url(%23n)' opacity='.55'/%3E%3C/svg%3E\")";
const DUST = Array.from({ length: 18 }, (_, i) => ({ l: (i * 53 + 11) % 100, d: 5 + (i * 7) % 6, s: (i * 13) % 7, z: 2 + (i % 3) }));
const reduced = () => typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

export function Splash({ ready, onDone }) {
  const [pct, setPct] = useState(0); const [loaded, setLoaded] = useState(false); const [second, setSecond] = useState(false); const [leave, setLeave] = useState(false); const start = useRef(Date.now()); const MIN = reduced() ? 600 : 3800;
  useEffect(() => { document.body.style.overflow = 'hidden'; return () => { document.body.style.overflow = ''; }; }, []);
  // progress eases to 92% on its own, then jumps to 100% once the data is ready and the minimum time passed
  useEffect(() => { const c = animate(0, 92, { duration: MIN / 1000 * .9, ease: [.3, .6, .3, 1], onUpdate: (v) => setPct(Math.round(v)) }); return () => c.stop(); }, []); // eslint-disable-line
  useEffect(() => {
    if (!ready) return undefined;
    const wait = Math.max(0, MIN - (Date.now() - start.current));
    const t = setTimeout(() => { setPct(100); setTimeout(() => setLeave(true), 650); }, wait); return () => clearTimeout(t);
  }, [ready]); // eslint-disable-line
  useEffect(() => { const t = setTimeout(() => setSecond(true), 2600); return () => clearTimeout(t); }, []); // crossfade to the second hotel clip
  useEffect(() => { const t = setTimeout(() => { setPct(100); setLeave(true); }, 10000); return () => clearTimeout(t); }, []); // never get stuck
  const door = { duration: 1.05, ease: [.76, 0, .24, 1], delay: .25 };
  return (
    <AnimatePresence onExitComplete={onDone}>
      {!leave && (
        <motion.div className="splash" key="splash" role="status" aria-label="Loading Waypoint Hotels" exit={{ opacity: 0, transition: { duration: .35, delay: 1.1 } }}>
          <div className="sp-bg" aria-hidden="true">
            <video className={`sp-vid${loaded ? ' on' : ''}${second ? ' off' : ''}`} src={bgA} autoPlay muted loop playsInline preload="auto" onLoadedData={() => setLoaded(true)} />
            <video className={`sp-vid${second ? ' on' : ''}`} src={bgB} autoPlay muted loop playsInline preload="auto" />
          </div>
          <motion.div className="sp-door l" exit={{ x: '-101%' }} transition={door} />
          <motion.div className="sp-door r" exit={{ x: '101%' }} transition={door} />
          <div className="sp-glow" aria-hidden="true" />
          <div className="sp-grain" aria-hidden="true" style={{ backgroundImage: GRAIN }} />
          <motion.div className="sp-flare" aria-hidden="true" initial={{ scaleX: 0, opacity: 0 }} animate={{ scaleX: 1, opacity: .6 }} exit={{ opacity: 1, scaleY: 3 }} transition={{ duration: 1.6, delay: .3, ease: [.22, 1, .36, 1] }} />
          <div className="sp-dust" aria-hidden="true">{DUST.map((d, i) => <i key={i} style={{ left: `${d.l}%`, animationDuration: `${d.d}s`, animationDelay: `${d.s * .4}s`, width: d.z, height: d.z }} />)}</div>
          <motion.div className="sp-center" exit={{ opacity: 0, scale: 1.12, filter: 'blur(8px)' }} transition={{ duration: .55, ease: [.4, 0, .2, 1] }}>
            <motion.div className="sp-stage" initial={{ opacity: 0, scale: .86 }} animate={{ opacity: 1, scale: 1 }} transition={{ duration: 1, ease: [.22, 1, .36, 1] }}>
              <svg className="sp-ring" viewBox="0 0 180 180" aria-hidden="true">
                <circle className="sp-compass" cx="90" cy="90" r="88" />
                <circle cx="90" cy="90" r="84" fill="none" stroke="rgba(233,207,148,.14)" strokeWidth="1.5" />
                <motion.circle cx="90" cy="90" r="84" fill="none" stroke="url(#spg)" strokeWidth="2.5" strokeLinecap="round" strokeDasharray={RING} animate={{ strokeDashoffset: RING * (1 - pct / 100) }} transition={{ duration: .35, ease: 'easeOut' }} transform="rotate(-90 90 90)" />
                <circle className="sp-comet" cx={90 + 84 * Math.cos((-90 + pct * 3.6) * Math.PI / 180)} cy={90 + 84 * Math.sin((-90 + pct * 3.6) * Math.PI / 180)} r="3.2" opacity={pct > 0 && pct < 100 ? 1 : 0} />
                <defs><linearGradient id="spg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#f6e3b4" /><stop offset="1" stopColor="#c99a45" /></linearGradient></defs>
              </svg>
              <div className="sp-badge"><LogoMark size={112} draw className="sp-logo" /></div>
            </motion.div>
            <div className="sp-word" aria-hidden="true">{WORD.map((ch, i) => <motion.span key={i} initial={{ y: 18, opacity: 0, filter: 'blur(8px)' }} animate={{ y: 0, opacity: 1, filter: 'blur(0px)' }} transition={{ delay: 1.1 + i * .08, duration: .9, ease: [.22, 1, .36, 1] }} style={{ '--i': i }}>{ch}</motion.span>)}</div>
            <motion.div className="sp-rule" aria-hidden="true" initial={{ scaleX: 0 }} animate={{ scaleX: 1 }} transition={{ delay: 1.9, duration: 1.3, ease: [.22, 1, .36, 1] }}><i /></motion.div>
            <motion.p className="sp-sub" initial={{ opacity: 0, letterSpacing: '.9em' }} animate={{ opacity: 1, letterSpacing: '.5em' }} transition={{ delay: 2.1, duration: 1.4, ease: [.22, 1, .36, 1] }}>HOTELS · PAKISTAN</motion.p>
            <div className="sp-pct" aria-hidden="true">{pct >= 100 ? <motion.em key="w" initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: .5 }}>Welcome</motion.em> : <span key="n">{String(pct).padStart(3, '0')}</span>}</div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
