// Developer tool: js/core/net.js against a stand-in for PeerJS, in Node (no browser, no network).
//   node tests/net/protocol.mjs    (also: npm run test:net, node tests/run.mjs net)
// The stand-in delivers messages between "browsers" after a delay, drops a share of them (the
// site asks for unreliable channels), clones them as the wire would, and closes connections the
// way PeerJS does. What it cannot show: real WebRTC through NATs, TURN, mobile networks.
import { Party, MAX_GUESTS, PROTOCOL } from '../../js/core/net.js';

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const fails = [];
const check = (ok, text) => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${text}`); if (!ok) fails.push(text); };

function emitter() {
  const ls = {};
  return { on(ev, fn) { (ls[ev] ||= []).push(fn); }, emit(ev, ...a) { for (const fn of ls[ev] || []) fn(...a); } };
}
const net = { latency: 30, loss: 0, peers: new Map(), sent: 0, bytes: 0 };
let n = 0;
class FakePeer {
  constructor(id) {
    Object.assign(this, emitter());
    this.id = id || `peer-${++n}`;
    this.conns = [];
    if (net.peers.has(this.id)) { setTimeout(() => this.emit('error', { type: 'unavailable-id' }), 5); return; }
    net.peers.set(this.id, this);
    setTimeout(() => this.emit('open', this.id), 5);
  }
  connect(target) {
    const a = conn(this.id), b = conn(target);
    a.other = b; b.other = a; b.peer = this.id; a.peer = target;
    this.conns.push(a);
    setTimeout(() => {
      const t = net.peers.get(target);
      if (!t) { this.emit('error', { type: 'peer-unavailable' }); return; }
      t.conns.push(b);
      t.emit('connection', b);
      setTimeout(() => { a.open = b.open = true; a.emit('open'); b.emit('open'); }, net.latency);
    }, net.latency);
    return a;
  }
  destroy() { net.peers.delete(this.id); for (const c of this.conns) c.close(); }
}
function conn() {
  const c = { ...emitter(), open: false, other: null, peer: '' };
  c.send = (msg) => {
    if (!c.open) return;
    const wire = JSON.parse(JSON.stringify(msg));
    net.sent++; net.bytes += JSON.stringify(msg).length;
    if (Math.random() < net.loss) return;
    setTimeout(() => { if (c.other && c.other.open) c.other.emit('data', wire); }, net.latency * (0.7 + Math.random() * 0.6));
  };
  c.close = () => { if (!c.open && !c.other) return; const o = c.other; c.open = false; c.other = null; c.emit('close'); if (o && o.open) { o.open = false; o.other = null; o.emit('close'); } };
  return c;
}
const loadPeer = async () => FakePeer;
const make = () => { const p = new Party({ loadPeer }); p.statuses = []; p.events = []; p.onStatus = (t) => p.statuses.push(t); p.onEvent = (k, w) => p.events.push([k, w && w.name]); return p; };

// --- a room: one host, guests join, everyone sees everyone
const host = make();
const code = await host.host('Chủ <b>phòng</b>');
check(/^[A-Z2-9]{6}$/.test(code) && host.name === 'Chủ bphòngb', `a room opens with a 6-letter code (${code}); names lose anything but letters, digits, spaces (${host.name})`);
const guests = [];
for (let i = 0; i < 3; i++) { const g = make(); await g.join(code, `Khách ${i + 1}`); guests.push(g); }
await sleep(200);
check(host.roster.length === 4 && guests.every((g) => g.roster.length === 4 && g.roster[0][0] === 'host'), `the host and three guests: everyone has the same list of four (${guests[0].roster.map((r) => r[1]).join(', ')})`);
guests[0].sendState(12.345, -3.21, 45);
host.sendState(1, 2, 3);
await sleep(200);
const seen = guests[1].others.get(guests[0].myId);
check(seen && seen.x === 12.35 && seen.z === -3.21 && seen.name === 'Khách 1', 'a guest\'s position reaches the other guests through the host, with its name');
check(guests[2].others.get('host') && guests[2].others.get('host').x === 1, 'the host\'s own position reaches every guest');
guests[0].sendEvent('wave');
await sleep(150);
check(guests[1].events.some(([k, w]) => k === 'wave' && w === 'Khách 1') && host.events.some(([k]) => k === 'wave'), 'a wave reaches everyone');
host.sendWorld(true, 3);
await sleep(150);
check(guests.every((g) => g.events.some(([k]) => k === 'world')), 'the host\'s sky (time of day, mood) reaches every guest');

// --- what the host refuses: wrong version, wrong shape, too big, not finite, too many
const d0 = host.dropped;
const raw = guests[0].hostConn;
raw.send({ v: PROTOCOL + 1, t: 's', x: 1, z: 1, y: 0 });
raw.send({ t: 's', x: 1, z: 1, y: 0 });
raw.send([1, 2, 3]);
raw.send({ v: PROTOCOL, t: 's', x: 'NaN', z: 1, y: 0 });
raw.send({ v: PROTOCOL, t: 's', x: Infinity, z: 1, y: 0 });
raw.send({ v: PROTOCOL, t: 'e', k: 'explode' });
raw.send({ v: PROTOCOL, t: 'w', day: false, mood: 2 });
raw.send({ v: PROTOCOL, t: 'kicked' });
raw.send({ v: PROTOCOL, t: 'hi', n: 'x'.repeat(2000) });
await sleep(200);
check(host.dropped - d0 === 9, `wrong version, no version, not an object, NaN, Infinity, an unknown event, a guest's "sky", a guest's "kicked", a 2 kB message: all nine dropped (${host.dropped - d0})`);
check(guests.every((g) => !g.events.some(([k, w]) => k === 'world' && w)) && host.others.get(guests[0].myId).x === 12.35, 'none of them changed anything');
raw.send({ v: PROTOCOL, t: 's', x: 9999, z: -9999, y: 0 });
await sleep(150);
const clamped = host.others.get(guests[0].myId);
check(clamped.x === 400 && clamped.z === -400, `positions out of the valley are kept inside it (${clamped.x}, ${clamped.z})`);
await sleep(1500);   // let the rate bucket refill
const accepted0 = host.dropped;
for (let i = 0; i < 100; i++) raw.send({ v: PROTOCOL, t: 's', x: i, z: 0, y: 0 });
await sleep(200);
const refused = host.dropped - accepted0;
check(refused >= 75, `100 positions sent at once: the host takes about 20 and drops the rest (${100 - refused} taken)`);

// --- the lock, a full room, asking someone to leave
host.lock(true);
const late = make();
let why = '';
try { await late.join(code, 'Muộn'); } catch (e) { why = e.message; }
late.leave(true);
check(why === 'locked' && host.roster.length === 4, 'the room locked: a newcomer is told so and does not get in');
host.lock(false);
while (guests.length < MAX_GUESTS) { const g = make(); await g.join(code, `Khách ${guests.length + 1}`); guests.push(g); }
const extra = make();
why = '';
try { await extra.join(code, 'Thứ chín'); } catch (e) { why = e.message; }
extra.leave(true);
await sleep(150);
check(why === 'full' && host.roster.length === MAX_GUESTS + 1, `a ninth person is told the room is full (${host.roster.length} in it)`);
const out = guests[1];
host.kick(host.roster[2][0]);
await sleep(400);
check(out.ending === 'kicked' && !out.active && host.roster.length === MAX_GUESTS && !guests[0].roster.some((r) => r[1] === 'Khách 2'), '"Mời ra": that guest is told, leaves, and is gone from everyone\'s list');

// --- a guest that never says hello is closed
const mute = new FakePeer('mute');
const mc = mute.connect(`aurora-vale-room-${code}`);
await sleep(5400);
check(!mc.open, 'a connection that never says hello is closed after 5 s');
mute.destroy();

// --- loss and delay: positions still arrive
net.loss = 0.2; net.latency = 80;
for (let i = 0; i < 20; i++) { guests[0].sendState(5 + i, 5, 0); await sleep(100); }
await sleep(300);
const last = guests[2].others.get(guests[0].myId);
check(last && last.x >= 20, `with a fifth of messages lost and 80 ms delay, positions still come through (last seen x = ${last && last.x})`);
net.loss = 0; net.latency = 30;
const bytes = net.bytes, sent = net.sent;
console.log(`      traffic so far: ${sent} messages, ${(bytes / 1024).toFixed(1)} kB (a position is about ${JSON.stringify({ v: 1, t: 's', id: 'peer-12', x: 12.35, z: -3.21, y: 45 }).length} bytes; 10 a second per person)`);

// --- the host leaves: guests try twice, then say the room is closed; nothing keeps running
host.leave();
await sleep(9000);
const g0 = guests[0];
check(g0.ending === 'host' && !g0.active && g0.others.size === 0 && /phòng đã đóng/.test(g0.statuses.at(-1)), `the host leaves: guests try to reconnect twice, then say the room is closed and their progress is safe ("${g0.statuses.at(-1).slice(0, 60)}…")`);
check(guests.every((g) => g._timers.size === 0) && host._timers.size === 0, 'no timer is left running after leaving');
for (const g of guests) g.leave(true);

console.log(fails.length ? `\n${fails.length} check(s) failed` : '\nall net checks passed');
process.exitCode = fails.length ? 1 : 0;
