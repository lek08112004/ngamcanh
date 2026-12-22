// "Đi cùng bạn" — optional walking together, peer to peer.
//
// Nothing here runs until the visitor presses the button. Browsers then connect directly to each
// other with WebRTC data channels; the public PeerJS broker only introduces them. One browser
// hosts the room and relays for the rest (a star: each guest has one connection, the host one per
// guest), up to 7 guests. What is exchanged: a nickname you type, your position and heading in the
// valley, a few events (waving, stoking the fire), and from the host the time of day and the sky's
// mood. Nothing else: no save, no notes, no books, no photos, no account, no email.
// Like any WebRTC session, people in the same room can learn each other's IP address, so room
// codes are for friends, not for posting in public. Signing in is not anti-cheat: everyone's
// browser is trusted only with its own nickname and position, and every message is checked.
//
// Protocol (version 1). Every message is a small object { v: 1, t, ... }; anything else is dropped.
//   guest → host: hi {n}, s {x, z, y}, e {k}
//   host → guest: welcome {id, host, code}, refuse {why: locked|full|version}, roster {list: [[id, name]]},
//                 s {id, x, z, y}, e {id, k}, w {day, mood, wx (the weather's kind)}, bye {id}, kicked {}
// Who decides what: the host the time of day and the mood (guests follow), the room's lock and who
// is in it (kick). Anyone may wave or stoke the shared fire. Positions are each person's own.
// Limits: about 15 position updates and a few events a second per person, 600 bytes a message;
// a guest that does not say hello within 5 s is closed.
export const PROTOCOL = 1;
const PREFIX = 'aurora-vale-room-';
export const MAX_GUESTS = 7;
const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';     // no look-alikes
const MAX_BYTES = 600;

export const cleanName = (s) => String(s || '').replace(/[^\p{L}\p{N} _-]/gu, '').replace(/\s+/g, ' ').trim().slice(0, 16) || 'Bạn đường';
export const cleanCode = (s) => String(s || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6);
const num = (v, lo, hi) => (typeof v === 'number' && Number.isFinite(v) ? Math.min(hi, Math.max(lo, v)) : null);
const cleanId = (v) => (typeof v === 'string' && v.length <= 80 && /^[\w-]+$/.test(v) ? v : null);

function makeCode() {
  const a = new Uint32Array(6);
  crypto.getRandomValues(a);
  return [...a].map((n) => ALPHABET[n % ALPHABET.length]).join('');
}
/** a token bucket: `rate` a second, at most `burst` at once */
function bucket(rate, burst) {
  let tokens = burst, last = Date.now();
  return () => { const now = Date.now(); tokens = Math.min(burst, tokens + (now - last) / 1000 * rate); last = now; if (tokens < 1) return false; tokens -= 1; return true; };
}

export class Party {
  /** opts.loadPeer: () => Promise<PeerClass> (tests pass a stand-in; the site loads PeerJS) */
  constructor(opts = {}) {
    this.loadPeer = opts.loadPeer || (async () => (await import('https://esm.sh/peerjs@1.5.4')).Peer);
    this.peer = null;
    this.conns = new Map();        // peer id -> { conn, name, said, limits }
    this.isHost = false;
    this.code = '';
    this.name = '';
    this.myId = '';
    this.locked = false;
    this.others = new Map();       // id -> { name, x, z, yaw, t }
    this.roster = [];              // [[id, name]] everyone in the room (host first), as the host says
    this.dropped = 0;              // messages refused (bad shape, too big, too many, wrong version)
    this.ending = '';              // why the room ended for us: 'left' | 'kicked' | 'refused' | 'host'
    this.retries = 0;
    this.onStatus = () => {};
    this.onEvent = () => {};
    this.onChange = () => {};
    this._timers = new Set();
  }

  get active() { return !!this.peer; }
  get count() { return this.others.size; }

  _later(fn, ms) { const id = setTimeout(() => { this._timers.delete(id); fn(); }, ms); this._timers.add(id); return id; }

