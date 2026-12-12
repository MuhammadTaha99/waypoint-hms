import { useCallback, useEffect, useMemo, useState } from 'react';
import { Download, Pencil, Plus, Search, Trash2 } from 'lucide-react';
import { api } from '../services/api.js';
import { useAuth } from '../context/AuthContext.jsx';
import { useHotels } from '../context/HotelContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import { useAsk } from './Ask.jsx';
import { Badge, Empty, Field, Modal, Spinner, dateFmt, money } from './ui.jsx';
import { checkField, validateForm } from '../utils/validate.js';
import { Avatar } from './Avatar.jsx';

export function PageHead({ title, sub, children }) {
  return <div className="ph row sp wrap"><div><h1>{title}</h1>{sub && <p>{sub}</p>}</div><div className="row wrap">{children}</div></div>;
}

/* One form control for every field type; `ref` fields load their options from the API. */
export function FieldInput({ f, values, set, error, onBlur }) {
  const [opts, setOpts] = useState(f.options || []); const { active } = useHotels(); const { user } = useAuth();
  useEffect(() => { if (f.type === 'ref') api.list(f.resource, { hotel: user?.role === 'guest' ? active : values.hotel || undefined, ...(f.params || {}) }).then((rows) => setOpts(rows.map((r) => ({ value: r._id, label: f.format ? f.format(r) : r[f.labelKey || 'name'], row: r })))).catch(() => {}); }, [f.type, f.resource, values.hotel, active]); // eslint-disable-line
  const v = values[f.name] ?? ''; const common = { id: f.name, placeholder: f.placeholder, disabled: f.disabled, className: error ? 'invalid' : '', 'aria-invalid': !!error, onBlur: () => onBlur?.(f.name) };
  let input;
  if (f.type === 'select' || f.type === 'ref') input = <select {...common} value={v} onChange={(e) => { set(f.name, e.target.value); const o = opts.find((x) => String(x.value ?? x) === e.target.value); if (f.onPick && o?.row) f.onPick(o.row, set); }}><option value="">{f.placeholder || 'Select…'}</option>{opts.map((o) => <option key={o.value ?? o} value={o.value ?? o}>{o.label ?? o}</option>)}</select>;
  else if (f.type === 'textarea') input = <textarea {...common} rows={3} maxLength={f.maxLength || 1000} value={v} onChange={(e) => set(f.name, e.target.value)} />;
  else if (f.type === 'checkbox') input = <label className="row" style={{ gap: 8 }}><input type="checkbox" style={{ width: 18 }} checked={!!values[f.name]} onChange={(e) => set(f.name, e.target.checked)} /> <span className="muted">{f.hint || 'Yes'}</span></label>;
  else input = <input {...common} type={f.type === 'email' || f.type === 'tel' || f.type === 'password' || f.type === 'number' || f.type === 'date' || f.type === 'time' ? f.type : 'text'} inputMode={f.type === 'number' ? 'decimal' : undefined} min={f.min} step={f.step} maxLength={f.type === 'number' ? undefined : (f.maxLength || 200)} value={v} onChange={(e) => set(f.name, f.type === 'number' ? (e.target.value === '' ? '' : Number(e.target.value)) : e.target.value)} />;
  return <Field label={f.label} required={f.required} error={error} hint={f.help}>{input}</Field>;
}

const cell = (c, r, ctx) => (c.avatar ? <div className="row" style={{ gap: 10 }}><Avatar user={r} size={32} /><b>{r[c.key]}</b></div> : c.render ? c.render(r, ctx) : c.badge ? <Badge>{r[c.key]}</Badge> : c.money ? money(r[c.key]) : c.date ? dateFmt(r[c.key]) : (r[c.key] ?? '-'));

