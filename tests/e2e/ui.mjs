// Regressions reported in play (Nov 2026): the door fade covering only half the screen (a class
// shared with the quick bar), the tent's buttons left on screen after leaving it, the lying view
// filled by the sleeping bag, the tent floor black (a dark sheet, and the slope coming up through
// it), the "Giờ & mùa" panel's run chip unreadable and without the weather, the near meadow black
// at a low sun; and what was asked: the fishing places fitted out.
import { BASE, check, errorsOf, launch, sleep } from '../lib/harness.mjs';

export default async function uiCheck() {
  const b = await launch({ size: [1200, 700] });
  const uAmbX = `(() => { let u = null; __av.scene.traverse((o) => { if (!u && o.material && o.material.uniforms && o.material.uniforms.uAmb) u = o.material.uniforms.uAmb.value; }); return u.x; })()`;
  try {
    await b.goto(`${BASE}/?auto=view&q=low&debug=1&cloud=0&hour=10&season=summer&weather=clear`);
    await b.waitFor('window.__av && __av.started()', 60000, 'the scene to start');
    await sleep(800);
    await b.eval(`(() => { const a = __av; a.store.set('me.firsts', [...a.store.get('me.firsts', []), 'homehelp']); const d = a.life.tent.doorOut; a.walker.x = d.x; a.walker.z = d.z; a.enterTent(); })()`);
    await sleep(200);
    const veil = await b.eval(`(() => { const r = document.getElementById('veil').getBoundingClientRect(); return { l: r.left, w: r.width, W: innerWidth }; })()`);
    check(Math.abs(veil.l) < 1 && veil.w >= veil.W - 1, `the door's fade covers the whole screen (left ${veil.l.toFixed(0)}, width ${veil.w.toFixed(0)} of ${veil.W})`);
    await b.waitFor('__av.tentIn.on && !__av.tentIn.leaving', 6000, 'inside the tent');
    await sleep(400);
    check(!(await b.eval(`document.getElementById('poseBar').classList.contains('hidden')`)), 'inside, the tent buttons are shown');
    // lying: the bag must not fill the view (the eye well above it, the gaze held off the chest)
    await b.eval(`__av.homeDo('tlie')`); await sleep(1500);
    const lie = await b.eval(`(() => { const p = __av.life.poses.tlie; return { lift: p.eye.y - __av.terrainH(p.eye.x, p.eye.z), pmin: p.lim.pitchMin }; })()`);
    check(lie.lift > 0.38 && lie.pmin >= -15, `lying, the eye is ${lie.lift.toFixed(2)} m over the ground and looks down at most ${-lie.pmin} degrees (the bag no longer fills the view)`);
    // the floor: the ground sheet above the ground everywhere
    const sheet = await b.eval(`(() => { const a = __av; let m = null; a.scene.traverse((o) => { if (o.isMesh && o.geometry && o.geometry.parameters && o.geometry.parameters.widthSegments === 8 && o.geometry.parameters.heightSegments === 10) m = o; }); if (!m) return null; m.updateMatrixWorld(true); const p = m.geometry.attributes.position, v = a.camBase.clone(); let worst = 1; for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).applyMatrix4(m.matrixWorld); worst = Math.min(worst, v.y - a.terrainH(v.x, v.z)); } return worst; })()`);
    check(sheet !== null && sheet > 0.0, `the tent's ground sheet lies on the ground all over (lowest ${sheet === null ? '?' : (sheet * 100).toFixed(1)} cm above it): the slope no longer comes up through the floor`);
    // out again: the buttons go
    await b.key('keyDown', 'Escape'); await b.key('keyUp', 'Escape'); await sleep(200);
    if (await b.eval('__av.tentIn.on && !__av.tentIn.leaving')) { await b.key('keyDown', 'Escape'); await b.key('keyUp', 'Escape'); }
    await b.waitFor('!__av.tentIn.on && !__av.tentIn.leaving', 8000, 'out of the tent');
    await sleep(500);
    const out = await b.eval(`({ bar: document.getElementById('poseBar').classList.contains('hidden'), n: document.getElementById('poseBar').children.length, veil: document.getElementById('veil').classList.contains('hidden') })`);
    check(out.bar && out.veil, `out of the tent: its buttons are gone (hidden ${out.bar}, ${out.n} left) and the fade is lifted`);
    // the same for the cabin's bed
    await b.eval(`(() => { const a = __av; a.walker.x = -9.5; a.walker.z = -10; a.enterCabin(); })()`);
    await b.waitFor('__av.indoor.on', 6000, 'the cabin'); await sleep(700);
    await b.eval(`__av.settle('bed')`); await sleep(500);
    await b.eval(`__av.getUp('bed')`); await sleep(400);
    check(await b.eval(`document.getElementById('poseBar').classList.contains('hidden')`), 'up from the bed: its buttons are gone');
    await b.eval('__av.leaveCabin()'); await b.waitFor('!__av.indoor.on', 8000, 'out of the cabin'); await sleep(600);
    // the time panel: the weather is in it, the run chip is readable
    await b.eval(`document.getElementById('qTime').click()`); await sleep(400);
    const popRead = `(() => {
      const p = document.getElementById('timePop'), c = document.getElementById('autoDay'), cs = getComputedStyle(c);
      const rgb = (t) => (t.match(/[0-9.]+/g) || []).slice(0, 3).map(Number);
      const lum = (q) => { const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }; return 0.2126 * f(q[0]) + 0.7152 * f(q[1]) + 0.0722 * f(q[2]); };
      const a = lum(rgb(cs.color)), z = lum(rgb(cs.backgroundColor));
      return { weather: p.contains(document.getElementById('weatherChips')) && document.querySelectorAll('#weatherChips button').length >= 2, ratio: (Math.max(a, z) + 0.05) / (Math.min(a, z) + 0.05), pressed: c.getAttribute('aria-pressed'), bg: cs.backgroundColor };
    })()`;
    const pop = await b.eval(popRead);
    check(pop.weather, 'the "Giờ & mùa" panel has the weather choice in it');
    check(pop.ratio >= 4.5, `its "Thời gian đang trôi" chip is readable (contrast ${pop.ratio.toFixed(1)}:1, pressed ${pop.pressed}, fill ${pop.bg})`);
    await b.eval("document.getElementById('autoDay').click()"); await sleep(300);
    const pop2 = await b.eval(popRead);
    check(pop2.ratio >= 4.5 && pop2.pressed !== pop.pressed, `and when switched (${pop2.pressed}): contrast ${pop2.ratio.toFixed(1)}:1, fill ${pop2.bg}`);
    await b.eval("document.getElementById('autoDay').click()");
    await b.eval(`document.getElementById('qTime').click()`);
    // a low sun: the eye opens up in the mountains' shade, and the sky gives more light
    await b.goto(`${BASE}/?auto=view&q=medium&debug=1&cloud=0&hour=6.5&season=spring&weather=clear&x=2&z=9`);
    await b.waitFor('window.__av && __av.started()', 60000, 'the scene to start'); await sleep(2500);
    const dawn = await b.eval(`({ exp: __av.renderer.toneMappingExposure, amb: ${uAmbX} })`);
    await b.goto(`${BASE}/?auto=view&q=medium&debug=1&cloud=0&hour=12&season=spring&weather=clear&x=2&z=9`);
    await b.waitFor('window.__av && __av.started()', 60000, 'the scene to start'); await sleep(2500);
    const noon = await b.eval(`({ exp: __av.renderer.toneMappingExposure, amb: ${uAmbX} })`);
    check(dawn.exp > noon.exp * 1.15 && dawn.amb > 0.45 && Math.abs(noon.exp - 1.04) < 0.02 && Math.abs(noon.amb - 0.40) < 0.03, `at a low sun in the shade the picture opens up (exposure ${dawn.exp.toFixed(2)}, sky light ${dawn.amb.toFixed(2)}); noon is as it was (${noon.exp.toFixed(2)}, ${noon.amb.toFixed(2)})`);
    // fences, the sitting logs and the bench stop you (walked into with real keys)
    const into = async (x, z, yaw, ms = 2200) => { await b.eval(`(() => { const a = __av; a.walker.on = true; a.walker.x = ${x}; a.walker.z = ${z}; a.view.yaw = a.view.yawT = ${yaw}; a.view.pitch = a.view.pitchT = 0; })()`); await sleep(200); await b.hold('w', ms); return b.eval('({ x: __av.walker.x, z: __av.walker.z })'); };
    const fz = await into(-8.8, -1.4, 0);
    check(fz.z > -3.5, `walking north into the cabin fence you stop at it (z ${fz.z.toFixed(2)}, the rails at -3.6)`);
    const lg = await into(3.0, -0.6, 0, 1600);
    const logD = await b.eval(`(() => { const [ax, az, bx, bz] = __av.WALLS.find((w) => w[4] > 0.45); const ex = bx - ax, ez = bz - az, t = Math.max(0, Math.min(1, ((${lg.x} - ax) * ex + (${lg.z} - az) * ez) / (ex * ex + ez * ez))); return Math.hypot(${lg.x} - ax - ex * t, ${lg.z} - az - ez * t); })()`);
    check(logD > 0.4, `and into a sitting log by the fire (${logD.toFixed(2)} m from its axis)`);
    // the fishing places, fitted out
    const camps = await b.eval(`(() => { const a = __av, g = a.fishCamps.group; let n = 0; g.traverse((o) => { if (o.isMesh) n++; }); const s = a.fishing.spots; const free = s.every((sp) => !a.fishCamps.blocks.some(([x, z, r]) => Math.hypot(x - sp.x, z - sp.z) < r + 0.4)); return { n, blocks: a.fishCamps.blocks.length, free }; })()`);
    check(camps.n > 60 && camps.blocks >= 11 && camps.free, `each fishing place has its landing, stool, tackle box, bucket, spare rod and net, the pond its sign and lantern (${camps.n} pieces), and nothing stands where you stand to cast`);
    const errs = errorsOf(b);
    check(!errs.length, `no console errors${errs.slice(0, 3).map((l) => '\n    ' + l).join('')}`);
  } finally { await b.close(); }
}