  async _open(id) {
    const Peer = await this.loadPeer();
    return new Promise((resolve, reject) => {
      const peer = id ? new Peer(id) : new Peer();
      const timer = setTimeout(() => { peer.destroy(); reject(new Error('timeout')); }, 15000);
      peer.on('open', (pid) => { clearTimeout(timer); this.myId = pid || peer.id || ''; resolve(peer); });
      peer.on('error', (err) => { clearTimeout(timer); reject(err); });
    });
  }

  _send(conn, msg) { if (conn && conn.open) { try { conn.send({ v: PROTOCOL, ...msg }); } catch (e) { /* the peer went away */ } } }
  _broadcast(msg, except) { for (const [id, c] of this.conns) if (id !== except && c.said) this._send(c.conn, msg); }
  _rosterNow() {
    this.roster = [['host', this.name], ...[...this.conns].filter(([, c]) => c.said).map(([id, c]) => [id, c.name])];
    this._broadcast({ t: 'roster', list: this.roster });
    this.onChange();
  }

  /* ---------------------------------------------------------------- hosting */
  async host(name) {
    this.leave(true);
    this.name = cleanName(name);
    this.code = makeCode();
    this.ending = '';
    this.onStatus('Đang mở phòng…');
    this.peer = await this._open(PREFIX + this.code);
    this.isHost = true;
    this.locked = false;
    this.peer.on('connection', (conn) => this._guestArrives(conn));
    this.peer.on('disconnected', () => this.onStatus('Mất kết nối tới máy chủ môi giới: người đã vào vẫn ở lại, người mới chưa vào được'));
    this._rosterNow();
    this.onStatus(`Phòng ${this.code} đã mở`);
    return this.code;
  }
  _guestArrives(conn) {
    const say = (why) => { this._send(conn, { t: 'refuse', why }); this._later(() => conn.close(), 300); };
    conn.on('open', () => {
      if (this.locked) { say('locked'); return; }
      if ([...this.conns.values()].filter((c) => c.said).length >= MAX_GUESTS) { say('full'); return; }
      const c = { conn, name: '', said: false, s: bucket(15, 20), e: bucket(1, 3) };
      this.conns.set(conn.peer, c);
      this._later(() => { if (!c.said && this.conns.get(conn.peer) === c) { this.conns.delete(conn.peer); conn.close(); } }, 5000);
    });
    conn.on('data', (msg) => this._fromGuest(conn.peer, msg));
    const gone = () => {
      if (!this.conns.has(conn.peer)) return;
      this.conns.delete(conn.peer);
      if (this.others.delete(conn.peer)) this.onChange();
      this._broadcast({ t: 'bye', id: conn.peer });
      this._rosterNow();
    };
    conn.on('close', gone);
    conn.on('error', gone);
  }
  /** everything from a guest is untrusted: version, size, shape, rate, ranges */
  _fromGuest(from, msg) {
    const c = this.conns.get(from);
    if (!c || !this._ok(msg)) { this.dropped++; return; }
    if (msg.t === 'hi') {
      if (c.said) return;
      c.said = true; c.name = cleanName(msg.n);
      this._send(c.conn, { t: 'welcome', id: from, host: this.name, code: this.code });
      this.others.set(from, { name: c.name, x: 0, z: 8, yaw: 0, t: Date.now() });
      this._rosterNow();
      return;
    }
    if (!c.said) { this.dropped++; return; }
    if (msg.t === 's') {
      if (!c.s()) { this.dropped++; return; }
      const x = num(msg.x, -400, 400), z = num(msg.z, -400, 400), y = num(msg.y, -1e6, 1e6);
      if (x === null || z === null || y === null) { this.dropped++; return; }
      const o = this.others.get(from) || { name: c.name, x, z, yaw: y, t: 0 };
      Object.assign(o, { name: c.name, x, z, yaw: y, t: Date.now() });
      this.others.set(from, o);
      this._broadcast({ t: 's', id: from, x, z, y }, from);
    } else if (msg.t === 'e') {
      if (!c.e()) { this.dropped++; return; }
      const kind = ['wave', 'stoke'].includes(msg.k) ? msg.k : null;
      if (!kind) { this.dropped++; return; }
      this.onEvent(kind, this.others.get(from));
      this._broadcast({ t: 'e', id: from, k: kind }, from);
    } else this.dropped++;
  }
  _ok(msg) {
    if (!msg || typeof msg !== 'object' || Array.isArray(msg) || msg.v !== PROTOCOL || typeof msg.t !== 'string') return false;
    try { if (JSON.stringify(msg).length > MAX_BYTES) return false; } catch (e) { return false; }
    return true;
  }
  /** host: close the room to newcomers (those in it stay) */
  lock(on) { if (!this.isHost) return; this.locked = !!on; this.onChange(); }
  /** host: ask someone to leave (they are told; this visit they cannot come back while the room is locked) */
  kick(id) {
    if (!this.isHost) return false;
    const c = this.conns.get(id);
    if (!c) return false;
    this._send(c.conn, { t: 'kicked' });
    this._later(() => c.conn.close(), 200);
    this.conns.delete(id);
    if (this.others.delete(id)) this.onChange();
    this._broadcast({ t: 'bye', id });
    this._rosterNow();
    return true;
  }

