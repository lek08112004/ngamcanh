// Two browsers meet in a room through the public PeerJS broker (needs the internet: esm.sh and
// the broker; a random room code and a made-up name). Pass a file name to save a picture.
import { BASE, check, errorsOf, launch, sleep } from '../lib/harness.mjs';

export default async function party(png) {
  const host = await launch({ port: 9333 });
  const guest = await launch({ port: 9334 });
  try {
    await host.goto(`${BASE}/?auto=view&q=low&time=day&debug=1&x=0&z=6`);
    await guest.goto(`${BASE}/?auto=view&q=low&time=day&debug=1&x=3&z=2&yaw=-150&pitch=-4`);
    for (const b of [host, guest]) await b.waitFor('window.__av && __av.started()', 60000, 'the scene to start');
    await host.click('#qFriends');
    await host.eval('document.getElementById("partyName").value = "Thu A"');
    await host.click('#partyHost');
    const code = await host.waitFor('(document.getElementById("partyCodeShow").textContent || "").length === 6 && document.getElementById("partyCodeShow").textContent', 40000, 'the host to get a room code');
    console.log(`room opened: ${code}`);
    await guest.click('#qFriends');
    await guest.eval(`document.getElementById("partyName").value = "Thu B"; document.getElementById("partyCode").value = ${JSON.stringify(code)}`);
    await guest.click('#partyJoin');
    await host.waitFor('__av.party.count === 1', 40000, 'the host to see the guest');
    await guest.waitFor('__av.party.count === 1', 40000, 'the guest to see the host');
    check(true, 'both sides see one companion');
    check((await guest.eval('[...__av.party.others.values()][0].name')) === 'Thu A', 'the guest sees the name the host typed');
    await host.click('#partyClose');
    await guest.click('#partyClose');
    // the host walks; the guest must see the figure move and stride
    const seen = () => guest.eval('(() => { const f = [...__av.friends.values()][0]; return f ? { x: f.x, z: f.z, speed: f.speed } : null; })()');
    await sleep(1500);
    const a = await seen();
    await host.key('keyDown', 'w');
    await sleep(1800);
    const mid = await seen();
    await sleep(900);
    await host.key('keyUp', 'w');
    await sleep(1500);
    const c = await seen();
    check(a && c && Math.hypot(c.x - a.x, c.z - a.z) > 2, `the guest sees the host walk: ${a && c ? Math.hypot(c.x - a.x, c.z - a.z).toFixed(1) : '?'} m`);
    check(mid && mid.speed > 0.5, `…and the figure strides while moving (speed ${mid ? mid.speed.toFixed(2) : '?'} m/s)`);
    // waving and stoking the fire travel too
    await guest.eval('window.__toasts = []; new MutationObserver(() => __toasts.push(document.getElementById("toast").textContent)).observe(document.getElementById("toast"), { childList: true, characterData: true, subtree: true })');
    await host.hold('g', 80);
    await sleep(1500);
    check((await guest.eval('__toasts.join("|")')).includes('Thu A'), 'a wave from the host reaches the guest');
    check((await guest.eval('[...__av.friends.values()][0].wave')) > 0, '…and the figure raises its arm');
    const fire0 = await guest.eval('__av.fire.level');
    await host.hold(' ', 80);
    await sleep(1200);
    check((await guest.eval('__av.fire.level')) > fire0 + 0.1, 'stoking the fire on one side feeds it on the other');
    if (png) { await guest.shot(png); console.log(`guest's view saved to ${png}`); }
    // a third browser joins; everyone's list has three; a broken message over the real channel is dropped
    const third = await launch({ port: 9335 });
    try {
      await third.goto(`${BASE}/?auto=view&q=low&time=day&debug=1&x=-3&z=4`);
      await third.waitFor('window.__av && __av.started()', 60000, 'the scene to start');
      await third.eval(`__av.party.join(${JSON.stringify(code)}, 'Thu C')`);
      await host.waitFor('__av.party.roster.length === 3', 40000, 'the third to be in the list');
      await guest.waitFor('__av.party.roster.length === 3', 20000, 'the guest to see three');
      check(true, `a third browser joins over real WebRTC; host and guest both list three (${(await guest.eval('__av.party.roster.map((r) => r[1]).join(", ")'))})`);
      const d0 = await host.eval('__av.party.dropped');
      await third.eval(`(() => { const c = __av.party.hostConn; c.send({ v: 1, t: 's', x: 'NaN', z: 0, y: 0 }); c.send({ v: 9, t: 's', x: 1, z: 1, y: 0 }); c.send({ v: 1, t: 'w', day: false, mood: 1 }); c.send({ v: 1, t: 'hi', n: 'x'.repeat(3000) }); })()`);
      await sleep(1500);
      check((await host.eval('__av.party.dropped')) - d0 === 4, `four broken messages sent over the real channel are all dropped by the host (${(await host.eval('__av.party.dropped')) - d0})`);
      // the room locked: a fourth is refused; the host asks the third to leave
      await host.eval('__av.party.lock(true)');
      const fourth = await launch({ port: 9336 });
      try {
        // (a light page of the same site running js/core/net.js alone: a fourth 3D scene on one machine is too much)
        await fourth.goto(`${BASE}/package.json`);
        const why = await fourth.eval(`import('/js/core/net.js').then((m) => new m.Party().join(${JSON.stringify(code)}, 'Thu D')).then(() => 'in', (e) => e.message)`);
        check(why === 'locked', `the room locked: a fourth browser is told so (${why})`);
      } finally { await fourth.close(); }
      await host.eval('__av.party.lock(false)');
      const thirdId = await host.eval(`__av.party.roster.find((r) => r[1] === 'Thu C')[0]`);
      await host.eval(`__av.party.kick(${JSON.stringify(thirdId)})`);
      await third.waitFor(`__av.party.ending === 'kicked'`, 20000, 'the third to be told');
      await guest.waitFor('__av.party.roster.length === 2', 20000, 'the guest to see two');
      check(true, '"Mời ra" over real WebRTC: the third is told and leaves; the lists of the others drop it');
    } finally { await third.close(); }
    await host.click('#qFriends');
    await host.click('#partyLeave');
    await guest.waitFor('__av.party.count === 0', 20000, 'the guest to notice the host left');
    await guest.waitFor(`/phòng đã đóng/.test(document.getElementById('partyStatus').textContent)`, 30000, 'the guest to say the room closed');
    check(!(await guest.eval('__av.party.active')), 'the host leaves: the guest tries to reconnect, then says the room is closed, and stops');
    for (const [name, b] of [['host', host], ['guest', guest]]) check(errorsOf(b).length === 0, `no console errors on the ${name}${errorsOf(b).length ? ': ' + errorsOf(b).join(' | ') : ''}`);
  } finally { await host.close(); await guest.close(); }
}
