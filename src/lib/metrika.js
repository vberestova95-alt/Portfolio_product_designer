/*
 * Yandex.Metrika, started from code rather than from index.html so that it only
 * loads after the visitor agrees (see consent.js). The loader is Yandex's own
 * snippet. public/404.html and public/500.html carry the same one inline.
 *
 * vseisele.site (the AI build) has a counter of its own (user, 2026-12-07);
 * the main portfolio keeps the old one.
 */
const COUNTER_ID = import.meta.env.VITE_AI_ONLY === 'true' ? 114939079 : 110240395;

export function startMetrika() {
  if (typeof window === 'undefined' || window.ym) {
    return;
  }
  const src = `https://mc.yandex.ru/metrika/tag.js?id=${COUNTER_ID}`;

  (function (m, e, t, r, i, k, a) {
    m[i] =
      m[i] ||
      function () {
        (m[i].a = m[i].a || []).push(arguments);
      };
    m[i].l = 1 * new Date();
    for (let j = 0; j < e.scripts.length; j += 1) {
      if (e.scripts[j].src === r) {
        return;
      }
    }
    k = e.createElement(t);
    a = e.getElementsByTagName(t)[0];
    k.async = 1;
    k.src = r;
    a.parentNode.insertBefore(k, a);
  })(window, document, 'script', src, 'ym');

  window.ym(COUNTER_ID, 'init', {
    ssr: true,
    webvisor: true,
    clickmap: true,
    ecommerce: 'dataLayer',
    referrer: document.referrer,
    url: window.location.href,
    accurateTrackBounce: true,
    trackLinks: true,
  });
}
