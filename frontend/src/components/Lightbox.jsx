import { useCallback, useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { ChevronLeft, ChevronRight, X } from 'lucide-react';
import { Img } from './ui.jsx';

/* Full-screen photo viewer: click a gallery photo to open it, then use the arrows,
   the thumbnails, the keyboard (← → Esc) or a swipe to move between photos. */
export default function Lightbox({ photos, start = 0, title, kind = 'city', onClose }) {
  const [i, setI] = useState(start); const [dir, setDir] = useState(0);
  const go = useCallback((step) => { setDir(step); setI((x) => (x + step + photos.length) % photos.length); }, [photos.length]);
  useEffect(() => {
    const k = (e) => { if (e.key === 'Escape') onClose(); if (e.key === 'ArrowRight') go(1); if (e.key === 'ArrowLeft') go(-1); };
    window.addEventListener('keydown', k); const prev = document.body.style.overflow; document.body.style.overflow = 'hidden';
    return () => { window.removeEventListener('keydown', k); document.body.style.overflow = prev; };
  }, [go, onClose]);
  return (
    <motion.div className="lb" role="dialog" aria-modal="true" aria-label={`${title} photos`} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="lb-top"><div><b>{title}</b><span>{i + 1} / {photos.length}</span></div><button className="lb-btn" onClick={onClose} aria-label="Close photos"><X size={22} /></button></div>
      <div className="lb-stage" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
        <button className="lb-btn lb-nav l" onClick={() => go(-1)} aria-label="Previous photo"><ChevronLeft size={28} /></button>
        <AnimatePresence initial={false} custom={dir} mode="popLayout">
          <motion.div key={i} className="lb-photo" custom={dir}
            initial={{ opacity: 0, x: dir * 80, scale: .97 }} animate={{ opacity: 1, x: 0, scale: 1 }} exit={{ opacity: 0, x: dir * -80, scale: .97 }}
            transition={{ duration: .45, ease: [.22, .8, .2, 1] }}
            drag="x" dragConstraints={{ left: 0, right: 0 }} dragElastic={.4} onDragEnd={(_, d) => { if (d.offset.x < -70) go(1); else if (d.offset.x > 70) go(-1); }}>
            <Img src={photos[i]} seed={title + i} kind={kind} alt={`${title}, photo ${i + 1}`} />
          </motion.div>
        </AnimatePresence>
        <button className="lb-btn lb-nav r" onClick={() => go(1)} aria-label="Next photo"><ChevronRight size={28} /></button>
      </div>
      <div className="lb-thumbs">{photos.map((p, j) => <button key={j} className={j === i ? 'on' : ''} onClick={() => { setDir(j > i ? 1 : -1); setI(j); }} aria-label={`Show photo ${j + 1}`}><Img src={p} seed={title + j} kind={kind} /></button>)}</div>
    </motion.div>
  );
}