export default function ResourcePage({ cfg }) {
  const { user } = useAuth(); const { byId, active, hotels } = useHotels(); const toast = useToast(); const ask = useAsk();
  const [rows, setRows] = useState(null); const [error, setError] = useState(''); const [q, setQ] = useState(''); const [filters, setFilters] = useState({}); const [edit, setEdit] = useState(null); const [limit, setLimit] = useState(40); const [ui, setUi] = useState(null);
  const isAdmin = user.role === 'admin'; const guest = user.role === 'guest';
  const scopedByHotel = cfg.hotelScoped !== false && !['hotels', 'users', 'notifications'].includes(cfg.resource);
  const params = useMemo(() => ({ ...(cfg.params || {}), ...(guest && cfg.guestHotel ? { hotel: active } : {}) }), [cfg.params, guest, cfg.guestHotel, active]);
  const load = useCallback(async () => { try { setError(''); setRows(await api.list(cfg.resource, params)); } catch (e) { setError(e.message); setRows([]); } }, [cfg.resource, params]);
  useEffect(() => { setRows(null); load(); }, [load]);
  useEffect(() => { const f = () => load(); window.addEventListener('wp-reviews-changed', f); return () => window.removeEventListener('wp-reviews-changed', f); }, [load]);
  const ctx = { reload: load, toast, ask, byId, user, hotels, show: setUi };

  const view = useMemo(() => {
    let r = rows || []; if (cfg.clientFilter) r = r.filter(cfg.clientFilter);
    Object.entries(filters).forEach(([k, v]) => v && (r = r.filter((x) => String(x[k]) === v)));
    if (q.trim()) { const t = q.toLowerCase(); r = r.filter((x) => Object.values(x).some((v) => typeof v === 'string' && v.toLowerCase().includes(t))); }
    return r;
  }, [rows, cfg.clientFilter, filters, q]);

  const fields = useMemo(() => { const f = [...(cfg.fields || [])]; if (isAdmin && scopedByHotel && cfg.fields) f.unshift({ name: 'hotel', label: 'Hotel', type: 'select', required: true, options: hotels.map((h) => ({ value: h._id, label: `${h.name} · ${h.city}` })) }); return f; }, [cfg.fields, isAdmin, scopedByHotel, hotels]);
  const visibleFields = () => fields.filter((f) => (edit.id ? !f.createOnly : true) && (!f.when || f.when(edit.values)) && !(edit.locked && (f.name === 'status' || f.name === 'role')));
  const save = async (e) => {
    e.preventDefault(); setError('');
    const errs = validateForm(visibleFields(), edit.values);
    if (Object.keys(errs).length) { setEdit((s) => ({ ...s, errors: errs, error: '' })); setTimeout(() => document.querySelector('.modal .invalid')?.focus(), 30); return; }
    try {
      const body = { ...edit.values }; if (edit.id) await api.update(cfg.resource, edit.id, body); else { if (guest && cfg.guestHotel) body.hotel = active; await api.create(cfg.resource, body); }
      toast(edit.id ? 'Saved.' : (cfg.createdMsg || 'Created.'), 'good'); setEdit(null); load();
    } catch (err) { setEdit((s) => ({ ...s, error: err.message })); }
  };
  const del = async (r) => { if (!window.confirm('Delete this record? This cannot be undone.')) return; try { await api.remove(cfg.resource, r._id); toast('Deleted.', 'good'); load(); } catch (e) { toast(e.message, 'bad'); } };
  const exportCsv = () => {
    const cols = cfg.columns.filter((c) => c.key); const esc = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
    const csv = [cols.map((c) => esc(c.label)).join(','), ...view.map((r) => cols.map((c) => esc(r[c.key])).join(','))].join('\n');
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv' })); a.download = `${cfg.resource}-${new Date().toISOString().slice(0, 10)}.csv`; a.click();
  };
  const hasActs = cfg.edit || cfg.remove || cfg.actions?.length;
  const shown = view.slice(0, limit);

  return (
    <>
      <PageHead title={cfg.title} sub={cfg.sub}>
        {cfg.headExtra?.(ctx)}
        {cfg.exportable && <button className="btn" onClick={exportCsv}><Download size={16} />Export (Excel/CSV)</button>}
        {cfg.create && <button className="btn primary" onClick={() => setEdit({ values: { ...(cfg.defaults || {}) } })}><Plus size={16} />{cfg.create}</button>}
      </PageHead>
      <div className="row wrap" style={{ marginBottom: 14 }}>
        <div style={{ position: 'relative', flex: '1 1 240px', maxWidth: 360 }}><Search size={16} style={{ position: 'absolute', left: 12, top: 12, color: 'var(--muted)' }} /><input className="input" style={{ paddingLeft: 36 }} placeholder="Search…" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search" /></div>
        {(cfg.filters || []).map((f) => <select key={f.key} className="input" style={{ width: 'auto' }} value={filters[f.key] || ''} onChange={(e) => setFilters({ ...filters, [f.key]: e.target.value })} aria-label={f.label}><option value="">{f.label}: all</option>{f.options.map((o) => <option key={o}>{o}</option>)}</select>)}
        <span className="muted">{view.length} record{view.length === 1 ? '' : 's'}</span>
      </div>
      {error && <p className="err" style={{ marginBottom: 10 }}>{error}</p>}
      {rows === null ? <Spinner /> : !view.length ? <div className="card"><Empty>{cfg.empty || 'No records found.'}</Empty></div> : (
        <div className={`tablewrap ${cfg.cards ? 'stackable' : ''}`}><table><thead><tr>
          {isAdmin && scopedByHotel && <th>Hotel</th>}{cfg.columns.map((c) => <th key={c.label}>{c.label}</th>)}{hasActs && <th />}</tr></thead>
          <tbody>{shown.map((r) => <tr key={r._id}>
            {isAdmin && scopedByHotel && <td className="muted">{byId[r.hotel]?.name || '-'}</td>}
            {cfg.columns.map((c) => <td key={c.label} data-label={c.label}>{cell(c, r, ctx)}</td>)}
            {hasActs && <td className="actcell"><div className={`acts ${cfg.actsClass || ''}`}>
              {(cfg.actions || []).filter((a) => !a.show || a.show(r, user)).map((a) => <button key={a.label} className={`btn sm ${a.primary ? 'primary' : ''} ${a.danger ? 'danger' : ''}`} onClick={async () => { try { await a.run(r, ctx); } catch (e) { toast(e.message, 'bad'); } }}>{a.icon}{a.label}</button>)}
              {cfg.edit && (!cfg.canEdit || cfg.canEdit(r, user)) && <button className="btn sm" aria-label="Edit" onClick={() => setEdit({ id: r._id, values: { ...r }, locked: cfg.resource === 'users' && r.role === 'admin' })}><Pencil size={14} /></button>}
              {cfg.remove && !(cfg.resource === 'users' && r.role === 'admin') && <button className="btn sm danger" aria-label="Delete" onClick={() => del(r)}><Trash2 size={14} /></button>}
            </div></td>}
          </tr>)}</tbody></table>
          {view.length > limit && <div className="empty"><button className="btn" onClick={() => setLimit(limit + 60)}>Show more ({view.length - limit} left)</button></div>}
        </div>)}
      {ui}
      {edit && <Modal title={edit.id ? `Edit ${cfg.noun || 'record'}` : cfg.create} onClose={() => setEdit(null)}>
        <form noValidate onSubmit={save} className="stack" style={{ gap: 14 }}>
          <div className="grid2">{visibleFields().map((f) => <div key={f.name} style={f.full || f.type === 'textarea' ? { gridColumn: '1/-1' } : {}}><FieldInput f={f} values={edit.values} error={edit.errors?.[f.name]} onBlur={(k) => setEdit((s) => { const m = checkField(f, s.values[k], s.values); return { ...s, errors: { ...(s.errors || {}), [k]: m } }; })} set={(k, v) => setEdit((s) => ({ ...s, values: { ...s.values, [k]: v }, errors: { ...(s.errors || {}), [k]: '' } }))} /></div>)}</div>
          {edit.error && <p className="err" role="alert">⚠ {edit.error}</p>}
          <div className="row" style={{ justifyContent: 'flex-end' }}><button type="button" className="btn" onClick={() => setEdit(null)}>Cancel</button><button className="btn primary">Save</button></div>
        </form></Modal>}
    </>
  );
}
