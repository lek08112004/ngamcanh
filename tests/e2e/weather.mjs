// Weather (weather.js and its readers): kinds blend, rain becomes snow in winter, "always clear",
// at least four minutes each, the light under cloud, stars behind it, no rain drawn in the cabin,
// the rain's sound, wind and wet ground, a room's host decides, kept per device. (How it looks: pictures, not checks.)
import { BASE, check, errorsOf, launch, sleep } from '../lib/harness.mjs';

export default async function weatherCheck() {
  const b = await launch({ size: [1100, 700] });
  const W = (js) => b.eval(`(() => { const w = __av.weather; ${js} })()`);
  try {
    await b.goto(`${BASE}/?auto=view&q=low&debug=1&cloud=0&hour=12&season=summer&x=2&z=6`);
    await b.waitFor('window.__av && __av.started()', 60000, 'the scene to start');
    await sleep(800);
    await b.eval('__av.audio.init()');
    const before = await W(`return { kind: w.kind, cloud: w.cloud }`);
    await W(`w.set('rain', 1)`);
    await sleep(1500);
    const mid = await W(`return { kind: w.kind, cloud: w.cloud, rain: w.rain, left: w.left }`);
    check(before.cloud === 0 && mid.kind === 'rain' && mid.cloud > 0 && mid.cloud < 0.2 && mid.left >= 236, `a change of weather blends in over time (cloud ${mid.cloud.toFixed(2)} after 1.5 s) and then holds at least four minutes (${Math.round(mid.left)} s)`);
    await W(`for (let i = 0; i < 60; i++) w.update(1, 1)`);
    const full = await W(`return { cloud: w.cloud, rain: w.rain }`);
    check(full.cloud > 0.99 && full.rain > 0.99 && await b.eval('__av.rain.visible'), 'after its blend the rain falls (the drops are drawn)');
    await sleep(600);
    check(await b.eval('__av.audio.rainGain && __av.audio.rainGain.gain.value > 0.01'), 'and it is heard (through the outdoor filter)');
    // winter: rain is snow
    await W(`w.set('rain', 3)`);
    check(await W(`return w.kind`) === 'snow', 'in winter a rainy spell falls as snow');
    await W(`w.set('snow', 1)`);
    check(await W(`return w.kind`) === 'rain', 'outside winter a snowy spell falls as rain');
    // always clear
    await b.eval(`document.getElementById('qMore').click()`); await sleep(300);
    await b.eval(`document.getElementById('mset-world').click(); document.querySelector('#weatherChips [data-v="clear"]').click()`); await sleep(200);
    await b.key('keyDown', 'Escape'); await b.key('keyUp', 'Escape');
    await W(`for (let i = 0; i < 60; i++) w.update(1, 1)`);
    check(await W(`return w.kind === 'clear' && w.cloud === 0 && w.rain === 0`) && await b.eval(`__av.store.get('settings.weather')`) === 'clear', '"Luôn quang đãng": the sky clears and stays clear (kept on this device)');
    check(!(await b.eval('__av.store.syncDoc().settings.weather')), 'it is this device\'s own (not in the cloud copy)');
    await b.eval(`__av.weather.mode = 'auto'; __av.store.set('settings.weather', 'auto')`);
    // the light under cloud, the stars behind it (at night)
    await b.goto(`${BASE}/?auto=view&q=low&debug=1&cloud=0&hour=22.5&season=autumn&x=2&z=6&weather=clear`);
    await b.waitFor('window.__av && __av.started()', 60000, 'the scene to start'); await sleep(1500);
    const starGain = `(() => { let g = 0; __av.scene.traverse((o) => { if (o.material && o.material.uniforms && o.material.uniforms.uStarGain) g = o.material.uniforms.uStarGain.value; }); return g; })()`;
    const starsClear = await b.eval(starGain);
    await W(`w.set('cloudy', 2); for (let i = 0; i < 60; i++) w.update(1, 2)`); await sleep(800);
    const starsCloud = await b.eval(starGain);
    check(starsClear > 0 && starsCloud < starsClear * 0.3, `under cloud at night the stars fade (${starsClear.toFixed(2)} → ${starsCloud.toFixed(2)})`);
    await b.goto(`${BASE}/?auto=view&q=low&debug=1&cloud=0&hour=12&season=summer&x=2&z=6&weather=clear`);
    await b.waitFor('window.__av && __av.started()', 60000, 'the scene to start'); await sleep(1200);
    const sunClear = await b.eval(`(() => { let v = 0; __av.scene.traverse((o) => { if (o.isDirectionalLight) v = Math.max(v, o.intensity); }); return v; })()`);
    await W(`w.set('cloudy', 1); for (let i = 0; i < 60; i++) w.update(1, 1)`); await sleep(600);
    const sunCloud = await b.eval(`(() => { let v = 0; __av.scene.traverse((o) => { if (o.isDirectionalLight) v = Math.max(v, o.intensity); }); return v; })()`);
    check(sunClear > 0 && sunCloud < sunClear * 0.35, `under cloud the direct sun is a fraction of itself (${sunClear.toFixed(1)} → ${sunCloud.toFixed(1)}), the light comes from the sky`);
    // the cabin: no rain drawn inside (the room is its own layer)
    await W(`w.set('rain', 1); for (let i = 0; i < 60; i++) w.update(1, 1)`);
    await b.eval('__av.camBase.set(-9.5, 0, -10); __av.enterCabin()');
    await b.waitFor('__av.indoor.on', 8000, 'the cabin');
    check(await b.eval('(__av.camera.layers.mask & __av.rain.layers.mask) === 0'), 'inside the cabin the rain is not drawn (its layer is not the room\'s)');
    await sleep(2500);
    check(await b.eval(`__av.audio._shelter === 'cabin'`), 'and the rain is heard through the cabin\'s walls (the shelter filter)');
    await b.eval('__av.leaveCabin()'); await b.waitFor('!__av.indoor.on', 8000, 'out of the cabin');
    // the second half: wind per kind, the ground soaks in rain and dries after, never wet in winter,
    // and the shaders get it (uWeather: x wet, y wind, z cloud, w rain)
    const uW = `(() => { let v = null; __av.scene.traverse((o) => { const u = o.material && o.material.uniforms; if (!v && u && u.uWeather) v = u.uWeather.value.toArray(); }); return v; })()`;
    await W(`w.set('clear', 1); for (let i = 0; i < 60; i++) w.update(1, 1); w.wet = 0`);
    const calm = await W(`return w.wind`);
    await W(`w.set('rain', 1); for (let i = 0; i < 60; i++) w.update(1, 1)`);
    const windy = await W(`return w.wind`);
    check(windy > calm + 0.3, `rain brings wind (${calm.toFixed(2)} → ${windy.toFixed(2)})`);
    await W(`for (let i = 0; i < 120; i++) w.update(1, 1)`);
    const soaked = await W(`return w.wet`);
    check(soaked > 0.9, `two more minutes of rain soak the ground (wet ${soaked.toFixed(2)})`);
    await sleep(500);
    const u1 = await b.eval(uW);
    check(u1 && u1[0] > 0.85 && u1[1] > 0.5 && u1[2] > 0.95 && u1[3] > 0.95, `the shaders are told (uWeather ${u1 && u1.map((x) => x.toFixed(2)).join(', ')})`);
    await W(`w.set('clear', 1); for (let i = 0; i < 120; i++) w.update(1, 1)`);
    const drying = await W(`return w.wet`);
    check(drying < soaked && drying > 0.2, `after the rain it dries slowly (wet ${drying.toFixed(2)} two minutes later)`);
    await W(`w.wet = 0; w.set('rain', 3); for (let i = 0; i < 120; i++) w.update(1, 3)`);
    check(await W(`return w.wet`) === 0, 'in winter nothing gets wet (it snows)');
    await W(`w.set('clear', 1); for (let i = 0; i < 60; i++) w.update(1, 1); w.wet = 0`);
    // a room's host decides
    await b.eval(`__av.party.onEvent('world', { day: true, mood: 0, wx: 'fog' })`);
    await W(`for (let i = 0; i < 5; i++) w.update(1, 1)`);
    check(await W(`return w.kind`) === 'fog', 'in a shared room the host\'s weather is followed');
    await W(`w.follow = ''`);
    const errs = errorsOf(b);
    check(!errs.length, `no console errors${errs.slice(0, 3).map((l) => '\n    ' + l).join('')}`);
  } finally { await b.close(); }
}
