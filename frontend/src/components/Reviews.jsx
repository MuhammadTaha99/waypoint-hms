// Verified guest reviews: the public list, the "Rate your stay" form, and the pop-up that appears after check-out.
import { useEffect, useState } from 'react';
import { BadgeCheck } from 'lucide-react';
import { api } from '../services/api.js';
import { useHotels } from '../context/HotelContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import { Empty, Field, Modal, Reveal, Spinner, Stars, cyc, dateFmt } from './ui.jsx';
import { CATEGORIES, label } from '../data/reviews.js';

export function StarPick({ value, onChange, size = '2rem', name }) {
  return (
    <div role="radiogroup" aria-label={name} style={{ display: 'flex', gap: 2 }}>
      {[1, 2, 3, 4, 5].map((n) => (
        <button key={n} type="button" role="radio" aria-checked={value === n} aria-label={`${n} star${n > 1 ? 's' : ''}`} onClick={() => onChange(n)}
          style={{ background: 'none', border: 0, cursor: 'pointer', fontSize: size, lineHeight: 1, padding: 2, color: n <= value ? 'var(--gold)' : 'var(--line)' }}>★</button>
      ))}
    </div>
  );
}

const WORDS = ['', 'Poor', 'Fair', 'Good', 'Very good', 'Excellent'];

/* The form. `booking` needs _id, hotelName, roomType, checkIn, checkOut. */
export function ReviewForm({ booking, onClose, onDone }) {
  const toast = useToast();
  const [rating, setRating] = useState(0); const [scores, setScores] = useState({}); const [title, setTitle] = useState(''); const [comment, setComment] = useState('');
  const [busy, setBusy] = useState(false); const [err, setErr] = useState('');
  const submit = async () => {
    if (!rating) return setErr('Please choose a star rating.');
    if (comment.trim() && comment.trim().length < 10) return setErr('Please write at least a short sentence, or leave the comment empty.');
    setBusy(true); setErr('');
    try { await api.submitReview(booking._id, { rating, scores, title, comment }); toast('Thank you! Your review is now live.', 'good'); window.dispatchEvent(new Event('wp-review-check')); onDone?.(); }
    catch (e) { setErr(e.message); } setBusy(false);
  };
  return (
    <Modal title={`How was your stay${booking.hotelName ? ` at ${booking.hotelName}` : ''}?`} onClose={onClose}>
      <div className="stack" style={{ gap: 12 }}>
        <p className="muted" style={{ fontSize: '.9rem' }}>{booking.roomType} · {dateFmt(booking.checkIn)} → {dateFmt(booking.checkOut)}. Reviews on Waypoint come only from guests who have checked out, so yours will carry a “Verified stay” badge.</p>
        <Field label="Overall rating" required><div className="row" style={{ gap: 10 }}><StarPick name="Overall rating" value={rating} onChange={setRating} size="2.4rem" /><b className="gold">{WORDS[rating]}</b></div></Field>
        <div className="muted" style={{ fontSize: '.78rem', letterSpacing: '.08em', textTransform: 'uppercase' }}>Rate the details (optional)</div>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '6px 18px' }}>
          {CATEGORIES.map(([k, l]) => <div key={k}><div style={{ fontSize: '.85rem' }}>{l}</div><StarPick name={l} size="1.3rem" value={scores[k] || 0} onChange={(v) => setScores({ ...scores, [k]: v })} /></div>)}
        </div>
        <Field label="Headline (optional)"><input maxLength={80} value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Sum up your stay in a few words" /></Field>
        <Field label="Your experience (optional)" hint={`${comment.length}/1000`}><textarea rows={4} maxLength={1000} value={comment} onChange={(e) => setComment(e.target.value)} placeholder="What did you like? What could be better?" /></Field>
        {err && <p className="err" role="alert">⚠ {err}</p>}
        <div className="row" style={{ justifyContent: 'flex-end', gap: 8 }}><button className="btn" onClick={onClose} disabled={busy}>Maybe later</button><button className="btn primary" onClick={submit} disabled={busy}>{busy ? 'Posting…' : 'Post my review'}</button></div>
      </div>
    </Modal>
  );
}

