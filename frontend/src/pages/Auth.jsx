import { useMemo, useRef, useState } from 'react';
import { Link, Navigate, useLocation, useNavigate, useParams } from 'react-router-dom';
import { motion } from 'framer-motion';
import { ArrowRight, Eye, EyeOff, Loader2 } from 'lucide-react';
import { api, DEMO } from '../services/api.js';
import { useAuth } from '../context/AuthContext.jsx';
import { useHotels } from '../context/HotelContext.jsx';
import { Field, Img } from '../components/ui.jsx';
import { Logo } from '../components/Layout.jsx';
import { PhotoPicker } from '../components/Avatar.jsx';
import { emailError, nameError, passwordError, passwordScore, phoneError } from '../utils/validate.js';
import { homeFor } from './panels.jsx';

const DEMOS = [['Admin', 'admin@gmail.com'], ['Manager', 'manager@gmail.com'], ['Receptionist', 'reception@gmail.com'], ['Housekeeping', 'housekeeping@gmail.com'], ['Guest', 'guest@gmail.com']];
const SHOW_DEMOS = DEMO || import.meta.env.DEV || import.meta.env.VITE_DEMO_LOGINS === '1';
const COPY = { login: ['Welcome back', 'Sign in to your Waypoint account.'], register: ['Create your account', 'Book luxury stays across Pakistan.'], forgot: ['Forgot password?', "Enter your email and we'll send you a reset link."], reset: ['Choose a new password', 'Use at least 8 characters with a letter and a number.'] };
const STRENGTH = ['Too weak', 'Weak', 'Fair', 'Good', 'Strong'];

