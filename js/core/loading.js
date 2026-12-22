// The loading veil while main.js builds the valley. The inline script in index.html fills the first
// part of the bar as this site's modules arrive (window.__loadShow); the build steps move the rest.
// step() also hands the browser one frame, so the bar and the line under it are drawn between the
// heavy pieces of work (the build is otherwise one long task and nothing would be painted).

const line = document.getElementById('loaderStep');
const show = (f) => { if (window.__loadShow) window.__loadShow(f); };

/** say what is being built and move the bar to f (0..1); resolves after a frame has been drawn */
export function step(label, f) {
  if (line && navigator.onLine) line.textContent = label;
  show(f);
  return new Promise((done) => {
    let gone = false;
    const go = () => { if (!gone) { gone = true; done(); } };
    requestAnimationFrame(() => setTimeout(go, 0));
    setTimeout(go, 60);                                  // a hidden tab draws no frames: do not wait for one
  });
}

/** the first picture is on screen */
export function finished() { show(1); }
