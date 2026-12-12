import { useState } from 'react';
import { Banknote, CreditCard, Smartphone, Hotel, CheckCircle2, Printer } from 'lucide-react';
import { api } from '../services/api.js';
import { useAuth } from '../context/AuthContext.jsx';
import { printBill } from '../utils/invoiceTemplate.js';
import { useHotels } from '../context/HotelContext.jsx';
import { Field, Modal, billOf, dateFmt, dateTimeFmt, extrasOf, money } from './ui.jsx';

export const METHODS = [['Card', CreditCard, 'Debit / credit card'], ['Easypaisa', Smartphone, 'Mobile wallet'], ['JazzCash', Smartphone, 'Mobile wallet']];
const STAFF_EXTRA = [['Cash', Banknote, 'Received at desk'], ['Card (POS)', CreditCard, 'Card machine']];
const fmtCard = (v) => v.replace(/\D/g, '').slice(0, 19).replace(/(.{4})/g, '$1 ').trim();
const fmtExp = (v) => { const d = v.replace(/\D/g, '').slice(0, 4); return d.length > 2 ? `${d.slice(0, 2)}/${d.slice(2)}` : d; };

/* The method picker + its fields. Used on the booking page and in the Pay dialog. */
export function PayForm({ method, setMethod, v, setV, allowHotel, staff }) {
  const list = [...(allowHotel ? [['Pay at hotel', Hotel, 'Settle at check-out']] : []), ...METHODS, ...(staff ? STAFF_EXTRA : [])];
  return (
    <div className="stack" style={{ gap: 10 }}>
      <div className="paygrid">{list.map(([m, I, d]) => <button type="button" key={m} className={`paym ${method === m ? 'on' : ''}`} onClick={() => setMethod(m)}><I size={18} /><b>{m}</b><small>{d}</small></button>)}</div>
      {method === 'Card' && <div className="stack" style={{ gap: 10 }}>
        <Field label="Card number"><input inputMode="numeric" autoComplete="cc-number" placeholder="4242 4242 4242 4242" value={v.number || ''} onChange={(e) => setV({ ...v, number: fmtCard(e.target.value) })} /></Field>
        <div className="grid2"><Field label="Expiry (MM/YY)"><input inputMode="numeric" autoComplete="cc-exp" placeholder="08/29" value={v.expiry || ''} onChange={(e) => setV({ ...v, expiry: fmtExp(e.target.value) })} /></Field><Field label="Security code"><input inputMode="numeric" autoComplete="cc-csc" type="password" maxLength={4} placeholder="•••" value={v.cvv || ''} onChange={(e) => setV({ ...v, cvv: e.target.value.replace(/\D/g, '') })} /></Field></div></div>}
      {['Easypaisa', 'JazzCash'].includes(method) && <Field label={`${method} mobile number`}><input inputMode="numeric" placeholder="03XXXXXXXXX" value={v.wallet || ''} onChange={(e) => setV({ ...v, wallet: e.target.value.replace(/\D/g, '').slice(0, 11) })} /></Field>}
      {method !== 'Pay at hotel' && <p className="muted" style={{ fontSize: '.78rem' }}>🔒 Test mode: no real money is charged. Try card 4242 4242 4242 4242, or 4000 0000 0000 0002 to see a declined payment. Card details are never stored.</p>}
    </div>
  );
}
export const payload = (method, v, booking, amount) => ({ booking, method, amount, card: { number: v.number, expiry: v.expiry, cvv: v.cvv }, wallet: { number: v.wallet } });

