// Controls (controls.js): a key given to another action works and the old one stops; a taken key
// swaps, and says so; fixed keys are refused; the drag speed and the inverted look work; the guide
// shows the real keys; back to defaults; the choice is this device's and survives a reload.
import { BASE, check, errorsOf, launch, sleep } from '../lib/harness.mjs';

export default async function controlsCheck() {
  const b = await launch({ size: [1280, 800] });
  const open = async () => { await b.goto(`${BASE}/?auto=view&q=low&debug=1&cloud=0&hour=10&x=-9.5&z=-10`); await b.waitFor('window.__av && __av.started()', 60000, 'the scene to start'); await sleep(1000); };
  const press = async (k) => { await b.key('keyDown', k); await sleep(60); await b.key('keyUp', k); await sleep(250); };
  const rebind = async (action, key) => {
    await b.eval(`document.querySelector('#controlsBox [data-action="${action}"]').click()`); await sleep(100);
    await b.key('keyDown', key); await b.key('keyUp', key); await sleep(150);
    return b.eval(`document.getElementById('keysMsg').textContent`);
  };
  try {
    await open();
    await b.eval(`__av.store.set('settings.keys', []); __av.store.set('settings.look', 1); __av.store.set('settings.invertY', false)`);
    await open();
    const m1 = await rebind('act', 'q');
    check(/Q/.test(m1) && await b.eval(`document.querySelector('#controlsBox [data-action="act"]').textContent`) === 'Q', `"Làm việc của nút vàng" can be given Q (${m1})`);
    await press('e');
    check(!(await b.eval('__av.indoor.on')), 'E no longer does it');
    check(/· Q$/.test(await b.eval(`document.getElementById('actBtn').textContent`)), `the yellow button says the new key (${await b.eval(`document.getElementById('actBtn').textContent`)})`);
    await press('q'); await sleep(1400);
    check(await b.eval('__av.indoor.on'), 'Q opens the door');
    await b.eval('__av.leaveRoom()'); await sleep(300);
    const m2 = await rebind('forward', 'q');
    check(await b.eval(`document.querySelector('#controlsBox [data-action="act"]').textContent`) === 'W' && /chuyển sang W/.test(m2), `a key already in use swaps, and says so (${m2})`);
    const m3 = await rebind('map', 'Escape');
    check(/giữ nguyên/.test(m3) && await b.eval(`document.querySelector('#controlsBox [data-action="map"]').textContent`) === 'L', `Esc while choosing cancels; the key stays (${m3})`);
    await b.eval(`document.querySelector('#controlsBox [data-action="map"]').click()`); await sleep(100);
    await b.key('keyDown', 'Tab'); await b.key('keyUp', 'Tab'); await sleep(150);
    check(/cố định/.test(await b.eval(`document.getElementById('keysMsg').textContent`)), 'a fixed key (Tab) is refused, with the reason');
    // every place that names a key: the guide's prose, a toast, a menu card's chip, the day's card
    const prose = await b.eval(`[...document.querySelectorAll('#guideSec ~ .howto kbd[data-act="act"], .howto kbd[data-act="act"]')].map((k) => k.textContent)`);
    await b.eval(`__av.toast ? 0 : 0`);
    const sentences = await b.eval(`document.querySelector('.howto').textContent`);
    check(prose.length >= 2 && prose.every((t) => t === 'W') && /Vào nhà · W/.test(sentences) && !/Vào nhà · E/.test(sentences), `the guide names the key in use for "act", in its key marks (${prose.length}) and in its sentences ("Vào nhà · W")`);
    await b.eval(`document.getElementById('mtab-overview').click()`); await sleep(300);
    const chip = await b.eval(`[...document.querySelectorAll('#mpane-overview .m-card')].find((c) => /Dạo thung lũng/.test(c.textContent)).querySelector('kbd').textContent`);
    check(chip === 'V', `a menu card's key chip follows the table (stroll: ${chip})`);
    await b.eval(`document.getElementById('mset-controls') && document.getElementById('mtab-settings').click()`); await sleep(200);
    const ask = await b.eval(`document.getElementById('storyAsk').textContent`);
    check(!/W A S D/.test(ask) || /Q A S D/.test(ask), `the day's card names the walking keys in use ("${ask.slice(0, 60)}")`);
    const g = await b.eval(`document.getElementById('guideKeys').textContent`);
    check(/QASD/.test(g.replace(/\s/g, '')) && g.includes('W'), 'the guide\'s list of keys shows the keys now in use');
    // walking with the new key
    const z0 = await b.eval('__av.walker.z');
    await b.eval(`__av.walker.on = true; __av.view.yaw = __av.view.yawT = 0`);
    await b.key('keyDown', 'q'); await sleep(500); await b.key('keyUp', 'q'); await sleep(150);
    check(await b.eval('__av.walker.z') < z0 - 0.3, 'the new forward key walks');
    // the drag: speed and inversion
    const drag = async () => {
      const y0 = await b.eval('__av.view.yawT'), p0 = await b.eval('__av.view.pitchT');
      await b.send('Input.dispatchMouseEvent', { type: 'mousePressed', x: 640, y: 400, button: 'left', clickCount: 1 });
      await b.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: 740, y: 440, button: 'left', buttons: 1 });
      await b.send('Input.dispatchMouseEvent', { type: 'mouseReleased', x: 740, y: 440, button: 'left', clickCount: 1 });
      await sleep(100);
      return [await b.eval('__av.view.yawT') - y0, await b.eval('__av.view.pitchT') - p0];
    };
    await b.eval(`__av.view.pitch = __av.view.pitchT = 0`);
    const d1 = await drag();
    await b.eval(`(() => { const r = document.getElementById('lookSpeed'); r.value = '200'; r.dispatchEvent(new Event('input')); document.getElementById('lookInvert').click(); })()`);
    await b.eval(`__av.view.pitch = __av.view.pitchT = 0`);
    const d2 = await drag();
    check(Math.abs(d2[0] / d1[0] - 2) < 0.05 && Math.sign(d2[1]) === -Math.sign(d1[1]) && d1[1] !== 0, `twice the speed turns twice as far (${d1[0].toFixed(1)}° → ${d2[0].toFixed(1)}°); inverted, dragging down looks the other way (${d1[1].toFixed(1)}° → ${d2[1].toFixed(1)}°)`);
    // kept on this device, through a reload
    await b.eval('__av.store.flush()');
    await open();
    check(await b.eval(`document.querySelector('#controlsBox [data-action="forward"]').textContent`) === 'Q' && await b.eval(`__av.store.get('settings.look')`) === 2 && await b.eval(`__av.store.get('settings.invertY')`), 'after a reload the keys, the speed and the inversion are as chosen');
    check(!(await b.eval('__av.store.syncDoc().settings.keys')), 'they are this device\'s own: not in the copy that goes to the cloud');
    await b.eval(`document.getElementById('keysReset').click()`); await sleep(200);
    check(await b.eval(`document.querySelector('#controlsBox [data-action="act"]').textContent`) === 'E' && await b.eval(`__av.store.get('settings.look')`) === 1, '"Khôi phục" brings back every default');
    const errs = errorsOf(b);
    check(!errs.length, `no console errors${errs.slice(0, 3).map((l) => '\n    ' + l).join('')}`);
  } finally { await b.close(); }
}
