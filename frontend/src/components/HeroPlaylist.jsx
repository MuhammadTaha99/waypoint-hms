import { useEffect, useMemo, useRef, useState } from 'react';
import { getTheme } from '../utils/theme.js';

/* Endless luxury hotel video playlist for the hero.
   Two stacked <video> elements: one plays, the other preloads the next clip.
   ~1s before a clip ends they cross-fade, then the cycle repeats forever. */
const all = Object.entries(import.meta.glob('../assets/video/clips/*.mp4', { eager: true, query: '?url', import: 'default' }))
  .sort(([a], [b]) => a.localeCompare(b)).map(([k, u]) => [+k.match(/clip-(\d+)/)?.[1], u]);
/* Two different looks: Luxury keeps the grand suites, pools and night skylines; Basic uses calm, bright everyday rooms
   (plain daylight rooms, twin beds, simple city views) so the two modes no longer open with the same footage. */
const BASIC_CLIPS = [3, 4, 5, 9, 11, 12];
const playlistFor = (theme) => { const l = all.filter(([n]) => (theme === 'basic') === BASIC_CLIPS.includes(n)).map(([, u]) => u); return l.length ? l : all.map(([, u]) => u); };

const FADE_BEFORE_END = 1.1;

/* The single-file demo build inlines clips as data: URIs, which some preview hosts refuse to play.
   Decode them to a Blob URL first (no fetch needed); normal builds / localhost serve real files and skip this. */
const blobs = new Map();
const playable = (u) => {
  if (!u.startsWith('data:')) return u;
  if (blobs.has(u)) return blobs.get(u);
  try {
    const bin = atob(u.slice(u.indexOf(',') + 1)); const arr = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) arr[i] = bin.charCodeAt(i);
    const b = URL.createObjectURL(new Blob([arr], { type: 'video/mp4' })); blobs.set(u, b); return b;
  } catch { return u; }
};

function Playlist({ poster, theme }) {
  const urls = useMemo(() => playlistFor(theme), [theme]);
  const refs = [useRef(null), useRef(null)];
  const [front, setFront] = useState(0);
  const st = useRef({ front: 0, idx: 0, busy: false });

  /* React does not reliably set the `muted` PROPERTY, and browsers block play() on un-muted videos, so force it. */
  const safePlay = (v) => { if (!v) return; v.muted = true; v.defaultMuted = true; v.setAttribute('muted', ''); v.playsInline = true; const p = v.play(); if (p?.catch) p.catch(() => {}); };

  useEffect(() => {
    if (!urls.length) return undefined;
    const [a, b] = [refs[0].current, refs[1].current];
    a.src = playable(urls[0]); safePlay(a);
    if (urls.length > 1) { b.src = playable(urls[1]); b.load(); }
    const next = () => {
      const s = st.current; if (s.busy || urls.length < 2) return; s.busy = true;
      const cur = refs[s.front].current; const nxt = refs[1 - s.front].current;
      s.idx = (s.idx + 1) % urls.length; s.front = 1 - s.front;
      nxt.currentTime = 0; safePlay(nxt); setFront(s.front);
      setTimeout(() => { cur.pause(); cur.src = playable(urls[(s.idx + 1) % urls.length]); cur.load(); s.busy = false; }, 1300);
    };
    const tick = (e) => {
      const v = e.target; if (v !== refs[st.current.front].current) return;
      if (v.duration && v.currentTime >= v.duration - FADE_BEFORE_END) next();
    };
    const ended = (e) => { if (e.target === refs[st.current.front].current) next(); };
    /* Retry whenever the browser might now allow playback: data arrived, tab visible, user touched the page, or a 1s watchdog. */
    const kick = () => { const v = refs[st.current.front].current; if (v && v.paused && !document.hidden) safePlay(v); };
    const fail = (e) => { if (e.target === refs[st.current.front].current) { st.current.busy = false; next(); } };
    [a, b].forEach((v) => { v.addEventListener('canplay', kick); v.addEventListener('loadeddata', kick); v.addEventListener('error', fail); });
    ['pointerdown', 'touchstart', 'keydown', 'scroll', 'mousemove'].forEach((ev) => window.addEventListener(ev, kick, { passive: true }));
    const dog = setInterval(kick, 1000);
    const vis = () => { if (!document.hidden) safePlay(refs[st.current.front].current); };
    [a, b].forEach((v) => { v.addEventListener('timeupdate', tick); v.addEventListener('ended', ended); });
    document.addEventListener('visibilitychange', vis);
    return () => { clearInterval(dog); ['pointerdown', 'touchstart', 'keydown', 'scroll', 'mousemove'].forEach((ev) => window.removeEventListener(ev, kick)); [a, b].forEach((v) => { v.removeEventListener('canplay', kick); v.removeEventListener('loadeddata', kick); v.removeEventListener('error', fail); }); [a, b].forEach((v) => { v.removeEventListener('timeupdate', tick); v.removeEventListener('ended', ended); }); document.removeEventListener('visibilitychange', vis); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <>
      {[0, 1].map((i) => (
        <video key={i} ref={refs[i]} className="hero-video hero-pl" style={{ opacity: front === i ? 1 : 0 }}
          autoPlay={i === 0} muted playsInline preload="auto" poster={i === 0 ? poster : undefined} aria-hidden="true" />
      ))}
    </>
  );
}

/* Re-mounts the playlist whenever the visitor flips Basic / Luxury, so the hero switches footage straight away. */
export default function HeroPlaylist({ poster }) {
  const [theme, setTheme] = useState(getTheme);
  useEffect(() => { const f = () => setTheme(getTheme()); window.addEventListener('wp-theme', f); return () => window.removeEventListener('wp-theme', f); }, []);
  return <Playlist key={theme} theme={theme} poster={theme === 'basic' ? undefined : poster} />;
}
