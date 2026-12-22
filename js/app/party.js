// "Đi cùng bạn": walking together, opt-in and peer to peer (net.js carries the messages).
// The companions' figures (capsule hikers with a lantern), their name cards, the room dialog,
// and what a companion's message does in the valley (a wave, a log on the fire, the host's world).
// Split out of main.js: everything it needs from the valley comes in through ctx.
import * as THREE from 'three';
import { Party, cleanName, cleanCode } from '../core/net.js';

const DEG = Math.PI / 180;
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const wrapYaw = (y) => ((y + 180) % 360 + 360) % 360 - 180;

export function createParty(ctx) {
  const { $, store, scene, camera, movers, Q, labelBox, query, toast, clock, mood, weather, WEATHER,
    camBase, view, terrainH, stoke, setDay, syncMoodChips } = ctx;
  let time = 0, zen = false;            // the valley's clock and zen mode, handed in each frame
  const party = new Party();
  const partyBox = $('party');
  const friends = new Map();          // id -> { group, label, x, z, yaw }
  function friendColor(id) {
    let h = 0;
    for (let i = 0; i < id.length; i++) h = (h * 31 + id.charCodeAt(i)) >>> 0;
    h = Math.imul(h ^ (h >>> 15), 2246822519) >>> 0;          // similar ids must not get similar colours
    return new THREE.Color().setHSL((h % 360) / 360, 0.75, 0.6);
  }
  // A walking companion: a small hiker in a jacket of their own colour, pack on the back,
  // lantern in one hand. Limbs hang from pivots at hip and shoulder so they can swing.
  const FRIEND_GEO = {
    leg: new THREE.CapsuleGeometry(0.07, 0.52, 3, 8),
    arm: new THREE.CapsuleGeometry(0.052, 0.40, 3, 8),
    torso: new THREE.CapsuleGeometry(0.175, 0.36, 4, 12),
    head: new THREE.SphereGeometry(0.125, 14, 12),
    hat: new THREE.SphereGeometry(0.135, 14, 8, 0, Math.PI * 2, 0, Math.PI * 0.55),
    bobble: new THREE.SphereGeometry(0.04, 8, 6),
    scarf: new THREE.TorusGeometry(0.135, 0.05, 6, 14),
    pack: new THREE.CapsuleGeometry(0.105, 0.20, 3, 10),
    boot: new THREE.BoxGeometry(0.11, 0.09, 0.22),
    lamp: new THREE.SphereGeometry(0.055, 10, 8),
  };
  const FRIEND_MAT = {
    trousers: new THREE.MeshStandardMaterial({ color: 0x2a2f38, roughness: 0.95 }),
    boots: new THREE.MeshStandardMaterial({ color: 0x1a1512, roughness: 0.9 }),
    face: new THREE.MeshStandardMaterial({ color: 0x9a8576, roughness: 0.85 }),
    pack: new THREE.MeshStandardMaterial({ color: 0x33342b, roughness: 1 }),
  };
  function makeFriend(c) {
    const group = new THREE.Group();
    const hsl = c.getHSL({});
    const jacket = new THREE.MeshStandardMaterial({ color: new THREE.Color().setHSL(hsl.h, 0.42, 0.26), roughness: 0.9 });
    const wool = new THREE.MeshStandardMaterial({ color: c, roughness: 0.85, emissive: c, emissiveIntensity: 0.30 });
    const body = new THREE.Group();                 // everything above the hips; leans and bobs
    group.add(body);
    const add = (parent, geo, mat, x, y, z) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); parent.add(m); return m; };
    const limb = (parent, geo, mat, x, y, len) => {
      const pivot = new THREE.Group();
      pivot.position.set(x, y, 0);
      add(pivot, geo, mat, 0, -len / 2, 0);
      parent.add(pivot);
      return pivot;
    };
    const legL = limb(group, FRIEND_GEO.leg, FRIEND_MAT.trousers, -0.095, 0.74, 0.66);
    const legR = limb(group, FRIEND_GEO.leg, FRIEND_MAT.trousers, 0.095, 0.74, 0.66);
    for (const leg of [legL, legR]) add(leg, FRIEND_GEO.boot, FRIEND_MAT.boots, 0, -0.70, -0.04);
    add(body, FRIEND_GEO.torso, jacket, 0, 1.06, 0);
    add(body, FRIEND_GEO.head, FRIEND_MAT.face, 0, 1.53, 0);
    add(body, FRIEND_GEO.hat, wool, 0, 1.56, 0);
    add(body, FRIEND_GEO.bobble, wool, 0, 1.71, 0);
    add(body, FRIEND_GEO.scarf, wool, 0, 1.36, 0).rotation.x = Math.PI / 2;
    add(body, FRIEND_GEO.pack, FRIEND_MAT.pack, 0, 1.10, 0.21).scale.set(1.25, 1, 0.8);
    const armL = limb(body, FRIEND_GEO.arm, jacket, -0.235, 1.30, 0.50);
    const armR = limb(body, FRIEND_GEO.arm, jacket, 0.235, 1.30, 0.50);
    // the lantern hangs from the right hand
    add(armR, FRIEND_GEO.lamp, new THREE.MeshBasicMaterial({ color: new THREE.Color(3.2 * c.r + 0.8, 3.2 * c.g + 0.8, 3.2 * c.b + 0.8) }), 0, -0.62, -0.02);
    return { group, body, legL, legR, armL, armR };
  }
  function syncFriends() {
    for (const [id, f] of friends) {
      if (!party.others.has(id)) {
        scene.remove(f.group); f.label.remove(); friends.delete(id);
        if (movers) movers.roots = movers.roots.filter((r) => r !== f.group);
      }
    }
    for (const [id, o] of party.others) {
      if (friends.has(id)) continue;
      const f = makeFriend(friendColor(id));
      scene.add(f.group);
      if (movers) movers.roots.push(f.group);            // a real shadow on the ground in the sun
      f.group.traverse((o) => { if (o.isMesh) o.receiveShadow = Q.shadow > 0; });
      const label = document.createElement('div');
      label.className = 'friend-label';
      labelBox.parentNode.insertBefore(label, labelBox);
      friends.set(id, { ...f, label, x: o.x, z: o.z, yaw: o.yaw, speed: 0, stride: 0, wave: 0 });
    }
    $('qFriendsText').textContent = party.active ? `Bạn đường · ${party.count}` : 'Bạn bè';
    $('partyWho').textContent = party.active
      ? (party.count ? `Đang đi cùng: ${[...party.others.values()].map((o) => o.name).join(', ')}` : 'Chưa có ai vào. Gửi mã phòng cho bạn của bạn.')
      : '';
  }
  party.onChange = () => { syncFriends(); if (!partyBox.classList.contains('hidden')) partyUi(); };
  party.onStatus = (t) => { $('partyStatus').textContent = t; };
  party.onEvent = (kind, who) => {
    if (kind === 'stoke') stoke(true);
    else if (kind === 'wave' && who) {
      toast(`${who.name} vẫy tay chào bạn`);
      for (const [id, f] of friends) if (party.others.get(id) === who) f.wave = 2.4;
    }
    else if (kind === 'world') {
      if ((clock.phase.id !== 'night') !== who.day) setDay(who.day, true);
      if (mood.index !== who.mood) { mood.index = who.mood; mood.auto = false; syncMoodChips(); }
      if (who.wx && WEATHER[who.wx]) weather.follow = who.wx;
    }
  };
  let netAcc = 0, worldAcc = 0;
  const _fp = new THREE.Vector3();
  // ?ghost=N puts N make-believe companions on the hill, with no network at all: a way to
  // look at the figures and their labels without opening a room.
  const ghosts = clamp(Math.floor(Number(query.get('ghost')) || 0), 0, 7);
  function updateGhosts() {
    const now = performance.now();
    for (let i = 0; i < ghosts; i++) {
      const id = `ghost-${i}`;
      let o = party.others.get(id);
      if (!o) { o = { name: ['Mai', 'Linh', 'An', 'Vy', 'Khang', 'Thu', 'Nam'][i], x: 0, z: 0, yaw: 0, t: now }; party.others.set(id, o); syncFriends(); }
      // the first one stands still by the fire; the others stroll round a small loop
      const a = i === 0 ? 0.6 : time * 0.42 / (1 + i * 0.3) + i * 2.1, r = i === 0 ? 0 : 1.6 + i * 0.5;
      o.x = 1.2 + i * 1.5 + Math.cos(a) * r;
      o.z = 1.5 - i * 1.2 + Math.sin(a) * r;
      o.yaw = i === 0 ? 150 : Math.atan2(-Math.sin(a), -Math.cos(a)) / DEG;
      o.t = now;
      const f = friends.get(id);
      if (f && i === 0 && f.wave <= 0 && Math.floor(time) % 7 === 0) f.wave = 2.4;
    }
  }
  function updateParty(dt) {
    if (ghosts) updateGhosts();
    if (!party.active && !ghosts) return;
    netAcc += dt; worldAcc += dt;
    if (netAcc > 0.1) { netAcc = 0; party.sendState(camBase.x, camBase.z, view.yaw); }
    if (worldAcc > 2) { worldAcc = 0; party.sendWorld(clock.phase.id !== 'night', mood.index, weather.kind); party.prune(); }
    const k = 1 - Math.exp(-dt * 8);
    for (const [id, f] of friends) {
      const o = party.others.get(id);
      if (!o) continue;
      const px = f.x, pz = f.z;
      f.x += (o.x - f.x) * k; f.z += (o.z - f.z) * k;
      f.yaw += wrapYaw(o.yaw - f.yaw) * k;
      const y = terrainH(f.x, f.z);
      f.group.position.set(f.x, y, f.z);
      f.group.rotation.y = -f.yaw * DEG;
      // gait: the faster they cover ground, the longer and quicker the stride
      const v = Math.hypot(f.x - px, f.z - pz) / Math.max(dt, 1e-3);
      f.speed += (Math.min(v, 7) - f.speed) * (1 - Math.exp(-dt * 6));
      f.stride += f.speed * dt * 3.0;
      const amp = Math.min(1, f.speed / 3.2), sw = Math.sin(f.stride) * 0.50 * amp;
      f.legL.rotation.x = sw; f.legR.rotation.x = -sw;
      f.armL.rotation.x = -sw * 0.8; f.armR.rotation.x = sw * 0.35;         // the lantern arm is held steadier
      f.body.position.y = Math.abs(Math.cos(f.stride)) * 0.035 * amp + Math.sin(time * 1.4 + f.x) * 0.006;
      f.body.rotation.x = -0.06 * amp;
      f.armL.rotation.z = 0;
      if (f.wave > 0) {
        f.wave -= dt;
        const up = Math.min(1, (2.4 - f.wave) * 4) * Math.min(1, f.wave * 3);
        f.armL.rotation.x *= 1 - up;
        f.armL.rotation.z = -(2.55 + Math.sin(time * 11) * 0.32) * up;
      }
      _fp.set(f.x, y + 1.84, f.z).project(camera);
      const vis = _fp.z < 1 && Math.abs(_fp.x) < 1 && Math.abs(_fp.y) < 1 && !zen;
      f.label.style.display = vis ? '' : 'none';
      if (vis) {
        if (f.label.textContent !== o.name) f.label.textContent = o.name;
        f.label.style.transform = `translate(${((_fp.x * 0.5 + 0.5) * innerWidth).toFixed(1)}px, ${((-_fp.y * 0.5 + 0.5) * innerHeight).toFixed(1)}px) translate(-50%, -100%)`;
      }
    }
  }
  function openParty(open) { partyBox.classList.toggle('hidden', !open); }
  function partyUi() {
    const on = party.active;
    $('partyJoinRow').classList.toggle('hidden', on);
    $('partyLive').classList.toggle('hidden', !on);
    $('partyCodeShow').textContent = party.code;
    $('partyLock').classList.toggle('hidden', !party.isHost);
    $('partyLock').setAttribute('aria-pressed', String(party.locked));
    $('partyLock').textContent = party.locked ? 'Đã khoá phòng' : 'Khoá phòng';
    // who is in the room (the host's list); the host may ask someone to leave
    const ul = $('partyRoster');
    ul.textContent = '';
    for (const [id, name] of on ? party.roster : []) {
      const li = document.createElement('li');
      li.textContent = `${name}${id === 'host' ? ' (chủ phòng)' : ''}${(party.isHost && id === 'host') || (!party.isHost && id === party.myId) ? ' · bạn' : ''}`;
      if (party.isHost && id !== 'host') {
        const k = document.createElement('button');
        k.type = 'button'; k.className = 'chip'; k.textContent = 'Mời ra';
        k.addEventListener('click', () => { if (party.kick(id)) toast(`Đã mời ${name} rời phòng`); partyUi(); });
        li.append(' ', k);
      }
      ul.append(li);
    }
    syncFriends();
  }
  async function partyDo(fn) {
    try {
      store.set('settings.name', cleanName($('partyName').value));
      await fn();
    } catch (err) {
      party.leave();
      const kind = err && (err.type || err.message);
      $('partyStatus').textContent = kind === 'peer-unavailable' || kind === 'timeout'
        ? 'Không tìm thấy phòng đó. Kiểm tra lại mã, hoặc nhờ bạn mở phòng mới.'
        : kind === 'code' ? 'Mã phòng gồm 6 ký tự.'
        : kind === 'locked' ? 'Phòng này đang khoá: chủ phòng không nhận thêm người.'
        : kind === 'full' ? 'Phòng đã đủ 8 người.'
        : kind === 'version' ? 'Phòng này dùng bản trang khác. Cả hai tải lại trang (Ctrl+F5) rồi thử lại.'
        : 'Không kết nối được. Mạng của bạn có thể đang chặn kết nối trực tiếp.';
    }
    partyUi();
  }
  $('partyName').value = store.get('settings.name', '');
  $('qFriends').addEventListener('click', () => openParty(true));
  $('partyClose').addEventListener('click', () => openParty(false));
  partyBox.addEventListener('click', (e) => { if (e.target === partyBox) openParty(false); });
  $('partyHost').addEventListener('click', () => partyDo(() => party.host($('partyName').value)));
  $('partyJoin').addEventListener('click', () => partyDo(() => party.join($('partyCode').value, $('partyName').value)));
  $('partyCode').addEventListener('input', () => { $('partyCode').value = cleanCode($('partyCode').value); });
  $('partyLeave').addEventListener('click', () => { party.leave(); $('partyStatus').textContent = 'Đã rời phòng.'; partyUi(); });
  $('partyLock').addEventListener('click', () => { party.lock(!party.locked); toast(party.locked ? 'Đã khoá phòng: người mới không vào được' : 'Đã mở khoá phòng'); partyUi(); });
  $('partyCopy').addEventListener('click', () => {
    if (navigator.clipboard) navigator.clipboard.writeText(party.code).then(() => toast('Đã chép mã phòng'), () => {});
  });
  $('partyWave').addEventListener('click', () => { party.sendEvent('wave'); toast('Bạn vẫy tay chào mọi người'); });
  addEventListener('pagehide', () => party.leave());

  return {
    party, friends, syncFriends, partyUi,
    open: openParty,
    box: partyBox,
    /** each frame: companions ease toward their last reported place, walk, wave; name cards follow */
    update(dt, t, z) { time = t; zen = z; updateParty(dt); },
  };
}
