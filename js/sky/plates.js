// The plates of the myth chapters, drawn on a canvas (no image files): a deep indigo plate with a bronze Greek
// key (meander) border, a terracotta roundel with the chapter's scene in black-figure silhouettes
// (the manner of Attic vase painting: black shapes, details incised in the clay's colour), and the
// chapter's constellation in bronze beside it. Each chapter has its own scene. Nothing Egyptian or
// Norse is mixed in; the shapes are simple, but each says what happens in its chapter.
import { consById } from './constellations.js';

const INK = '#1c1511', CLAY = '#b8673c', CLAY2 = '#c97a4a', BRONZE = '#c9a15e', INDIGO = '#121a33';

// Each is drawn in a box of half-size u round (cx, cy), y down: black shapes with the details
// incised in the colour of the clay, thick round-capped strokes for limbs. Simple shapes, but each tells its chapter: a queen on
// a high-backed throne, a crowned king with a staff, a sea serpent over waves, a young woman
// chained to a rock, a winged sandal under a curved sword, a hunter with a raised club, a scorpion.
function drawEmblem(g, emblem, cx, cy, u) {
  g.save();
  g.translate(cx, cy);
  const fill = INK, line = '#e2a273', heavy = INK;
  g.fillStyle = fill; g.strokeStyle = line; g.lineWidth = Math.max(1.5, u * 0.025); g.lineJoin = 'round'; g.lineCap = 'round';
  const P = (pts, close = true) => { g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(x * u, y * u) : g.moveTo(x * u, y * u))); if (close) g.closePath(); };
  const shape = (pts) => { P(pts); g.fill(); g.stroke(); };
  const limb = (pts, w = 0.07) => { const lw = g.lineWidth; g.lineWidth = w * u; g.strokeStyle = heavy; P(pts, false); g.stroke(); g.lineWidth = lw; g.strokeStyle = line; };
  const head = (x, y, r = 0.11) => { g.beginPath(); g.arc(x * u, y * u, r * u, 0, Math.PI * 2); g.fill(); g.stroke(); };
  if (emblem === 'throne') {
    shape([[-0.55, 0.85], [-0.55, -0.85], [-0.38, -0.95], [-0.3, -0.1], [0.45, -0.1], [0.45, 0.85], [0.35, 0.85], [0.35, 0.08], [-0.42, 0.08], [-0.42, 0.85]]);
    shape([[-0.25, -0.12], [-0.2, -0.55], [0.08, -0.55], [0.12, -0.12], [0.45, -0.05], [0.42, 0.12], [0.02, 0.1], [0.0, 0.6], [-0.12, 0.6], [-0.15, 0.08]]);
    head(-0.06, -0.7); limb([[0.06, -0.48], [0.35, -0.62], [0.5, -0.75]], 0.06);
    g.beginPath(); g.ellipse(0.56 * u, -0.8 * u, 0.08 * u, 0.11 * u, 0.3, 0, Math.PI * 2); g.stroke();   // her mirror
  } else if (emblem === 'crown') {
    shape([[-0.3, -0.45], [0.3, -0.45], [0.42, 0.9], [-0.42, 0.9]]);
    head(0, -0.62);
    shape([[-0.13, -0.74], [-0.13, -0.92], [-0.06, -0.82], [0, -0.96], [0.06, -0.82], [0.13, -0.92], [0.13, -0.74]]);
    limb([[0.3, -0.3], [0.52, 0.0]], 0.07); limb([[0.58, -0.75], [0.58, 0.9]], 0.035);
    limb([[-0.3, -0.3], [-0.45, 0.1]], 0.07);
  } else if (emblem === 'wave') {
    // the serpent: an arched neck and head, two humps, a fin
    P([[-0.95, 0.35], [-0.75, 0.05], [-0.5, 0.35], [-0.3, -0.05], [-0.05, 0.35], [0.15, -0.35], [0.3, -0.75], [0.55, -0.85], [0.75, -0.72], [0.62, -0.6], [0.42, -0.55], [0.35, -0.2], [0.28, 0.35]], false);
    g.lineWidth = 0.13 * u; g.strokeStyle = heavy; g.stroke(); g.lineWidth = Math.max(1.5, u * 0.025); g.strokeStyle = line; g.stroke();
    shape([[0.05, -0.1], [0.2, -0.5], [0.28, -0.12]]);
    g.beginPath(); g.arc(0.6 * u, -0.76 * u, 0.025 * u, 0, Math.PI * 2); g.fillStyle = line; g.fill(); g.fillStyle = fill;
    for (let k = 0; k < 3; k++) { const y = 0.45 + k * 0.18; P(Array.from({ length: 23 }, (_, i) => [-1 + i * 0.09, y + Math.sin(i * 0.9 + k) * 0.05]), false); g.stroke(); }
  } else if (emblem === 'chain') {
    shape([[-0.9, 0.9], [-0.7, 0.2], [-0.35, -0.1], [-0.2, 0.35], [-0.35, 0.9]]);          // the rock
    shape([[0.02, -0.4], [0.24, -0.4], [0.3, 0.85], [-0.04, 0.85]]);                           // her robe
    head(0.13, -0.56);
    limb([[0.04, -0.32], [-0.25, -0.62], [-0.45, -0.55]], 0.05); limb([[0.22, -0.32], [0.55, -0.62]], 0.05);
    for (let k = 0; k < 4; k++) { g.beginPath(); g.ellipse((-0.55 - k * 0.09) * u, (-0.52 + k * 0.08) * u, 0.05 * u, 0.03 * u, 0.6, 0, Math.PI * 2); g.stroke(); }
    for (let k = 0; k < 3; k++) { g.beginPath(); g.ellipse((0.65 + k * 0.08) * u, (-0.66 + k * 0.1) * u, 0.05 * u, 0.03 * u, -0.6, 0, Math.PI * 2); g.stroke(); }
  } else if (emblem === 'sandal') {
    shape([[-0.7, 0.75], [0.55, 0.72], [0.7, 0.62], [0.6, 0.5], [-0.25, 0.48], [-0.4, 0.2], [-0.62, 0.25]]);   // the sandal
    for (let k = 0; k < 3; k++) shape([[-0.55, 0.3 - k * 0.04], [-0.95 + k * 0.08, -0.15 - k * 0.12], [-0.6 + k * 0.05, 0.12 - k * 0.06]]);   // its wing
    P([[0.2, 0.3], [0.3, -0.5], [0.15, -0.85], [0.42, -0.62], [0.38, -0.2], [0.26, 0.3]]); g.fill(); g.stroke();   // the curved blade
    limb([[0.1, 0.32], [0.38, 0.28]], 0.06);
  } else if (emblem === 'bow') {
    shape([[-0.18, -0.35], [0.18, -0.35], [0.26, 0.2], [-0.26, 0.2]]);
    limb([[-0.12, 0.2], [-0.3, 0.88]], 0.09); limb([[0.12, 0.2], [0.32, 0.88]], 0.09);
    head(0, -0.52, 0.12);
    limb([[0.16, -0.3], [0.45, -0.55], [0.55, -0.9]], 0.07);
    limb([[0.5, -0.65], [0.72, -0.98]], 0.1);                                                    // the club
    limb([[-0.16, -0.3], [-0.5, -0.4]], 0.07);
    shape([[-0.5, -0.65], [-0.68, -0.4], [-0.58, -0.05], [-0.45, -0.2], [-0.42, -0.5]]);          // the pelt held out
    g.beginPath(); g.moveTo(-0.26 * u, 0.02 * u); g.lineTo(0.26 * u, 0.02 * u); g.stroke();          // his belt
  } else if (emblem === 'sting') {
    for (let k = 0; k < 5; k++) { g.beginPath(); g.ellipse((-0.35 + k * 0.17) * u, 0.3 * u, 0.12 * u, 0.13 * u, 0, 0, Math.PI * 2); g.fill(); g.stroke(); }
    P([[0.45, 0.3], [0.7, 0.1], [0.8, -0.25], [0.65, -0.55], [0.42, -0.6]], false); g.lineWidth = 0.1 * u; g.strokeStyle = heavy; g.stroke(); g.lineWidth = Math.max(1.5, u * 0.025); g.strokeStyle = line; g.stroke();
    shape([[0.42, -0.6], [0.3, -0.5], [0.36, -0.72]]);                                         // the sting
    for (const sgn of [-1, 1]) {
      limb([[-0.48, 0.3 + sgn * 0.05], [-0.7, 0.3 + sgn * 0.25], [-0.85, 0.3 + sgn * 0.15]], 0.05);
      shape([[-0.85, 0.3 + sgn * 0.15], [-1.0, 0.3 + sgn * 0.22], [-0.98, 0.3 + sgn * 0.05], [-0.88, 0.3 + sgn * 0.08]]);
      for (let k = 0; k < 3; k++) limb([[-0.25 + k * 0.17, 0.3 + sgn * 0.12], [-0.2 + k * 0.17, 0.3 + sgn * 0.36]], 0.025);
    }
  }
  g.restore();
}