export default function Auth({ mode }) {
  const { login, register, updateProfile, user } = useAuth(); const nav = useNavigate(); const loc = useLocation(); const { token } = useParams(); const { hotels } = useHotels();
  const [v, setV] = useState({ name: '', email: '', phone: '', password: '', confirm: '', photo: '' }); const [keep, setKeep] = useState(true);
  const [show, setShow] = useState(false); const [err, setErr] = useState(''); const [ok, setOk] = useState(''); const [busy, setBusy] = useState(false); const [touched, setTouched] = useState({}); const formRef = useRef(null);
  const set = (k) => (e) => setV((s) => ({ ...s, [k]: e.target.value }));
  const blur = (k) => () => setTouched((t) => ({ ...t, [k]: true }));

  // every rule for every mode lives here
  const errors = useMemo(() => {
    const e = {};
    if (mode === 'register') { e.name = nameError(v.name); e.phone = phoneError(v.phone); }
    if (mode !== 'reset') e.email = emailError(v.email);
    if (mode === 'login') e.password = v.password ? '' : 'Password is required.';
    if (mode === 'register' || mode === 'reset') { e.password = passwordError(v.password, mode === 'reset' ? 'New password' : 'Password'); e.confirm = !v.confirm ? 'Please confirm your password.' : v.confirm !== v.password ? 'Passwords do not match.' : ''; }
    return Object.fromEntries(Object.entries(e).filter(([, m]) => m));
  }, [mode, v]);
  const shown = (k) => (touched[k] || touched._all) && errors[k];
  const cls = (k) => (shown(k) ? 'invalid' : touched[k] && v[k] && !errors[k] ? 'valid' : '');

  const after = (u) => nav(loc.state?.next || homeFor(u.role), { replace: true });
  const submit = async (e, creds) => {
    e?.preventDefault(); setErr(''); setOk('');
    if (!creds && Object.keys(errors).length) { setTouched({ _all: true }); formRef.current?.querySelector('.invalid')?.focus(); return; }
    setBusy(true);
    try {
      if (mode === 'login') after(await login(creds?.email || v.email.trim(), creds?.password || v.password, keep));
      else if (mode === 'register') { const u = await register({ name: v.name.trim(), email: v.email.trim(), phone: v.phone.trim(), password: v.password }); if (v.photo) { try { await updateProfile({ photo: v.photo }); } catch { /* photo can be added later from the profile page */ } } after(u); }
      else if (mode === 'forgot') setOk(await api.forgot(v.email.trim()) + (DEMO ? ' (Demo: open the inbox button, bottom-right.)' : ' Check your inbox (and spam folder).'));
      else { setOk(await api.reset(token, v.password)); setTimeout(() => nav('/login'), 1800); }
    } catch (x) { setErr(x.message); }
    setBusy(false);
  };
  if (user && mode !== 'reset') return <Navigate to={loc.state?.next || homeFor(user.role)} replace />;
  const score = passwordScore(v.password);
  const pw = (id, label, k, auto) => (
    <Field label={label} required error={shown(k)}><div style={{ position: 'relative' }}><input id={id} className={cls(k)} type={show ? 'text' : 'password'} value={v[k]} onChange={set(k)} onBlur={blur(k)} autoComplete={auto} aria-invalid={!!shown(k)} /><button type="button" className="btn sm ghost" style={{ position: 'absolute', right: 4, top: 3 }} onClick={() => setShow(!show)} aria-label={show ? 'Hide password' : 'Show password'}>{show ? <EyeOff size={16} /> : <Eye size={16} />}</button></div>
      {(mode === 'register' || mode === 'reset') && k === 'password' && v.password && <><div className="pw-meter" aria-hidden="true">{[1, 2, 3, 4].map((i) => <i key={i} className={score >= i ? `on${score}` : ''} />)}</div><span className="hint">Strength: {STRENGTH[score]}</span></>}</Field>
  );
  return (
    <div className="auth pub">
      <div className="vis"><Img src={hotels[2]?.image} seed="auth" kind="city" style={{ position: 'absolute', inset: 0 }} /><div style={{ position: 'absolute', inset: 0, background: 'linear-gradient(0deg,rgba(9,14,26,.92),rgba(9,14,26,.2))' }} />
        <motion.div style={{ position: 'relative' }} initial={{ opacity: 0, y: 30 }} animate={{ opacity: 1, y: 0 }}><Logo /><h2 style={{ fontSize: '3.2rem', lineHeight: 1.05, marginTop: 16 }}>Where every stay<br /><em className="gold">feels like arrival.</em></h2><p className="muted" style={{ marginTop: 12 }}>Karachi · Lahore · Islamabad · Murree · Multan</p></motion.div></div>
      <div className="form"><motion.form ref={formRef} noValidate className="box stack" style={{ gap: 15 }} onSubmit={submit} initial={{ opacity: 0, x: 30 }} animate={{ opacity: 1, x: 0 }} key={mode}>
        <div><h2 style={{ fontSize: '2.4rem' }}>{COPY[mode][0]}</h2><p className="muted">{COPY[mode][1]}</p></div>
        {mode === 'register' && <Field label="Full name" required error={shown('name')}><input className={cls('name')} value={v.name} onChange={set('name')} onBlur={blur('name')} autoComplete="name" maxLength={60} aria-invalid={!!shown('name')} /></Field>}
        {mode !== 'reset' && <Field label="Email" required error={shown('email')}><input className={cls('email')} type="email" value={v.email} onChange={set('email')} onBlur={blur('email')} autoComplete="email" aria-invalid={!!shown('email')} /></Field>}
        {mode === 'register' && <Field label="Phone (optional)" error={shown('phone')} hint="Example: 0300 1234567"><input className={cls('phone')} type="tel" value={v.phone} onChange={set('phone')} onBlur={blur('phone')} autoComplete="tel" aria-invalid={!!shown('phone')} /></Field>}
        {mode !== 'forgot' && pw('pw', mode === 'reset' ? 'New password' : 'Password', 'password', mode === 'login' ? 'current-password' : 'new-password')}
        {(mode === 'register' || mode === 'reset') && <Field label="Confirm password" required error={shown('confirm')}><input className={cls('confirm')} type={show ? 'text' : 'password'} value={v.confirm} onChange={set('confirm')} onBlur={blur('confirm')} autoComplete="new-password" aria-invalid={!!shown('confirm')} /></Field>}
        {mode === 'register' && <div className="field"><label>Profile photo (optional)</label><PhotoPicker name={v.name} value={v.photo} onChange={(photo) => setV((s) => ({ ...s, photo }))} /></div>}
        {mode === 'login' && <label className="row" style={{ gap: 8, textTransform: 'none', letterSpacing: 0, fontSize: '.88rem', cursor: 'pointer' }}><input type="checkbox" style={{ width: 17 }} checked={keep} onChange={(e) => setKeep(e.target.checked)} />Keep me signed in on this device</label>}
        {err && <p className="err" role="alert">⚠ {err}</p>}{ok && <p style={{ color: 'var(--good)' }} role="status">✔ {ok}</p>}
        <button className={`btn primary lg auth-btn lux${busy ? ' busy' : ''}`} disabled={busy}>{busy ? <><Loader2 size={18} className="spin" />Please wait…</> : <>{{ login: 'Sign in', register: 'Create account', forgot: 'Send reset link', reset: 'Reset password' }[mode]}<ArrowRight size={18} className="arr" /></>}</button>
        <div className="row sp wrap muted">{mode === 'login' ? <><Link to="/forgot-password" className="gold">Forgot password?</Link><span>New here? <Link to="/register" className="gold">Register</Link></span></> : <Link to="/login" className="gold">← Back to sign in</Link>}</div>
        {mode === 'login' && SHOW_DEMOS && <div className="card" style={{ padding: 14 }}><p className="muted" style={{ fontSize: '.78rem', marginBottom: 8 }}>Demo accounts (password <b>Waypoint@123</b>)</p><div className="chips">{DEMOS.map(([l, e]) => <button type="button" key={e} className="chip" onClick={() => submit(null, { email: e, password: 'Waypoint@123' })}>{l}</button>)}</div></div>}
      </motion.form></div>
    </div>
  );
}