  /* ---------------------------------------------------------------- joining */
  async join(code, name) {
    this.leave(true);
    this.name = cleanName(name);
    this.code = cleanCode(code);
    if (this.code.length !== 6) throw new Error('code');
    this.ending = '';
    this.onStatus('Đang tìm phòng…');
    this.peer = await this._open();
    this.isHost = false;
    await this._connect();
    this.retries = 0;
  }
  _connect() {
    return new Promise((resolve, reject) => {
      const conn = this.peer.connect(PREFIX + this.code, { reliable: false });
      const timer = setTimeout(() => reject(new Error('timeout')), 15000);
      let welcomed = false;
      this.hostConn = conn;
      this.hostLimit = bucket(40, 60);
      conn.on('open', () => this._send(conn, { t: 'hi', n: this.name }));
      conn.on('data', (msg) => {
        if (!this._ok(msg) || !this.hostLimit()) { this.dropped++; return; }
        if (msg.t === 'welcome' && !welcomed) { welcomed = true; clearTimeout(timer); this.myId = cleanId(msg.id) || this.myId; this.onStatus(`Đã vào phòng ${this.code} của ${cleanName(msg.host)}`); resolve(); return; }
        if (msg.t === 'refuse') { clearTimeout(timer); this.ending = 'refused'; reject(new Error(msg.why === 'locked' ? 'locked' : msg.why === 'full' ? 'full' : 'version')); return; }
        this._fromHost(msg);
      });
      conn.on('error', (e) => { if (!welcomed) { clearTimeout(timer); reject(e); } });
      this.peer.on('error', (e) => { if (!welcomed) { clearTimeout(timer); reject(e); } });
      conn.on('close', () => { if (welcomed) this._hostGone(); });
    });
  }
  _fromHost(msg) {
    if (msg.t === 's') {
      const id = cleanId(msg.id), x = num(msg.x, -400, 400), z = num(msg.z, -400, 400), y = num(msg.y, -1e6, 1e6);
      if (!id || id === this.myId || x === null || z === null || y === null) { this.dropped++; return; }
      let o = this.others.get(id);
      if (!o) { if (this.others.size >= MAX_GUESTS + 1) return; o = { name: '', x, z, yaw: y, t: 0 }; this.others.set(id, o); this.onChange(); }
      const named = this.roster.find((r) => r[0] === id);
      Object.assign(o, { name: named ? named[1] : o.name || 'Bạn đường', x, z, yaw: y, t: Date.now() });
    } else if (msg.t === 'e') {
      const kind = ['wave', 'stoke'].includes(msg.k) ? msg.k : null;
      const id = msg.id === 'host' ? 'host' : cleanId(msg.id);
      if (kind && id) this.onEvent(kind, this.others.get(id));
    } else if (msg.t === 'w') {
      const mood = num(msg.mood, 0, 4);
      this.onEvent('world', { day: !!msg.day, mood: mood === null ? 0 : mood | 0, wx: ['clear', 'cloudy', 'fog', 'rain', 'snow'].includes(msg.wx) ? msg.wx : '' });
    } else if (msg.t === 'roster' && Array.isArray(msg.list)) {
      this.roster = msg.list.slice(0, MAX_GUESTS + 1).map((r) => (Array.isArray(r) ? [r[0] === 'host' ? 'host' : cleanId(r[0]), cleanName(r[1])] : null)).filter((r) => r && r[0]);
      for (const [id, o] of this.others) { const r = this.roster.find((x) => x[0] === id); if (r) o.name = r[1]; }
      this.onChange();
    } else if (msg.t === 'bye') {
      const id = cleanId(msg.id);
      if (id && this.others.delete(id)) this.onChange();
    } else if (msg.t === 'kicked') {
      this.ending = 'kicked';
      this.onStatus('Chủ phòng đã mời bạn rời phòng. Tiến trình của bạn vẫn nguyên.');
      this.leave(true);
    } else this.dropped++;
  }
  /** the host's connection closed: the room is gone, or our own network dropped. Try twice, then say so. */
  _hostGone() {
    if (this.ending) return;
    this.others.clear(); this.roster = []; this.onChange();
    if (this.retries < 2 && this.peer) {
      this.retries++;
      this.onStatus(`Mất kết nối với chủ phòng · đang thử nối lại (${this.retries}/2)…`);
      this._later(() => { if (this.peer && !this.ending) this._connect().then(() => { this.retries = 0; }).catch(() => this._hostGone()); }, 2500 * this.retries);
      return;
    }
    this.ending = 'host';
    this.onStatus('Chủ phòng đã rời đi hoặc mất mạng, phòng đã đóng. Tiến trình của bạn vẫn nguyên, bạn có thể mở phòng mới.');
    this.leave(true);
  }