/** a Greek key band from x0 to x1 at y, cell size s */
function meander(g, x0, x1, y, s, color = BRONZE) {
  g.save(); g.strokeStyle = color; g.lineWidth = Math.max(1, s * 0.16); g.lineJoin = 'miter';
  g.beginPath();
  for (let x = x0; x + s <= x1; x += s) {
    // one unit of the key: up, right, down, left, down a little, right to the next
    g.moveTo(x, y + s * 0.5); g.lineTo(x, y - s * 0.5); g.lineTo(x + s * 0.75, y - s * 0.5); g.lineTo(x + s * 0.75, y + s * 0.15);
    g.lineTo(x + s * 0.35, y + s * 0.15); g.lineTo(x + s * 0.35, y - s * 0.12);
    g.moveTo(x, y + s * 0.5); g.lineTo(x + s, y + s * 0.5);
  }
  g.stroke(); g.restore();
}

/** the scenes of the Orpheus line, in the same drawing language */
function scene(g, art, cx, cy, u) {
  g.save(); g.translate(cx, cy);
  g.fillStyle = INK; g.strokeStyle = '#e2a273'; g.lineWidth = Math.max(1.2, u * 0.022); g.lineJoin = 'round'; g.lineCap = 'round';
  const P = (pts, close = true) => { g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(x * u, y * u) : g.moveTo(x * u, y * u))); if (close) g.closePath(); };
  const fillP = (pts) => { P(pts); g.fill(); };
  const limb = (pts, w) => { g.save(); g.lineWidth = w * u; g.strokeStyle = INK; P(pts, false); g.stroke(); g.restore(); };
  const head = (x, y, r = 0.1) => { g.beginPath(); g.arc(x * u, y * u, r * u, 0, Math.PI * 2); g.fill(); };
  const lyre = (x, y, s) => {
    // a tortoise-shell sound box, two curved horns, a cross-bar, seven strings
    g.save(); g.translate(x * u, y * u); g.scale(s, s);
    g.beginPath(); g.ellipse(0, 0.32 * u, 0.26 * u, 0.2 * u, 0, 0, Math.PI * 2); g.fill();
    for (let k = -2; k <= 2; k++) { g.beginPath(); g.moveTo(k * 0.09 * u, 0.2 * u); g.lineTo(k * 0.09 * u, 0.45 * u); g.stroke(); }   // the shell's plates, incised
    limb([[-0.2, 0.2], [-0.34, -0.15], [-0.22, -0.5]], 0.07); limb([[0.2, 0.2], [0.34, -0.15], [0.22, -0.5]], 0.07);
    limb([[-0.28, -0.38], [0.28, -0.38]], 0.05);
    g.save(); g.strokeStyle = '#e2a273'; g.lineWidth = Math.max(0.8, u * 0.008);
    for (let k = 0; k < 7; k++) { const sx = -0.15 + k * 0.05; g.beginPath(); g.moveTo(sx * u, -0.38 * u); g.lineTo(sx * u, 0.22 * u); g.stroke(); }
    g.restore(); g.restore();
  };
  if (art === 'tortoise') {
    // the infant Hermes (a small figure with a winged cap) holding the new lyre up; the tortoise beside
    fillP([[-0.55, 0.85], [-0.48, 0.2], [-0.3, 0.2], [-0.22, 0.85]]); head(-0.39, 0.05, 0.12);
    fillP([[-0.52, -0.06], [-0.39, -0.2], [-0.26, -0.06]]);                 // the cap
    fillP([[-0.27, -0.1], [-0.1, -0.24], [-0.16, -0.06]]);                  // its wing
    limb([[-0.3, 0.32], [-0.05, 0.12]], 0.07);
    lyre(0.2, -0.05, 0.9);
    g.beginPath(); g.ellipse(0.55 * u, 0.78 * u, 0.25 * u, 0.12 * u, 0, Math.PI, 0); g.fill();   // the tortoise
    head(0.83, 0.74, 0.06);
  } else if (art === 'lookback') {
    // Orpheus walking up, his head turned back; Eurydice behind him, fading
    fillP([[0.05, 0.85], [0.12, 0.05], [0.42, 0.05], [0.5, 0.85]]); head(0.22, -0.12, 0.12);
    g.save(); g.fillStyle = '#e2a273'; g.beginPath(); g.arc(0.15 * u, -0.13 * u, 0.02 * u, 0, Math.PI * 2); g.fill(); g.restore();   // his eye, looking back
    lyre(0.62, 0.05, 0.55);
    limb([[0.4, 0.15], [0.56, 0.2]], 0.06);
    g.save(); g.globalAlpha = 0.38;
    fillP([[-0.75, 0.85], [-0.68, 0.08], [-0.42, 0.08], [-0.36, 0.85]]); head(-0.55, -0.08, 0.11);
    limb([[-0.42, 0.18], [-0.14, 0.1]], 0.05);                              // her hand reaching
    g.restore();
    g.save(); g.strokeStyle = '#e2a273'; g.setLineDash([u * 0.03, u * 0.04]); P([[-0.95, 0.88], [-0.2, 0.88]], false); g.stroke(); g.restore();   // the shadow world's edge
  } else if (art === 'starlyre') {
    lyre(0, 0.05, 1.15);
    g.save(); g.fillStyle = '#f3dca8';
    for (const [x, y, r] of [[-0.62, -0.62, 0.035], [0.66, -0.5, 0.028], [-0.7, 0.3, 0.025], [0.7, 0.42, 0.03], [0.05, -0.82, 0.04]]) { g.beginPath(); g.arc(x * u, y * u, r * u, 0, Math.PI * 2); g.fill(); }
    g.restore();
  }
  g.restore();
}

