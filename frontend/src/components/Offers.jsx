import { useEffect, useState } from 'react';
import { BadgePercent, Check, Sparkles, Tag, X } from 'lucide-react';
import { api } from '../services/api.js';
import { Reveal, cyc, money, todayISO } from './ui.jsx';
import { offerStatus } from '@shared/offers.mjs';

const label = (o) => (o.kind === 'flat' ? `Rs ${Number(o.value).toLocaleString()} OFF` : `${o.value}% OFF`);
const terms = (o) => [o.minNights ? `${o.minNights}+ nights` : '', o.advanceDays ? `book ${o.advanceDays}+ days ahead` : '', o.minAmount ? `min. stay Rs ${o.minAmount.toLocaleString()}` : '', o.maxDiscount ? `up to Rs ${o.maxDiscount.toLocaleString()}` : '', o.validTill ? `till ${o.validTill}` : ''].filter(Boolean).join(' · ');

const Wrap = ({ on, i, children }) => (on ? <Reveal from={cyc(i)} delay={(i % 3) * .08}>{children}</Reveal> : children);

/* A strip of the current offers. `onPick` lets a card put its code into the promo field. */
export function OfferStrip({ hotel, onPick, compact, quote }) {
  const [rows, setRows] = useState([]);
  useEffect(() => { api.offers(hotel).then(setRows).catch(() => {}); }, [hotel]);
  if (!rows.length) return null;
  // With a quote (booking time) every offer says clearly whether it is applied to THIS stay, or why it is not.
  const info = (o) => {
    if (!quote) return null;
    const hit = quote.applied?.find((a) => a.id === String(o._id));
    if (hit) return { ok: true, text: `Applied · you save ${money(hit.amount)}` };
    const st = offerStatus(o, { hotel, nights: quote.nights, subtotal: quote.subtotal, checkIn: quote.checkIn, today: todayISO() });
    if (st !== 'ok') return { ok: false, text: `Not applied · ${st}` };
    return o.auto ? { ok: false, text: 'Not applied · a better offer is already used' } : { ok: false, text: 'Eligible · enter the code to apply' };
  };
  const n = quote?.applied?.length || 0;
  return (
    <>
      {quote && <div className={`offer-sum ${n ? 'ok' : 'none'}`}>{n ? `${n} offer${n > 1 ? 's' : ''} applied to this booking: you save ${money(quote.discount)}` : 'No offer is applied to this booking yet.'}</div>}
      <div className={`offers ${compact ? 'compact' : ''}`}>
        {rows.map((o, i) => { const st = info(o); return (
          <Wrap key={o._id} on={!compact} i={i}><div className={`offer${st?.ok ? ' applied' : ''}${st && !st.ok && st.text.startsWith('Not applied') ? ' na' : ''}`}>
            <span className="offer-tag"><BadgePercent size={15} />{label(o)}</span>
            <b>{o.title}</b>
            <p>{o.description}</p>
            <small>{terms(o)}</small>
            {st && <span className={`offer-state ${st.ok ? 'ok' : 'no'}`}>{st.ok ? <Check size={14} /> : null}{st.text}</span>}
            <div className="offer-foot">
              {o.auto ? <span className="offer-auto"><Sparkles size={13} />Applied automatically when eligible</span> : <span className="offer-code"><Tag size={13} />{o.code}</span>}
              {!o.auto && onPick && !st?.ok && <button type="button" className="btn sm" onClick={() => onPick(o.code)}>Use code</button>}
            </div>
          </div></Wrap>); })}
      </div>
    </>
  );
}

/* Live price: room + add-ons - offers + tax. The server calculates it, the browser only displays it. */
export function PriceSummary({ hotel, room, f, addons, tax, onQuote }) {
  const [promo, setPromo] = useState(''); const [applied, setApplied] = useState(''); const [q, setQ] = useState(null); const [msg, setMsg] = useState('');
  const key = JSON.stringify([hotel, room, f.checkIn, f.checkOut, f.guests, addons, applied]);
  useEffect(() => {
    let live = true;
    api.quote({ hotel, room, checkIn: f.checkIn, checkOut: f.checkOut, guests: f.guests, addons, promo: applied }).then((r) => { if (!live) return; setQ(r); onQuote?.(r, applied); setMsg(applied ? (r.error || '') : ''); if (applied && r.error) setApplied(''); }).catch((e) => live && setMsg(e.message));
    return () => { live = false; };
  }, [key]); // eslint-disable-line
  const apply = (c = promo) => { const v = String(c || '').trim().toUpperCase(); if (!v) return; setPromo(v); setMsg(''); setApplied(v); };
  const row = (l, v, cls) => <div className={`row sp ${cls || ''}`}><span className="muted">{l}</span><b>{v}</b></div>;
  return (
    <div className="stack" style={{ gap: 8 }}>
      <OfferStrip hotel={hotel} compact onPick={apply} quote={q ? { ...q, checkIn: f.checkIn } : null} />
      <div className="promo">
        <Tag size={16} />
        <input placeholder="Promo code" value={promo} onChange={(e) => setPromo(e.target.value.toUpperCase())} onKeyDown={(e) => e.key === 'Enter' && (e.preventDefault(), apply())} aria-label="Promo code" maxLength={20} />
        {applied && q?.applied?.some((a) => a.code === applied) ? <button type="button" className="btn sm" onClick={() => { setApplied(''); setPromo(''); }}><X size={14} />Remove</button> : <button type="button" className="btn sm" onClick={() => apply()}>Apply</button>}
      </div>
      {msg && <p className="err" style={{ margin: 0 }}>{msg}</p>}
      {q && <div className="stack" style={{ gap: 6 }}>
        {row(`Room × ${q.nights} night${q.nights > 1 ? 's' : ''}`, money(q.roomTotal))}
        {q.addonTotal > 0 && row('Amenities', money(q.addonTotal))}
        {q.applied.map((a) => <div key={a.id + a.code} className="row sp saving"><span><Check size={14} /> {a.title}{a.code ? ` (${a.code})` : ''}</span><b>− {money(a.amount)}</b></div>)}
        {row(`Tax (${tax}%)`, money(Math.round((q.subtotal - q.discount) * tax / 100)))}
        <hr style={{ borderColor: 'var(--line)', width: '100%' }} />
        <div className="row sp"><b>Total bill</b><span style={{ textAlign: 'right' }}><b className="gold" style={{ fontSize: '1.4rem' }}>{money(q.total)}</b>{q.discount > 0 && <small className="saved-pill">You save {money(Math.round(q.discount * (1 + tax / 100)))}</small>}</span></div>
      </div>}
    </div>
  );
}