/* Mounted once in the guest panel. It never opens by itself any more: the review form only appears when the guest
   clicks "Rate your stay" in My bookings (that button sends the wp-review-open event). */
export function ReviewPrompt() {
  const { byId } = useHotels(); const [open, setOpen] = useState(null);
  useEffect(() => {
    const manual = (e) => { const b = e.detail; if (b) setOpen({ ...b, hotelName: b.hotelName || byId?.[b.hotel]?.name }); };
    window.addEventListener('wp-review-open', manual);
    return () => window.removeEventListener('wp-review-open', manual);
  }, [byId]);
  if (!open) return null;
  return <ReviewForm booking={open} onClose={() => setOpen(null)} onDone={() => { setOpen(null); window.dispatchEvent(new Event('wp-reviews-changed')); }} />;
}

/* Public list + summary. hotel = one hotel; leave it out for the whole chain. */
export function ReviewSection({ hotel, limit = 6, emptyText }) {
  const [d, setD] = useState(null); const [err, setErr] = useState('');
  useEffect(() => { let live = true; setD(null); api.reviews(hotel, limit).then((x) => live && setD(x)).catch((e) => live && setErr(e.message)); return () => { live = false; }; }, [hotel, limit]);
  if (err) return <p className="err">{err}</p>;
  if (!d) return <Spinner />;
  const { data: rows, summary: s } = d;
  if (!s.count) return <div className="card" style={{ marginTop: 20 }}><Empty>{emptyText || 'No reviews yet. Only guests who have stayed and checked out can leave a review, so we never show made-up ratings.'}</Empty></div>;
  const cats = CATEGORIES.filter(([k]) => s.categories?.[k]);
  return (
    <div className="revwrap">
      <div className="card spot" style={{ alignSelf: 'start' }}>
        <div className="big-score">{s.average.toFixed(1)}</div><b>{label(s.average, s.count)}</b>
        <p className="muted row" style={{ gap: 6 }}><BadgeCheck size={15} className="gold" />{s.count.toLocaleString()} verified review{s.count > 1 ? 's' : ''}</p>
        <div style={{ margin: '14px 0' }}>{s.breakdown.map(([n, c]) => <div key={n} className="hbar"><span>{n} ★</span><div className="bar"><i style={{ width: `${Math.round(c / s.count * 100)}%` }} /></div><span className="muted">{c}</span></div>)}</div>
        {cats.length > 0 && <div className="row wrap" style={{ gap: 8 }}>{cats.map(([k, l]) => <span key={k} className="chip">{l} <b className="gold">{s.categories[k].toFixed(1)}</b></span>)}</div>}
      </div>
      <div className="revgrid">{rows.map((r, i) => (
        <Reveal key={r._id} from={i % 2 ? 'right' : 'left'} delay={.04}><div className="rev">
          <Stars n={r.rating} />
          {r.title && <b style={{ display: 'block', fontFamily: 'var(--display)', fontSize: '1.25rem', marginTop: 6 }}>{r.title}</b>}
          {r.comment ? <q>{r.comment}</q> : <div style={{ height: 12 }} />}
          <div className="row"><div className="av">{r.name[0]}</div><div><b>{r.name}</b><div className="muted row" style={{ fontSize: '.8rem', gap: 4 }}><BadgeCheck size={13} className="gold" />Verified stay · {r.roomType}{r.nights ? ` · ${r.nights} night${r.nights > 1 ? 's' : ''}` : ''}</div></div></div>
          {r.reply && <div style={{ marginTop: 12, paddingLeft: 12, borderLeft: '2px solid var(--gold)', fontSize: '.88rem' }}><b>Reply from the hotel</b><div className="muted">{r.reply}</div></div>}
        </div></Reveal>))}
      </div>
    </div>
  );
}
