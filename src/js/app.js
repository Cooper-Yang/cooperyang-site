import '../css/app.css';
import { initReveal } from './reveal.js';
import { initIndexPreview } from './indexPreview.js';
import { initReel } from './reel.js';
import { initCodeBlocks } from './codeblock.js';
import { initChapterNav } from './chapterNav.js';
import { initTrack } from './track.js';

// Plain native scrolling and the system cursor: the site should feel like a
// museum catalogue, not a demo reel. (Lenis smooth-scroll and the custom
// cursor were removed in the Dec 2026 restyle.)

document.addEventListener('DOMContentLoaded', () => {
  initTrack();
  initReveal();
  initIndexPreview();
  initReel();
  initCodeBlocks();
  initChapterNav(null);
  initMoreToggles();
});

// "Read more" sections: <details class="more"> blocks hold the in-depth
// explanation; the summary paragraph and pictures stay visible. Opening one
// is remembered for the session so Back doesn't collapse it again.
function initMoreToggles() {
  const all = Array.from(document.querySelectorAll('details.more'));
  all.forEach((d, i) => {
    const key = `more:${location.pathname}:${i}`;
    try {
      if (sessionStorage.getItem(key) === '1') d.open = true;
    } catch (e) {}
    d.addEventListener('toggle', () => {
      try {
        sessionStorage.setItem(key, d.open ? '1' : '0');
      } catch (e) {}
      if (d.open && window.__cyTrack) window.__cyTrack('expand', { label: d.dataset.label || String(i) });
    });
  });
}
