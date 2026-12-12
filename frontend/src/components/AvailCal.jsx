import { useEffect, useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { api } from '../services/api.js';
import { addDays, dateFmt, todayISO } from './ui.jsx';

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const iso = (y, m, d) => `${y}-${String(m + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;

// Month calendar of one hotel (optionally one room type): booked nights are crossed out and cannot be chosen.
// Pass onChange(checkIn, checkOut) to let the guest pick a stay on it; leave it out for a read-only view.
export default function AvailCal({ hotel, type = '', guests = 1, checkIn = '', checkOut = '', onChange, refresh = 0 }) {
  const [data, setData] = useState(null); const [msg, setMsg] = useState('');
  const t0 = todayISO(); const start = new Date(t0 + 'T00:00:00Z');
  const [off, setOff] = useState(() => (checkIn ? Math.max(0, (+checkIn.slice(0, 4) - start.getUTCFullYear()) * 12 + (+checkIn.slice(5, 7) - 1 - start.getUTCMonth())) : 0));
  useEffect(() => { let live = true; setData(null); api.calendar({ hotel, type, guests }).then((d) => live && setData(d)).catch(() => live && setData({ booked: [], to: addDays(t0, 180) })); return () => { live = false; }; }, [hotel, type, guests, refresh]); // eslint-disable-line
  const booked = useMemo(() => new Set(data?.booked || []), [data]);
  const clash = (a, b) => { for (let d = a; d < b; d = addDays(d, 1)) if (booked.has(d)) return d; return null; }; // first booked night inside a..b
  const pick = (d) => {
    if (!onChange) return; setMsg('');
    if (checkIn && !checkOut && d > checkIn) { const c = clash(checkIn, d); if (c) { setMsg(`${dateFmt(c)} is already booked, so this stay is not possible. Pick another check-out or start again.`); return; } onChange(checkIn, d); return; }
    if (booked.has(d)) return; onChange(d, '');
  };
  const maxOff = Math.max(0, Math.ceil(((new Date((data?.to || addDays(t0, 180)) + 'T00:00:00Z')) - start) / 864e5 / 30) - 2);
  const month = (o) => {
    const y = start.getUTCFullYear() + Math.floor((start.getUTCMonth() + o) / 12); const m = (start.getUTCMonth() + o) % 12; const first = new Date(Date.UTC(y, m, 1)).getUTCDay(); const dim = new Date(Date.UTC(y, m + 1, 0)).getUTCDate();
    const cells = [...Array(first).fill(null), ...Array.from({ length: dim }, (_, i) => i + 1)];
    return <div className="ac-m" key={o}><b className="ac-t">{MONTHS[m]} {y}</b>
      <div className="ac-g">{['S', 'M', 'T', 'W', 'T', 'F', 'S'].map((x, i) => <i key={i} className="ac-h">{x}</i>)}
        {cells.map((n, i) => { if (!n) return <i key={i} />; const d = iso(y, m, n); const past = d < t0; const bk = !past && booked.has(d); const inR = checkIn && checkOut && d >= checkIn && d < checkOut; const edge = d === checkIn || (checkOut && d === checkOut);
          const dis = past || (bk && !(checkIn && !checkOut && d > checkIn && !clash(checkIn, d))); // a booked day may still be a check-out day
          return <button type="button" key={i} disabled={!onChange || dis} title={past ? '' : bk ? 'Booked' : 'Available'} onClick={() => pick(d)} className={`ac-d${past ? ' past' : bk ? ' bk' : ' free'}${inR ? ' rng' : ''}${edge ? ' edge' : ''}`}>{n}</button>; })}</div></div>;
  };
  return <div className="ac" aria-label="Availability calendar">
    <div className="ac-bar"><button type="button" className="btn sm" disabled={off <= 0} onClick={() => setOff(off - 1)} aria-label="Previous month"><ChevronLeft size={16} /></button><span className="muted" style={{ fontSize: '.82rem' }}>{data ? (type ? `${type} rooms` : 'All rooms') : 'Loading availability…'}</span><button type="button" className="btn sm" disabled={off >= maxOff} onClick={() => setOff(off + 1)} aria-label="Next month"><ChevronRight size={16} /></button></div>
    <div className="ac-ms">{month(off)}{month(off + 1)}</div>
    <div className="ac-lg"><span><i className="ac-d free" />Available</span><span><i className="ac-d bk" />Booked</span><span><i className="ac-d free edge" />Your dates</span></div>
    {msg && <p className="err" style={{ marginTop: 8 }}>{msg}</p>}
  </div>;
}
