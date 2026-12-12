import { useEffect, useState } from 'react';
import { Bell, Check, Download } from 'lucide-react';
import { api, DEMO } from '../services/api.js';
import { useAuth } from '../context/AuthContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import { Badge, Empty, Field, Spinner, dateFmt } from '../components/ui.jsx';
import { PageHead } from '../components/ResourcePage.jsx';
import { PhotoPicker } from '../components/Avatar.jsx';
import { nameError, passwordError, passwordScore, phoneError } from '../utils/validate.js';

export function Notifications() {
  const [rows, setRows] = useState(null); const toast = useToast();
  const load = () => api.list('notifications').then(setRows); useEffect(() => { load(); }, []);
  const read = async (r) => { await api.update('notifications', r._id, { read: true }); load(); window.dispatchEvent(new Event('wp-notif')); };
  const all = async () => { await Promise.all(rows.filter((r) => !r.read).map((r) => api.update('notifications', r._id, { read: true }))); toast('All marked as read.', 'good'); load(); window.dispatchEvent(new Event('wp-notif')); };
  return (<><PageHead title="Notifications" sub="Bookings, requests, stock alerts and updates."><button className="btn" onClick={all}><Check size={16} />Mark all read</button></PageHead>
    {!rows ? <Spinner /> : !rows.length ? <div className="card"><Empty>You're all caught up.</Empty></div> : <div className="stack" style={{ gap: 10 }}>{rows.map((r) => <div key={r._id} className="card row sp" style={r.read ? { opacity: .6 } : { borderColor: 'rgba(181,83,47,.4)' }}><div className="row"><Bell size={18} className="gold" /><div><b>{r.title}</b><div className="muted">{r.message}</div><small className="muted">{dateFmt(r.createdAt)}</small></div></div>{!r.read && <button className="btn sm" onClick={() => read(r)}>Mark read</button>}</div>)}</div>}</>);
}

export function Profile() {
  const { user, updateProfile } = useAuth(); const toast = useToast();
  const [v, setV] = useState({ name: user.name, phone: user.phone || '', preferences: user.preferences || '' }); const [pw, setPw] = useState({ currentPassword: '', newPassword: '', confirm: '' });
  const [e1, setE1] = useState({}); const [e2, setE2] = useState({}); const [err, setErr] = useState(''); const [busy, setBusy] = useState(false); const [photoBusy, setPhotoBusy] = useState(false);
  const save = async (e) => {
    e.preventDefault(); const er = { name: nameError(v.name), phone: phoneError(v.phone) }; if ((v.preferences || '').length > 500) er.preferences = 'Preferences are too long (max 500 characters).';
    const clean = Object.fromEntries(Object.entries(er).filter(([, m]) => m)); setE1(clean); if (Object.keys(clean).length) return;
    setBusy(true); try { await updateProfile({ name: v.name.trim(), phone: v.phone.trim(), preferences: v.preferences }); toast('Profile saved.', 'good'); } catch (x) { toast(x.message, 'bad'); } setBusy(false);
  };
  const photo = async (data) => { setPhotoBusy(true); try { await updateProfile({ photo: data }); toast(data ? 'Photo updated.' : 'Photo removed.', 'good'); } catch (x) { toast(x.message, 'bad'); } setPhotoBusy(false); };
  const change = async (e) => {
    e.preventDefault(); setErr('');
    const er = { currentPassword: pw.currentPassword ? '' : 'Enter your current password.', newPassword: passwordError(pw.newPassword, 'New password') || (pw.newPassword === pw.currentPassword ? 'Choose a password different from the current one.' : ''), confirm: pw.confirm !== pw.newPassword ? 'Passwords do not match.' : '' };
    const clean = Object.fromEntries(Object.entries(er).filter(([, m]) => m)); setE2(clean); if (Object.keys(clean).length) return;
    try { await api.changePassword({ currentPassword: pw.currentPassword, newPassword: pw.newPassword }); setPw({ currentPassword: '', newPassword: '', confirm: '' }); toast('Password changed. A confirmation email was sent.', 'good'); } catch (x) { setErr(x.message); }
  };
  const score = passwordScore(pw.newPassword);
  return (<><PageHead title="Profile, photo & password" sub={`${user.email} · ${user.role}`} /><div className="cols">
    <form noValidate className="card stack" style={{ gap: 14 }} onSubmit={save}>
      <div className="field"><label>Profile photo</label><PhotoPicker name={user.name} value={user.photo} onChange={photo} />{photoBusy && <span className="hint">Saving photo…</span>}</div>
      <Field label="Full name" required error={e1.name}><input className={e1.name ? 'invalid' : ''} value={v.name} maxLength={60} onChange={(e) => setV({ ...v, name: e.target.value })} /></Field>
      <Field label="Phone" error={e1.phone} hint="Example: 0300 1234567"><input className={e1.phone ? 'invalid' : ''} type="tel" value={v.phone} onChange={(e) => setV({ ...v, phone: e.target.value })} /></Field>
      {user.role === 'guest' && <Field label="Preferences (pillow type, diet, floor…)" error={e1.preferences}><textarea className={e1.preferences ? 'invalid' : ''} rows={3} value={v.preferences} onChange={(e) => setV({ ...v, preferences: e.target.value })} /></Field>}
      <button className="btn primary" disabled={busy}>{busy ? 'Saving…' : 'Save profile'}</button></form>
    <form noValidate className="card stack" style={{ gap: 14 }} onSubmit={change}><h3 className="h3">Change password</h3>
      <Field label="Current password" required error={e2.currentPassword}><input className={e2.currentPassword ? 'invalid' : ''} type="password" autoComplete="current-password" value={pw.currentPassword} onChange={(e) => setPw({ ...pw, currentPassword: e.target.value })} /></Field>
      <Field label="New password" required error={e2.newPassword} hint="At least 8 characters with a letter and a number."><input className={e2.newPassword ? 'invalid' : ''} type="password" autoComplete="new-password" value={pw.newPassword} onChange={(e) => setPw({ ...pw, newPassword: e.target.value })} />{pw.newPassword && <div className="pw-meter" aria-hidden="true">{[1, 2, 3, 4].map((i) => <i key={i} className={score >= i ? `on${score}` : ''} />)}</div>}</Field>
      <Field label="Confirm new password" required error={e2.confirm}><input className={e2.confirm ? 'invalid' : ''} type="password" autoComplete="new-password" value={pw.confirm} onChange={(e) => setPw({ ...pw, confirm: e.target.value })} /></Field>
      {err && <p className="err" role="alert">⚠ {err}</p>}<button className="btn primary">Update password</button></form></div></>);
}

export function System() {
  const [h, setH] = useState(null); const toast = useToast();
  useEffect(() => { api.health().then(setH).catch((e) => setH({ ok: false, error: e.message })); }, []);
  const backup = async () => { try { const b = await api.backup(); const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = `waypoint-backup-${new Date().toISOString().slice(0, 10)}.json`; a.click(); toast('Backup downloaded.', 'good'); } catch (e) { toast(e.message, 'bad'); } };
  return (<><PageHead title="Backup & system settings" sub="Server health and data export." /><div className="cols">
    <div className="card stack" style={{ gap: 10 }}><h3 className="h3">System status</h3>{!h ? <Spinner /> : <><div className="row sp"><span>API</span><Badge>{h.ok ? 'Active' : 'Closed'}</Badge></div><div className="row sp"><span>Database</span><Badge>{h.database || 'unknown'}</Badge></div><div className="row sp"><span>Email (SMTP)</span><Badge>{h.email === 'configured' || h.email === 'simulated' ? 'Active' : 'Closed'}</Badge></div><div className="row sp"><span>Mode</span><Badge>{DEMO ? 'Demo (in-browser)' : 'Live'}</Badge></div>{h.email === 'not configured' && <p className="err">Email is off: set MAIL_USER and MAIL_PASS in backend/.env.</p>}</>}</div>
    <div className="card stack" style={{ gap: 12 }}><h3 className="h3">Backup</h3><p className="muted">Download every collection (hotels, rooms, bookings, invoices, staff…) as one JSON file. For automatic backups also enable Atlas Cloud Backup.</p><button className="btn primary" onClick={backup}><Download size={16} />Download backup</button></div></div></>);
}
