import { useCallback, useEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';

/* Horizontal row of cards that slides by itself (one card every few seconds), loops, and pauses on hover / touch / focus.
   With "reduce motion" on, it does not move by itself. Arrow buttons and swipe/scroll always work. */
export default function AutoRail({ children, every = 3200 }) {
  const el = useRef(null); const [paused, setPaused] = useState(false);
  const step = useCallback((dir = 1) => {
    const r = el.current; if (!r) return; const first = r.firstElementChild; const w = (first ? first.getBoundingClientRect().width : 300) + 18;
    const max = r.scrollWidth - r.clientWidth;
    if (dir > 0 && r.scrollLeft >= max - 8) r.scrollTo({ left: 0, behavior: 'smooth' });
    else if (dir < 0 && r.scrollLeft <= 8) r.scrollTo({ left: max, behavior: 'smooth' });
    else r.scrollBy({ left: dir * w, behavior: 'smooth' });
  }, []);
  useEffect(() => {
    if (paused || window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return undefined;
    const t = setInterval(() => step(1), every); return () => clearInterval(t);
  }, [paused, every, step]);
  return (
    <div className="autorail" onMouseEnter={() => setPaused(true)} onMouseLeave={() => setPaused(false)} onTouchStart={() => setPaused(true)} onFocus={() => setPaused(true)} onBlur={() => setPaused(false)}>
      <button type="button" className="rail-arrow l" aria-label="Previous hotels" onClick={() => step(-1)}><ChevronLeft size={20} /></button>
      <div className="rail" ref={el}>{children}</div>
      <button type="button" className="rail-arrow r" aria-label="Next hotels" onClick={() => step(1)}><ChevronRight size={20} /></button>
    </div>
  );
}
