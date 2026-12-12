import { useCallback, useEffect, useMemo, useState } from 'react';
import { Download, LogIn, PenLine, RefreshCw, ShieldAlert, Trash2, Plus, CalendarCheck, CreditCard, KeyRound, History } from 'lucide-react';
import { api } from '../services/api.js';
import { useHotels } from '../context/HotelContext.jsx';
import { PageHead } from '../components/ResourcePage.jsx';
import { Empty, Spinner, timeFmt } from '../components/ui.jsx';

const KINDS = { Login: [LogIn, 'b-info'], Security: [ShieldAlert, 'b-bad'], Create: [Plus, 'b-good'], Update: [PenLine, 'b-warn'], Delete: [Trash2, 'b-bad'], Booking: [CalendarCheck, 'b-gold'], Payment: [CreditCard, 'b-good'], Stay: [KeyRound, 'b-info'] };
const MODULES = (r) => r.resource || 'system';
const dayKey = (s) => new Date(s).toLocaleDateString('en-CA');
const dayLabel = (k) => { const t = new Date().toLocaleDateString('en-CA'); const y = new Date(Date.now() - 864e5).toLocaleDateString('en-CA'); return k === t ? 'Today' : k === y ? 'Yesterday' : new Date(k + 'T12:00:00').toLocaleDateString('en-GB', { weekday: 'long', day: '2-digit', month: 'short', year: 'numeric' }); };