  /* ---------------------------------------------------------------- both */
  sendState(x, z, yaw) {
    if (!this.peer) return;
    const s = { t: 's', x: +x.toFixed(2), z: +z.toFixed(2), y: +yaw.toFixed(1) };
    if (this.isHost) this._broadcast({ ...s, id: 'host' });
    else this._send(this.hostConn, s);
  }
  sendEvent(kind) {
    if (!this.peer) return;
    if (this.isHost) this._broadcast({ t: 'e', id: 'host', k: kind });
    else this._send(this.hostConn, { t: 'e', k: kind });
  }
  /** host only: keep everyone under the same sky */
  sendWorld(day, mood, wx) { if (this.peer && this.isHost) this._broadcast({ t: 'w', day: !!day, mood, wx: ['clear', 'cloudy', 'fog', 'rain', 'snow'].includes(wx) ? wx : 'clear' }); }
  /** forget people not heard from in a while (their position stops moving) */
  prune() {
    const now = Date.now();
    for (const [id, o] of this.others) if (now - o.t > 8000) { this.others.delete(id); this.onChange(); }
  }
  /** leave (quiet: no "you left" line); closes every connection and timer */
  leave(quiet) {
    for (const id of this._timers) clearTimeout(id);
    this._timers.clear();
    if (this.peer) { try { this.peer.destroy(); } catch (e) { /* ignore */ } }
    if (!quiet && this.peer) this.ending = 'left';
    this.peer = null;
    this.hostConn = null;
    this.conns.clear();
    this.others.clear();
    this.roster = [];
    this.isHost = false;
    this.locked = false;
    this.code = '';
    this.onChange();
  }
}
