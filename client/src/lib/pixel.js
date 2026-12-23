// Meta (Facebook) Pixel — loaded only on the public marketing pages (landing, sign-up, terms, help), never inside the app.
let loadedId = null;
export function loadPixel(id) {
  if (!id || typeof window === 'undefined' || loadedId === id) return false;
  loadedId = id;
  if (!window.fbq) {
    const n = function () { n.callMethod ? n.callMethod.apply(n, arguments) : n.queue.push(arguments); };
    n.queue = []; n.loaded = true; n.version = '2.0'; n.push = n;
    window.fbq = n; if (!window._fbq) window._fbq = n;
    const s = document.createElement('script'); s.async = true; s.src = 'https://connect.facebook.net/en_US/fbevents.js';
    document.head.appendChild(s);
  }
  window.fbq('init', id);
  window.fbq('track', 'PageView');
  return true; // first load already counted this page view
}
export function pixelTrack(event, params) {
  if (loadedId && window.fbq) window.fbq('track', event, params);
}
export function pixelPageView() {
  if (loadedId && window.fbq) window.fbq('track', 'PageView');
}