/**
 * the chapter's plate on `canvas`: t from 0 to 1 draws it in (the figure's lines last)
 * chapter: { cons, emblem }
 */
export function drawPlate(canvas, chapter, t = 1) {
  const g = canvas.getContext('2d'), W = canvas.width, H = canvas.height;
  g.clearRect(0, 0, W, H);
  g.fillStyle = INDIGO; g.fillRect(0, 0, W, H);
  const s = Math.max(8, H * 0.06);
  meander(g, s * 0.6, W - s * 0.6, s * 0.9, s);
  meander(g, s * 0.6, W - s * 0.6, H - s * 0.9, s);
  // the roundel
  const R = Math.min(W * 0.27, H * 0.36), cx = W * 0.3, cy = H / 2;
  const rg = g.createRadialGradient(cx - R * 0.3, cy - R * 0.3, R * 0.1, cx, cy, R);
  rg.addColorStop(0, CLAY2); rg.addColorStop(1, CLAY);
  g.fillStyle = rg; g.beginPath(); g.arc(cx, cy, R, 0, Math.PI * 2); g.fill();
  g.strokeStyle = INK; g.lineWidth = Math.max(2, R * 0.035); g.beginPath(); g.arc(cx, cy, R * 0.97, 0, Math.PI * 2); g.stroke();
  g.save(); g.beginPath(); g.arc(cx, cy, R * 0.93, 0, Math.PI * 2); g.clip();
  g.globalAlpha = Math.min(1, t * 1.6);
  if (['tortoise', 'lookback', 'starlyre'].includes(chapter.emblem)) scene(g, chapter.emblem, cx, cy, R * 0.82);
  else drawEmblem(g, chapter.emblem, cx, cy, R * 0.8);
  g.restore();
  // the constellation, in bronze, its real shape
  const def = consById(chapter.cons);
  if (def) {
    const de0 = def.stars.reduce((a, p) => a + p[1], 0) / def.stars.length;
    const r0 = def.stars[0][0];
    const pts = def.stars.map(([ra, de]) => [-((ra - r0 + 36) % 24 - 12) * 15 * Math.cos(de0 * Math.PI / 180), de]);
    const xs = pts.map((p) => p[0]), ys = pts.map((p) => p[1]);
    const ext = Math.max(Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys)) || 1;
    const k = Math.min(W * 0.34, H * 0.62) / ext, mx = (Math.max(...xs) + Math.min(...xs)) / 2, my = (Math.max(...ys) + Math.min(...ys)) / 2;
    const P = ([x, y]) => [W * 0.74 + (x - mx) * k, H / 2 - (y - my) * k];
    g.strokeStyle = 'rgba(201,161,94,0.85)'; g.lineWidth = Math.max(1.2, H * 0.006);
    def.edges.forEach(([a, b], i) => {
      const f = Math.min(1, Math.max(0, t * (def.edges.length + 2) - i - 1));
      if (f <= 0) return;
      const [x0, y0] = P(pts[a]), [x1, y1] = P(pts[b]);
      g.beginPath(); g.moveTo(x0, y0); g.lineTo(x0 + (x1 - x0) * f, y0 + (y1 - y0) * f); g.stroke();
    });
    for (const p of pts) { const [x, y] = P(p); g.fillStyle = '#f6e7c2'; g.beginPath(); g.arc(x, y, Math.max(2, H * 0.013), 0, Math.PI * 2); g.fill(); }
  }
}
