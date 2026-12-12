// IP address -> "City, Country". Cached for one hour. Never throws.
const cache = new Map();
const HOUR = 60 * 60 * 1000;
const PRIVATE = /^(127\.|10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.|::1$|f[cd][0-9a-f]{2}:|fe80:)/i;

exports.locate = async (raw) => {
  const ip = String(raw || '').split(',')[0].trim().replace(/^::ffff:/, '');
  if (!ip || PRIVATE.test(ip)) return '';

  const hit = cache.get(ip);
  if (hit && Date.now() - hit.at < HOUR) return hit.value;

  try {
    const res = await fetch(`https://ipwho.is/${encodeURIComponent(ip)}`, { signal: AbortSignal.timeout(2500) });
    const data = await res.json();
    if (!data.success) return '';
    const value = [data.city, data.country].filter(Boolean).join(', ');
    cache.set(ip, { value, at: Date.now() });
    return value;
  } catch {
    return '';
  }
};