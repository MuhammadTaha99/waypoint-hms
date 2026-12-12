import { useEffect, useState } from 'react';
import { Crown, Sun } from 'lucide-react';
import { THEMES, applyTheme, getTheme } from '../utils/theme.js';

const ICON = { basic: Sun, luxury: Crown };
/* Basic / Luxury switch (icons only). Shown in the panel top bar and on the public site. */
export default function ThemeSwitch() {
  const [t, setT] = useState(getTheme);
  useEffect(() => { const f = () => setT(getTheme()); window.addEventListener('wp-theme', f); return () => window.removeEventListener('wp-theme', f); }, []);
  return (
    <div className="themesw" role="radiogroup" aria-label="Theme">
      {THEMES.map(([k, label]) => { const I = ICON[k]; return <button key={k} type="button" role="radio" aria-checked={t === k} className={t === k ? 'on' : ''} title={`${label} mode`} aria-label={`${label} mode`} onClick={() => applyTheme(k)}><I size={16} /></button>; })}
    </div>
  );
}