/* System history & audit trail: who did what, when, on which record, from where. Read-only (nothing here can be edited or deleted). */
export default function AuditTrail() {
  const { byId } = useHotels();
  const [rows, setRows] = useState(null); const [err, setErr] = useState('');
  const [f, setF] = useState({ q: '', kind: '', module: '', role: '', from: '', to: '' }); const [limit, setLimit] = useState(60);
  const load = useCallback(() => { setErr(''); api.list('logs', { limit: 2000 }).then((r) => setRows(r.slice().sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt))))).catch((e) => { setErr(e.message); setRows([]); }); }, []);
  useEffect(() => { load(); }, [load]);
  const set = (k, v) => { setF((s) => ({ ...s, [k]: v })); setLimit(60); };

  const view = useMemo(() => (rows || []).filter((r) => {
    if (f.kind && (r.kind || 'Update') !== f.kind) return false; if (f.module && MODULES(r) !== f.module) return false; if (f.role && r.role !== f.role) return false;
    const d = dayKey(r.createdAt); if (f.from && d < f.from) return false; if (f.to && d > f.to) return false;
    if (f.q.trim()) { const t = f.q.toLowerCase(); if (![r.userName, r.action, r.target, r.details, r.resource, r.ip, byId[r.hotel]?.name].some((v) => String(v || '').toLowerCase().includes(t))) return false; }
    return true;
  }), [rows, f, byId]);
  const today = dayKey(new Date());
  const stat = useMemo(() => { const r = rows || []; return { today: r.filter((x) => dayKey(x.createdAt) === today).length, logins: r.filter((x) => x.kind === 'Login').length, changes: r.filter((x) => ['Create', 'Update', 'Delete'].includes(x.kind || 'Update')).length, alerts: r.filter((x) => x.kind === 'Security').length, money: r.filter((x) => ['Booking', 'Payment'].includes(x.kind)).length }; }, [rows, today]);
  const modules = useMemo(() => [...new Set((rows || []).map(MODULES))].sort(), [rows]);
  const groups = useMemo(() => { const g = []; view.slice(0, limit).forEach((r) => { const k = dayKey(r.createdAt); if (!g.length || g[g.length - 1].k !== k) g.push({ k, items: [] }); g[g.length - 1].items.push(r); }); return g; }, [view, limit]);

  const exportCsv = () => {
    const esc = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
    const csv = [['Date', 'Time', 'Type', 'User', 'Role', 'Action', 'Module', 'Record', 'Details', 'Hotel', 'IP'].join(','), ...view.map((r) => [new Date(r.createdAt).toLocaleDateString('en-GB'), timeFmt(r.createdAt), r.kind || 'Update', r.userName, r.role, r.action, r.resource, r.target, r.details, byId[r.hotel]?.name, r.ip].map(esc).join(','))].join('\n');
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv' })); a.download = `audit-trail-${today}.csv`; a.click();
  };

  return (
    <>
      <PageHead title="System history & audit trail" sub="A permanent record of sign-ins, changes, bookings and payments across all hotels. Read-only.">
        <button className="btn" onClick={load}><RefreshCw size={16} />Refresh</button>
        <button className="btn primary" onClick={exportCsv} disabled={!view.length}><Download size={16} />Export (Excel/CSV)</button>
      </PageHead>
      <div className="audit-stats">
        {[['Events today', stat.today, History, ''], ['Sign-ins', stat.logins, LogIn, ''], ['Data changes', stat.changes, PenLine, ''], ['Bookings & payments', stat.money, CreditCard, ''], ['Security alerts', stat.alerts, ShieldAlert, stat.alerts ? 'bad' : '']].map(([l, v, I, c]) => <div key={l} className={`card stat ${c}`}><span className="ic"><I size={18} /></span><b>{v}</b><small className="muted">{l}</small></div>)}
      </div>
      <div className="row wrap" style={{ margin: '16px 0 14px' }}>
        <input className="input" style={{ flex: '1 1 220px', maxWidth: 320 }} placeholder="Search user, action, record, IP…" value={f.q} onChange={(e) => set('q', e.target.value)} aria-label="Search" />
        <select className="input" style={{ width: 'auto' }} value={f.kind} onChange={(e) => set('kind', e.target.value)} aria-label="Type"><option value="">Type: all</option>{Object.keys(KINDS).map((k) => <option key={k}>{k}</option>)}</select>
        <select className="input" style={{ width: 'auto' }} value={f.module} onChange={(e) => set('module', e.target.value)} aria-label="Module"><option value="">Module: all</option>{modules.map((k) => <option key={k}>{k}</option>)}</select>
        <select className="input" style={{ width: 'auto' }} value={f.role} onChange={(e) => set('role', e.target.value)} aria-label="Role"><option value="">Role: all</option>{['admin', 'manager', 'receptionist', 'housekeeping', 'guest'].map((k) => <option key={k}>{k}</option>)}</select>
        <label className="row muted" style={{ gap: 6 }}>From<input className="input" type="date" style={{ width: 'auto' }} value={f.from} onChange={(e) => set('from', e.target.value)} /></label>
        <label className="row muted" style={{ gap: 6 }}>To<input className="input" type="date" style={{ width: 'auto' }} value={f.to} onChange={(e) => set('to', e.target.value)} /></label>
        {(f.q || f.kind || f.module || f.role || f.from || f.to) && <button className="btn sm" onClick={() => { setF({ q: '', kind: '', module: '', role: '', from: '', to: '' }); setLimit(60); }}>Clear</button>}
        <span className="muted">{view.length} event{view.length === 1 ? '' : 's'}</span>
      </div>
      {err && <p className="err">{err}</p>}
      {rows === null ? <Spinner /> : !view.length ? <div className="card"><Empty>No history matches these filters.</Empty></div> : (
        <div className="audit">
          {groups.map((g) => <section key={g.k}>
            <h3 className="audit-day">{dayLabel(g.k)}<small>{g.items.length} event{g.items.length === 1 ? '' : 's'}</small></h3>
            <div className="card audit-list">{g.items.map((r) => { const [I, cls] = KINDS[r.kind || 'Update'] || KINDS.Update; return (
              <div key={r._id} className="audit-row">
                <time>{timeFmt(r.createdAt)}</time>
                <span className={`audit-ic badge ${cls}`}><I size={14} /></span>
                <div className="audit-main">
                  <div><b>{r.action}</b>{r.target ? <> · <span className="audit-target">{r.target}</span></> : null}</div>
                  {r.details && <div className="muted audit-det">{r.details}</div>}
                <small className="muted">{r.userName || 'System'}{r.role ? ` (${r.role})` : ''}{byId[r.hotel]?.name ? ` · ${byId[r.hotel].name}` : ''}{r.ip ? ` · IP ${r.ip}` : ''}{r.location ? ` · ${r.location}` : ''}</small>
                </div>
                <span className={`badge ${cls}`}>{r.kind || 'Update'}</span>
              </div>); })}</div>
          </section>)}
          {view.length > limit && <div className="empty"><button className="btn" onClick={() => setLimit(limit + 80)}>Show more ({view.length - limit} left)</button></div>}
        </div>)}
    </>
  );
}
