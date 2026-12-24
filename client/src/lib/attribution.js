// Remembers where a visitor came from (ad campaign / referrer) for the length of the browser session, so the sign-up
// can be attributed even when it happens a few pages after the landing. Nothing personal is stored.
const KEY = 'cw_attr';
export const browserTz = () => { try { return Intl.DateTimeFormat().resolvedOptions().timeZone; } catch { return undefined; } };
export function captureAttribution() {
  try {
    const q = new URLSearchParams(window.location.search); const cur = JSON.parse(sessionStorage.getItem(KEY) || 'null') || {};
    const next = { ...cur };
    for (const k of ['utm_source', 'utm_medium', 'utm_campaign', 'utm_content', 'fbclid']) if (q.get(k)) next[k] = q.get(k).slice(0, 190);
    if (!next.referrer && document.referrer && !document.referrer.startsWith(window.location.origin)) next.referrer = document.referrer.slice(0, 290);
    if (!next.landing) next.landing = (window.location.pathname + window.location.search).slice(0, 290);
    sessionStorage.setItem(KEY, JSON.stringify(next));
  } catch { /* ignore */ }
}
export function getAttribution() { try { return JSON.parse(sessionStorage.getItem(KEY) || 'null') || undefined; } catch { return undefined; } }
