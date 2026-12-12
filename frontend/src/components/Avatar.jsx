import { useRef, useState } from 'react';
import { Camera, Trash2, UploadCloud } from 'lucide-react';

export const Avatar = ({ user, size = 36, ring, style }) => (
  <div className={`avatar ${ring ? 'ring-on' : ''}`} style={{ width: size, height: size, fontSize: size * .42, ...style }} title={user?.name}>
    {user?.photo ? <img src={user.photo} alt={user.name || 'Profile photo'} /> : (user?.name || '?').trim()[0]?.toUpperCase()}
  </div>
);

/* Check, resize and compress a photo in the browser (max 320px, white background so PNGs never turn black). */
export const ACCEPT = ['image/jpeg', 'image/png', 'image/webp'];
export function photoError(file) {
  if (!file) return 'Choose a photo first.';
  if (!ACCEPT.includes(file.type)) return 'Please choose a JPG, PNG or WebP image.';
  if (file.size > 8 * 1024 * 1024) return 'That photo is larger than 8 MB. Please pick a smaller one.';
  return '';
}
export const shrink = (file, max = 320) => new Promise((res, rej) => {
  const url = URL.createObjectURL(file); const img = new Image();
  img.onload = () => {
    const s = Math.min(1, max / Math.max(img.width, img.height)); const w = Math.max(1, Math.round(img.width * s)), h = Math.max(1, Math.round(img.height * s));
    const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, w, h); g.drawImage(img, 0, 0, w, h);
    URL.revokeObjectURL(url); res(c.toDataURL('image/jpeg', .85));
  };
  img.onerror = () => { URL.revokeObjectURL(url); rej(new Error('That file is not a readable image.')); };
  img.src = url;
});

/* Click-or-drop photo picker with live preview. onChange(dataUrl | '') */
export function PhotoPicker({ name, value, onChange, label = 'Profile photo' }) {
  const [err, setErr] = useState(''); const [over, setOver] = useState(false); const [busy, setBusy] = useState(false); const input = useRef(null);
  const take = async (file) => {
    const e = photoError(file); if (e) return setErr(e);
    setErr(''); setBusy(true); try { onChange(await shrink(file)); } catch (x) { setErr(x.message); } setBusy(false);
  };
  return (
    <div>
      <div className={`dropzone ${over ? 'over' : ''} ${err ? 'bad' : ''}`} role="button" tabIndex={0} aria-label={`${label}: click or drop an image`}
        onClick={() => input.current?.click()} onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && (e.preventDefault(), input.current?.click())}
        onDragOver={(e) => { e.preventDefault(); setOver(true); }} onDragLeave={() => setOver(false)} onDrop={(e) => { e.preventDefault(); setOver(false); take(e.dataTransfer.files?.[0]); }}>
        <Avatar user={{ name: name || '?', photo: value }} size={72} ring={!!value} />
        <div className="grow"><b>{busy ? 'Preparing photo…' : value ? 'Looking good! Click to change' : <><UploadCloud size={16} style={{ verticalAlign: -3 }} /> Upload a photo</>}</b><div className="muted" style={{ fontSize: '.82rem' }}>Click or drag a JPG, PNG or WebP here (up to 8 MB). It is resized automatically.</div></div>
        {value && <button type="button" className="btn sm danger" onClick={(e) => { e.stopPropagation(); onChange(''); setErr(''); }} aria-label="Remove photo"><Trash2 size={14} />Remove</button>}
        <input ref={input} type="file" accept={ACCEPT.join(',')} hidden onChange={(e) => { take(e.target.files?.[0]); e.target.value = ''; }} />
      </div>
      {err && <p className="err" role="alert" style={{ marginTop: 6 }}>⚠ {err}</p>}
    </div>
  );
}

/* Shown once after sign-in when the person has no profile photo yet. */
