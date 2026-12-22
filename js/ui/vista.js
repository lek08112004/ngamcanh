// A small picture of the valley as it is now (hour, season, moon or sun, the camp's lights), drawn as
// SVG at the head of the menu's first page. Drawn once when that page is shown; nothing moves.
const NS = 'http://www.w3.org/2000/svg';
const W = 800, H = 230;
// [hour, top of the sky, the sky at the ridge, how dark the land is 0..1]
const SKY = [[0, '#0d1230', '#2a2f57', 0.86], [4.5, '#141a3f', '#4a416e', 0.80], [6.2, '#5a6ba8', '#f3a683', 0.42], [8, '#6fa6dc', '#dfeaf0', 0.05],
  [15, '#5c9bd8', '#dceaf2', 0], [17.6, '#6a7ab8', '#f7b27a', 0.30], [19, '#3a3a72', '#d9776a', 0.60], [20.5, '#141a40', '#4c4474', 0.82], [24, '#0d1230', '#2a2f57', 0.86]];
const LAND = [['#7f93a8', '#5f7f68', '#4d7a45'], ['#7c93ad', '#4f7a55', '#3f7a38'], ['#8d8fa3', '#8a7448', '#94702f'], ['#a9b7c9', '#c3cfdb', '#e4eaf1']];   // far range, hills, meadow
const FLOWERS = [['#e8506a', '#f6c945', '#c77ad0'], ['#e8542f', '#8a76d0', '#f0a5c0'], ['#e9b23c', '#c4573a', '#e8dcc4'], ['#c78bb0', '#ffffff', '#c78bb0']];
const hex = (c) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16));
const mix = (a, b, k) => { const p = hex(a), q = hex(b); return `#${p.map((v, i) => Math.round(v + (q[i] - v) * k).toString(16).padStart(2, '0')).join('')}`; };
/** the same picture every time: numbers from a seed */
const roll = (s) => () => { s = (s * 16807) % 2147483647; return s / 2147483647; };

/** state: { hour 0..24, season 0..3 }; returns an <svg> (decorative: hidden from screen readers) */
export function vista({ hour, season }) {
  const i = Math.max(0, SKY.findIndex((k) => k[0] > hour) - 1), a = SKY[i], b = SKY[i + 1] || a, k = b === a ? 0 : (hour - a[0]) / (b[0] - a[0]);
  const top = mix(a[1], b[1], k), low = mix(a[2], b[2], k), dark = a[3] + (b[3] - a[3]) * k, rnd = roll(7);
  const shade = (c, d = 1) => mix(mix(c, '#141a38', dark * d), low, 0.10);
  const svg = document.createElementNS(NS, 'svg');
  svg.setAttribute('viewBox', `0 0 ${W} ${H}`); svg.setAttribute('preserveAspectRatio', 'xMidYMax slice'); svg.setAttribute('aria-hidden', 'true'); svg.setAttribute('class', 'vista');
  const put = (tag, at, into = svg) => { const e = document.createElementNS(NS, tag); for (const n in at) e.setAttribute(n, at[n]); into.append(e); return e; };
  const g = put('linearGradient', { id: 'vistaSky', x1: 0, y1: 0, x2: 0, y2: 1 }, put('defs', {}));
  put('stop', { offset: 0, 'stop-color': top }, g); put('stop', { offset: 0.72, 'stop-color': low }, g);
  put('rect', { width: W, height: H, fill: 'url(#vistaSky)' });
  if (dark > 0.55) {
    for (let n = 0; n < 70; n++) put('circle', { cx: (rnd() * W).toFixed(1), cy: (rnd() * 120).toFixed(1), r: (0.5 + rnd() * 0.9).toFixed(2), fill: '#fff6e2', opacity: ((0.3 + 0.7 * rnd()) * (dark - 0.55) * 3).toFixed(2) });
    if (dark > 0.75) for (const [y, c, o] of [[64, '#7ff0b8', 0.24], [52, '#b79cf0', 0.16]]) put('path', { d: `M250 ${y + 30}C340 ${y - 34} 430 ${y + 34} 540 ${y - 8}S720 ${y - 30} 830 ${y + 6}V${y + 40}C720 ${y + 6} 640 ${y + 44} 540 ${y + 34}S340 ${y + 16} 250 ${y + 30}Z`, fill: c, opacity: o });
  }
  // the sun goes from the east (right) over to the north-west (left); by night a moon
  const up = hour > 5 && hour < 19, u = up ? (hour - 5) / 14 : ((hour + 5) % 24) / 10;
  const x = 760 - 700 * u, y = 150 - 118 * Math.sin(Math.PI * Math.min(1, Math.max(0, u)));
  put('circle', { cx: x, cy: y, r: up ? 34 : 20, fill: up ? '#fff0c4' : '#dfe6ff', opacity: 0.22 }); put('circle', { cx: x, cy: y, r: up ? 15 : 10, fill: up ? '#fff3d2' : '#f1f3ff' });
  const [far, hill, near] = LAND[season] || LAND[0];
  put('path', { d: 'M0 150 60 112 96 128 150 78 196 118 236 104 290 136 352 96 398 124 452 108 506 138 560 92 604 70 650 104 700 88 752 120 800 104V230H0Z', fill: shade(mix(far, low, 0.35), 0.8) });
  put('path', { d: 'M0 170C90 140 180 150 260 164S430 176 520 158 700 146 800 160V230H0Z', fill: shade(hill) });
  put('path', { d: 'M392 164C420 176 372 184 410 198S470 214 452 230H380C400 212 356 204 352 194S400 178 384 164Z', fill: mix(low, season === 3 ? '#e8eef6' : '#7fb0d0', 0.45), opacity: 0.85 });
  put('path', { d: 'M0 200C120 184 240 196 350 206S600 202 800 188V230H0Z', fill: shade(near) });
  // the cabin with its lit windows, the tent, the fire
  const wood = shade('#5b3a26'), glow = dark > 0.25 ? '#ffd58c' : shade('#cfe0ea');
  put('path', { d: 'M104 196V172H176V196Z', fill: wood }); put('path', { d: 'M94 175 140 148 186 175 180 178 140 156 100 178Z', fill: shade(season === 3 ? '#eef2f7' : '#52743a') });
  for (const wx of [114, 150]) put('rect', { x: wx, y: 178, width: 12, height: 10, fill: glow });
  put('path', { d: 'M636 200 664 164 700 198Z', fill: dark > 0.25 ? '#e9a24c' : shade('#d9a35c') }); put('path', { d: 'M664 164 672 199 684 198Z', fill: shade('#8a5a2a') });
  if (dark > 0.25) put('circle', { cx: 600, cy: 196, r: 26, fill: '#ffb45e', opacity: 0.25 });
  put('path', { d: 'M593 201C588 192 599 188 599 178 607 186 612 193 606 201Z', fill: '#ffb45e' });
  for (let n = 0; n < 90; n++) { const c = FLOWERS[season][(rnd() * 3) | 0]; put('circle', { cx: (rnd() * W).toFixed(1), cy: (210 + rnd() * 20).toFixed(1), r: (1.6 + rnd() * 2).toFixed(1), fill: shade(c, 0.75) }); }
  return svg;
}
