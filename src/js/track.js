// Anonymous visit tracking for tracked application links.
//
// Each dream-job application links to cooperyang.com/p/NNNN (a 4-digit code).
// The code is kept for the rest of that browser tab's visit, so every page the
// reader opens afterwards is credited to the same application. Nothing
// personal is stored: no cookies, no IP address, and the visit id is random
// and lives only in sessionStorage (it is gone when the tab closes).
//
// Events: view (page opened), leave (time on page), resume (resume opened),
// expand (a "Read more" section opened), out (external link clicked).

const ENDPOINT = '/api/t';

function store(kind) {
  try {
    return kind === 'local' ? window.localStorage : window.sessionStorage;
  } catch (e) {
    return null;
  }
}

function rid() {
  const a = new Uint8Array(8);
  (window.crypto || {}).getRandomValues ? crypto.getRandomValues(a) : a.forEach((_, i) => (a[i] = Math.random() * 256));
  return Array.from(a, (b) => b.toString(16).padStart(2, '0')).join('');
}

export function initTrack() {
  const host = location.hostname;
  if (host === 'localhost' || host === '127.0.0.1' || host.endsWith('.local')) return;

  const local = store('local');
  const sess = store('session');

  // The owner's own browser: visiting /stats sets this flag, so Cooper's own
  // clicks never pollute the numbers.
  if (local && local.getItem('cy_owner') === '1') return;
  if (/bot|crawl|spider|preview|headless|lighthouse/i.test(navigator.userAgent)) return;

  const m = location.pathname.match(/^\/p\/(\d{4})\/?$/);
  if (m && sess) sess.setItem('cy_code', m[1]);
  const code = (sess && sess.getItem('cy_code')) || '';

  let sid = sess && sess.getItem('cy_sid');
  if (!sid) {
    sid = rid();
    if (sess) sess.setItem('cy_sid', sid);
  }

  let refHost = '';
  try {
    if (document.referrer) {
      const r = new URL(document.referrer);
      if (r.hostname !== host) refHost = r.hostname;
    }
  } catch (e) {}

  const path = m ? '/' : location.pathname.replace(/\.html$/, '') || '/';

  const send = (type, extra = {}) => {
    const body = JSON.stringify({ type, code, sid, path, ref: refHost, ...extra });
    try {
      if (navigator.sendBeacon) {
        navigator.sendBeacon(ENDPOINT, new Blob([body], { type: 'text/plain' }));
        return;
      }
    } catch (e) {}
    fetch(ENDPOINT, { method: 'POST', body, keepalive: true }).catch(() => {});
  };
  window.__cyTrack = send;

  send('view');

  // Time on page: count only while the tab is visible.
  let shownAt = document.visibilityState === 'visible' ? Date.now() : 0;
  let total = 0;
  let sentLeave = false;
  const flush = () => {
    if (shownAt) {
      total += Date.now() - shownAt;
      shownAt = 0;
    }
  };
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') {
      flush();
      if (!sentLeave && total > 0) {
        sentLeave = true;
        send('leave', { ms: Math.min(total, 60 * 60 * 1000) });
      }
    } else {
      shownAt = Date.now();
      total = 0; // each 'leave' reports only the time since the last one
      sentLeave = false;
    }
  });

  document.addEventListener(
    'click',
    (e) => {
      const a = e.target.closest && e.target.closest('a[href]');
      if (!a) return;
      const href = a.getAttribute('href') || '';
      if (/Resume_CooperYang\.pdf/i.test(href)) send('resume');
      else if (/^https?:\/\//.test(href) && !href.includes(host)) {
        let h = '';
        try {
          h = new URL(href).hostname;
        } catch (err) {}
        send('out', { label: h });
      }
    },
    true
  );
}
