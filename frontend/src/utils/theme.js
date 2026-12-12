// Two display modes: luxury (navy + champagne gold, the default) and basic (warm terracotta). The choice is saved per browser.
export const THEMES = [['basic', 'Basic'], ['luxury', 'Luxury']];
const KEY = 'wp_theme3'; // bumped: everyone starts on Luxury (navy + gold) again; a choice made after this is remembered
const DEFAULT = 'luxury';
export const getTheme = () => { try { const t = localStorage.getItem(KEY); return THEMES.some(([k]) => k === t) ? t : DEFAULT; } catch { return DEFAULT; } };
export const applyTheme = (t) => {
  document.documentElement.dataset.theme = t;
  const meta = document.querySelector('meta[name="theme-color"]'); if (meta) meta.content = t === 'luxury' ? '#0b1426' : '#2b2118';
  try { localStorage.setItem(KEY, t); } catch { /* storage blocked: the choice just lasts for this visit */ }
  window.dispatchEvent(new Event('wp-theme'));
};
