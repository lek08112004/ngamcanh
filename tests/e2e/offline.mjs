// The loading veil and the offline copy (js/core/loading.js, js/core/offline.js, sw.js), on a server
// of this suite's own so that it can be switched off: the bar ends full and the veil goes; on
// localhost the worker stays off unless ?sw=1; with it the site's files and the CDN's three.js are
// kept (never private/); then, with the server gone, the valley opens again from the copy.
import { spawn } from 'node:child_process';
import { check, errorsOf, launch, sleep } from '../lib/harness.mjs';

const PORT = 8791;
const BASE = `http://127.0.0.1:${PORT}`;

const serve = () => spawn('python', ['-m', 'http.server', String(PORT), '--bind', '127.0.0.1'], { stdio: 'ignore' });

export default async function offlineCheck() {
  let server = serve();
  await sleep(1200);
  const b = await launch({ size: [1100, 700] });
  try {
    // without ?sw=1 on localhost: no worker
    await b.goto(`${BASE}/?auto=view&q=low&debug=1&cloud=0`);
    await b.waitFor('window.__av && __av.started()', 60000, 'the scene to start');
    await sleep(1500);
    const off = await b.eval(`navigator.serviceWorker.getRegistrations().then((r) => r.length)`);
    check(off === 0, `on localhost the offline copy stays off unless asked for (${off} workers)`);
    const veil = await b.eval(`({ at: window.__loadAt, now: document.getElementById('loader').getAttribute('aria-valuenow'), done: document.getElementById('loader').classList.contains('done'), want: Number(document.getElementById('loader').dataset.modules) })`);
    check(veil.at === 1 && veil.now === '100' && veil.done, `the loading bar ends full and the veil lifts (at ${veil.at}, aria ${veil.now})`);
    const early = await b.eval(`performance.getEntriesByType('resource').filter((e) => { const u = new URL(e.name); return u.origin === location.origin && /\\/js\\/.*\\.js$/.test(u.pathname); }).length`);
    check(early >= veil.want, `the page counted its own modules (${early} loaded, ${veil.want} expected before main.js)`);

    // with ?sw=1: the worker keeps the site and the CDN files
    await b.goto(`${BASE}/?auto=view&q=low&debug=1&cloud=0&sw=1`);
    await b.waitFor('window.__av && __av.started()', 60000, 'the scene to start (sw=1)');
    await b.waitFor(`caches.keys().then(async (k) => { if (!k.includes('aurora-vale-1')) return false; const c = await caches.open('aurora-vale-1'); const keys = (await c.keys()).map((r) => r.url); return keys.some((u) => u.includes('three.module.min.js')) && keys.some((u) => u.endsWith('/js/main.js')); })`, 40000, 'the offline copy to hold three.js and main.js');
    const kept = await b.eval(`caches.open('aurora-vale-1').then(async (c) => (await c.keys()).map((r) => r.url))`);
    check(kept.length >= 100, `the offline copy holds the page, every site file and the CDN's files (${kept.length} entries)`);
    check(!kept.some((u) => /\/(private|tests|tools)\//.test(u)), 'nothing from private/, tests/ or tools/ is kept');
    check(kept.some((u) => u.startsWith('https://unpkg.com/three@0.160.0/examples/jsm/postprocessing/')), 'three.js add-ons are kept too');

    // the server goes away: the valley still opens
    server.kill();
    server = null;
    await sleep(800);
    b.logs.length = 0;
    await b.goto(`${BASE}/?auto=view&q=low&debug=1&cloud=0&sw=1&hour=10`);
    await b.waitFor('window.__av && __av.started()', 60000, 'the scene to start with no server');
    await sleep(1500);
    const again = await b.eval(`({ hour: Math.round(__av.clock.hour), drawn: document.getElementById('loader').classList.contains('done') })`);
    check(again.drawn && again.hour === 10, `with the server gone the valley opens from the offline copy (hour ${again.hour})`);
    const errs = errorsOf(b).filter((l) => !/private\/|Failed to fetch|ERR_|net::/.test(l));
    check(errs.length === 0, `no console errors offline${errs.length ? ': ' + errs.slice(0, 3).join(' | ') : ''}`);
  } finally {
    await b.close();
    if (server) server.kill();
  }
}
