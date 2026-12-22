// Music (music.js, audio.js): the synthesised violin rendered offline (level, clipping, rests,
// silence after the last phrase), and in the game: the modes, the two levels, a hidden tab that
// comes back without a backlog, mute, the music stepping back while fishing. Measured, not listened to.
import { BASE, check, errorsOf, launch, sleep } from '../lib/harness.mjs';

export default async function musicCheck() {
  const b = await launch({ size: [1100, 760] });
  try {
    await b.goto(`${BASE}/tools/labs/music-preview.html?measure=1`);
    await b.waitFor(`document.title === 'measured'`, 120000, 'the offline render');
    const m = await b.eval('window.__musicMeasure');
    console.log('     ', JSON.stringify(m));
    check(m.nanSamples === 0 && m.clippedSamples === 0 && m.peakDbfs < -3, `the violin alone: no broken or clipped samples, peak ${m.peakDbfs} dBFS, RMS ${m.rmsDbfs} dBFS`);
    check(m.soundingShare > 0.3 && m.soundingShare < 0.97, `it plays, with rests between phrases (sounding ${(m.soundingShare * 100).toFixed(0)} % of the time)`);
    check(m.tailAfterEndDbfs < -60, `after the last phrase it falls silent (${m.tailAfterEndDbfs} dBFS)`);
    // in the game
    await b.goto(`${BASE}/?auto=view&q=low&debug=1&cloud=0&hour=10&x=0&z=6`);
    await b.waitFor('window.__av && __av.started()', 60000, 'the scene to start');
    await sleep(1000);
    await b.eval('__av.audio.init(); __av.audio.resume()');
    await sleep(500);
    const st = await b.eval('__av.audio.ctx.state');
    await b.eval(`document.querySelector('#musicChips [data-v="violin"]').click()`);
    await sleep(2500);
    const v = await b.eval(`({ mode: __av.audio.mode, playing: !!(__av.audio.director && __av.audio.director.playing), saved: __av.store.get('settings.music'), pad: __av.audio.padBus.gain.value })`);
    check(v.mode === 'violin' && v.playing && v.saved === 'violin' && v.pad < 0.05, `"Violin tổng hợp (mộc)": the violin plays, the pad fades out, the choice is kept on this device (audio ${st})`);
    await b.eval('__av.audio.suspend()');
    const p0 = await b.eval('__av.audio.director.phrases');
    await sleep(4000);
    await b.eval('__av.audio.resume()');
    await sleep(1200);
    const p1 = await b.eval('__av.audio.director.phrases');
    check(p1 - p0 <= 2, `a hidden tab (the sound paused 4 s) comes back without a backlog of phrases (${p1 - p0} written on return)`);
    await b.eval(`__av.setMuted(true)`); await sleep(800);
    check(await b.eval('__av.audio.master.gain.value') < 0.01, 'mute silences everything at once (music included)');
    await b.eval(`__av.setMuted(false)`);
    await b.eval(`document.getElementById('musicVol').value = '40'; document.getElementById('musicVol').dispatchEvent(new Event('input'))`); await sleep(800);
    const mv = await b.eval('__av.audio.musicBus.gain.value'), nv = await b.eval('__av.audio.ambBus.gain.value');
    check(Math.abs(mv - 0.16) < 0.03 && nv > 0.95, `the music's level moves alone (music ${mv.toFixed(2)}, the valley's sounds ${nv.toFixed(2)})`);
    await b.goto(`${BASE}/?auto=view&q=low&debug=1&cloud=0&hour=10&season=summer`);
    await b.waitFor('window.__av && __av.started()', 60000, 'the scene to start');
    await sleep(800);
    await b.eval('__av.audio.init(); __av.audio.resume()');
    await b.eval(`(() => { const s = __av.fishing.spots[0]; __av.walker.on = true; __av.walker.x = s.x; __av.walker.z = s.z + 0.4; })()`);
    await sleep(800);
    const m0 = await b.eval('__av.audio.musicBus.gain.value');
    await b.eval('__av.startFishing()'); await sleep(1800);
    const m1 = await b.eval('__av.audio.musicBus.gain.value');
    check(await b.eval('__av.fishing.active') && m1 < m0 * 0.5, `while a line is out the music steps back, so a bite is heard (${m0.toFixed(2)} → ${m1.toFixed(2)})`);
    await b.eval('__av.stopFishing(true)'); await sleep(1500);
    check(await b.eval('__av.audio.musicBus.gain.value') > m0 * 0.8, 'and comes back when the rod is put away');
    await b.eval(`document.querySelector('#musicChips [data-v="nature"]').click()`); await sleep(400);
    check(!(await b.eval('__av.audio.director.playing')), '"Chỉ thiên nhiên": the violin stops, no music');
    const errs = errorsOf(b);
    check(!errs.length, `no console errors${errs.slice(0, 3).map((l) => '\n    ' + l).join('')}`);
  } finally { await b.close(); }
}