export function PayModal({ booking, onClose, onPaid }) {
  const { user } = useAuth(); const bill = billOf(booking); const due = bill - (booking.paid || 0);
  const [method, setMethod] = useState('Card'); const [v, setV] = useState({}); const [amount, setAmount] = useState(due); const [busy, setBusy] = useState(false); const [err, setErr] = useState(''); const [done, setDone] = useState(null);
  const submit = async (e) => { e.preventDefault(); setErr(''); setBusy(true); try { const r = await api.pay(payload(method, v, booking._id, amount)); setDone(r); onPaid?.(r); } catch (x) { setErr(x.message); } setBusy(false); };
  return (
    <Modal title={done ? 'Payment received' : `Pay · ${booking.code}`} onClose={onClose}>
      {done ? <div className="stack" style={{ textAlign: 'center', gap: 8 }}><CheckCircle2 size={44} className="gold" style={{ margin: 'auto' }} /><p className="display gold" style={{ fontSize: '2.2rem', lineHeight: 1 }}>{money(done.data.amount)}</p><p>{done.data.method}{done.data.last4 ? ` ····${done.data.last4}` : ''} · ref <b>{done.data.ref}</b></p><p className="muted">A receipt was emailed{booking.guestEmail ? ` to ${booking.guestEmail}` : ''}. Balance due: {money(Math.max(0, bill - done.booking.paid))}</p><button className="btn primary" onClick={onClose}>Done</button></div>
        : <form className="stack" style={{ gap: 14 }} onSubmit={submit}>
          <div className="card" style={{ padding: 14 }}><div className="row sp"><span className="muted">Total bill</span><b>{money(bill)}</b></div><div className="row sp"><span className="muted">Already paid</span><b>{money(booking.paid || 0)}</b></div><div className="row sp"><span>Balance due</span><b className="gold" style={{ fontSize: '1.3rem' }}>{money(due)}</b></div></div>
          {user.role !== 'guest' && <Field label="Amount to record (Rs)"><input type="number" min="1" max={due} value={amount} onChange={(e) => setAmount(+e.target.value)} /></Field>}
          <PayForm method={method} setMethod={setMethod} v={v} setV={setV} staff={user.role !== 'guest'} />
          {err && <p className="err" role="alert">{err}</p>}<button className="btn primary lg" disabled={busy}>{busy ? 'Processing…' : `Pay ${money(user.role === 'guest' ? due : amount)}`}</button></form>}
    </Modal>
  );
}

/* One itemised bill: room + amenities + food + extras, tax, payments and balance. */
export function BillModal({ booking: b, onClose, onPay }) {
  const tax = b.taxRate ?? 16; const base = Math.round((b.total || 0) / (1 + tax / 100)); const sub = base + extrasOf(b) - (b.discount || 0); const taxAmt = Math.round(sub * tax / 100); const total = billOf(b); const due = total - (b.paid || 0); const { byId } = useHotels();
  const row = (l, v, strong) => <div className="row sp" style={{ padding: '7px 0', borderBottom: '1px solid var(--line)', fontWeight: strong ? 700 : 400 }}><span>{l}</span><span>{v}</span></div>;
  return (
    <Modal title={`Bill · ${b.code}`} onClose={onClose}>
   <div className="bill-head"><div className="brand">WAYPOINT<small>HOTELS &amp; RESORTS</small></div><div style={{ textAlign: 'right' }}><b style={{ letterSpacing: '.2em', color: '#e9cf94' }}>BILL</b><small>{b.code}</small></div></div>
<div className="bill-meta">
  <div><div className="k">Guest</div>{b.guestName}</div>
  <div><div className="k">Room</div>{b.roomType} · {b.roomNumber}</div>
  <div><div className="k">Stay</div>{dateFmt(b.checkIn)} → {dateFmt(b.checkOut)}</div>
</div>
      {row(`${b.roomType} × ${b.nights} night${b.nights > 1 ? 's' : ''}`, money(base))}
      {(b.charges || []).map((c, i) => row(<span>{c.label} <span className="badge">{c.kind || 'Extra'}</span></span>, money(c.amount)))}
      {(b.offers || []).length ? b.offers.map((o, i) => row(<span style={{ color: 'var(--good, #2f7d4f)' }}>🏷 {o.title}{o.code ? ` (${o.code})` : ''}</span>, '− ' + money(o.amount))) : b.discount ? row('Discount', '− ' + money(b.discount)) : null}{row('Subtotal', money(sub))}{row(`Tax (${tax}%)`, money(taxAmt))}{row('Total bill', money(total), true)}{row('Paid', money(b.paid || 0))}
    <div className="bill-total"><span>Balance due</span><b>{money(Math.max(0, due))}</b></div>
      <div className="row" style={{ justifyContent: 'flex-end' }}><button className="btn" onClick={() => printBill(b, byId?.[b.hotel], { base, sub, taxAmt, total, paid: b.paid || 0 })}><Printer size={15} />Print</button>{due > 0 && b.status !== 'Cancelled' && onPay && <button className="btn primary" onClick={() => { onClose(); onPay(b); }}>Pay now</button>}</div>
    </Modal>
  );
}