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
// explanation. They always start folded; opening one is tracked for stats.
function initMoreToggles() {
  document.querySelectorAll('details.more').forEach((d, i) => {
    d.open = false;
    d.addEventListener('toggle', () => {
      if (d.open && window.__cyTrack) window.__cyTrack('expand', { label: d.dataset.label || String(i) });
    });
  });
}
