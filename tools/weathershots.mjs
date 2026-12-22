// Developer tool: pictures of the same views in each weather, on the real graphics card, to look at
// wet ground, puddles, gusts and cloud shadows. Serve the repo first (npm run serve).
//   node tools/weathershots.mjs [outdir] [q=high]
// Writes <outdir>/<view>-<weather>.png and prints any console error.
import { launch, sleep } from './lib/browser.mjs';
import { mkdirSync } from 'node:fs';

const BASE = process.env.BASE || 'http://127.0.0.1:8765';
const out = process.argv[2] || 'weathershots';
const q = process.argv[3] || 'high';
mkdirSync(out, { recursive: true });
const VIEWS = {
  walk: 'x=2&z=10&yaw=95&pitch=-14&hour=11&season=summer',        // the gravel walk to the garden
  puddle: 'x=5&z=9.4&yaw=95&pitch=-32&hour=14&season=summer',       // down at the walk: puddles and rings
  meadow: 'x=10&z=-14&yaw=30&pitch=-6&hour=10&season=spring',        // open grass: the gust fronts
  night: 'x=2&z=10&yaw=95&pitch=-14&hour=22.5&season=summer',
};
const b = await launch({ gpu: true, size: [1280, 720], port: Number(process.env.CDP || 9444) });
const ONLY = process.env.ONLY ? process.env.ONLY.split(',') : null;      // e.g. ONLY=puddle,walk
const KINDS = process.env.KINDS ? process.env.KINDS.split(',') : ['clear', 'cloudy', 'rain'];
for (const [name, v] of Object.entries(VIEWS)) {
  if (ONLY && !ONLY.includes(name)) continue;
  for (const w of KINDS) {
    await b.goto(`${BASE}/?auto=zen&q=${q}&debug=1&lens=0&weather=${w}&${v}`);
    await b.waitFor('window.__av && __av.started()', 60000, 'the scene to start');
    await sleep(3500);
    await b.shot(`${out}/${name}-${w}.png`);
    const info = await b.eval('JSON.stringify(window.__av.weather ? { kind: window.__av.weather.kind, wet: window.__av.weather.wet, wind: window.__av.weather.wind } : null)');
    console.log(name, w, info);
  }
}
const errs = b.logs.filter((l) => /error|EXCEPTION/i.test(l));
console.log(errs.length ? errs.join('\n') : 'no console errors');
await b.close();
