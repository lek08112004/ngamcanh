// A copy of the save on the project's Supabase, accounts, and the opt-in performance line.
//
// Local first: store.js stays the one source of truth. Everything you do is written on this
// device before anything goes over the network, and the game never waits on the network (except
// for at most `boot()`'s short look before the game starts, and only for a visitor who has synced
// before). supabase-js is loaded from the CDN only when it is first needed; without it the site
// simply carries on without a copy.
//
// Who is who:
//  - A guest: the first time there is progress to keep, supabase.auth.signInAnonymously() makes a
//    lasting anonymous user. Its identity lives in this browser only.
//  - An account: signing in with a 6-digit code sent by email (signInWithOtp + verifyOtp, type
//    'email'). The same account on another device reaches the same copy.
//  Row Level Security (supabase/migrations/: saves_and_telemetry + revisions_and_accounts) lets each user read and write only
//  its own row in `saves`. The publishable key below is meant to ship to browsers; it protects
//  nothing by itself, RLS does.
//
// Which copy wins: nobody's clock. The server keeps a revision number (`rev`) per save and writes
// only through put_save(doc, rev), which refuses if someone else wrote since the revision this
// device last saw. Then the visitor is asked which copy to keep (`onConflict`), with what each
// holds, and the one not kept is saved first as a backup in IndexedDB (idb.js). Until migration
// migration 2 has been run on the project, the older rule (newer `doc.t` wins, uploads pause when the
// cloud is ahead) is used, and the status line says so.
//
// Whose save is on this device: `cloud.owner` is the account the local save belongs to ('' =
// a guest's). Signing out asks whether to keep the progress here as a guest or remove it from this
// device; a different account's save never shows up under another.
//
// Telemetry (`settings.telemetry`, off until the visitor turns it on): one row per visit, after a
// minute of play: the tier, the average frame rate, the GPU's name string, day or night, the
// season. No id, no account, no email. It goes through a second client with no session, as `anon`.
import { store } from './store.js';
import { keepBackup } from './idb.js';

const URL_ = 'https://koycwvchywvfstxtuujs.supabase.co';
// the publishable key: meant to ship to every browser, it can do only what RLS allows
const KEY = 'sb_publishable_YZGsEC4x3Q2K0ybeJikmig_teuxDySx';

const query = new URLSearchParams(location.search);
// ?debug=1 counts only on this machine (as in main.js): on a public copy the cloud behaves as usual
const LOCAL = /^(localhost|127\.0\.0\.1|\[::1\])$/.test(location.hostname);
if (!LOCAL) query.delete('debug');
// the test tools run with ?debug=1: they leave the project alone unless asked (?cloud=1), or use
// an in-page stand-in for Supabase (?cloud=mock, tests/mocks/supabase.js, this machine only)
const MOCK = LOCAL && query.get('cloud') === 'mock';
export const enabled = MOCK || (query.get('cloud') !== '0' && !(query.has('debug') && query.get('cloud') !== '1'));

let lib = null;
let client = null;
let anonClient = null;
let started = false;      // the game is running (after this, a newer copy can no longer be taken in quietly)
let paused = false;       // stop uploading (a conflict waits for the visitor, the copy was deleted, the session ended)
let timer = 0;
let failures = 0;
let busy = false, again = false;
let lastSent = 0;         // when the last upload went through (uploads are spaced: see GAP)
// at least a minute between two uploads made by changes (walking alone changes the save every
// ~20 s): a few hundred visitors at once stay a few writes a second for the project. The progress
// is on the device at once anyway; a hidden or closing page sends what is waiting straight away.
const GAP = MOCK ? 0 : 60000;
let legacy = false;       // the project has no put_save yet (migration 2 (revisions_and_accounts) not run): the older rule
let conflict = null;      // { remote: { doc, rev, updated_at }, why } while the visitor has to choose
const watchers = [], conflictWatchers = [], accountWatchers = [];
let status = { state: enabled ? 'idle' : 'off', text: '' };

function setStatus(state, text) {
  status = { state, text };
  for (const fn of watchers) { try { fn(status); } catch (e) { console.warn('cloud status listener', e); } }
}
/** fn({state, text}) whenever the line under "Dữ liệu" should change. States: off, idle, local,
 *  busy, ok, offline, error, conflict, newer (legacy), signedout, paused */
export function onStatus(fn) { watchers.push(fn); fn(status); }
/** fn(conflict | null) when a choice between two copies is needed, or no longer */
export function onConflict(fn) { conflictWatchers.push(fn); fn(conflict); }
function setConflict(c) { conflict = c; for (const fn of conflictWatchers) { try { fn(c); } catch (e) { console.warn('cloud conflict listener', e); } } }
/** fn(account) when who is signed in changes: { kind: 'none'|'guest'|'email', email } */
export function onAccount(fn) { accountWatchers.push(fn); fn(account); }
let account = { kind: 'none', email: '' };
function setAccount(a) { account = a; for (const fn of accountWatchers) { try { fn(a); } catch (e) { console.warn('cloud account listener', e); } } }

async function loadLib() {
  if (!lib) lib = MOCK ? await import('../../tests/mocks/supabase.js') : await import('@supabase/supabase-js');
  return lib;
}
// supabase-js's session store, kept inside the save (store.js, `cloud.auth`: never exported, never uploaded)
const authStorage = {
  read() { try { return JSON.parse(store.get('cloud.auth', '') || '{}') || {}; } catch (e) { return {}; } },
  getItem(k) { const m = this.read(); return Object.prototype.hasOwnProperty.call(m, k) ? m[k] : null; },
  setItem(k, v) { const m = this.read(); m[k] = String(v); store.set('cloud.auth', JSON.stringify(m)); },
  removeItem(k) { const m = this.read(); delete m[k]; store.set('cloud.auth', JSON.stringify(m)); },
};
const hasSession = () => Object.keys(authStorage.read()).length > 0;

async function getClient() {
  if (client) return client;
  const { createClient } = await loadLib();
  client = createClient(URL_, KEY, {
    auth: { storage: authStorage, persistSession: true, autoRefreshToken: true, detectSessionInUrl: false },
  });
  client.auth.onAuthStateChange((event, session) => { describe(session); if (event === 'SIGNED_OUT' && started && store.get('cloud.owner', '')) sessionLost(); });
  return client;
}
function describe(session) {
  const u = session && session.user;
  setAccount(!u ? { kind: 'none', email: '' } : u.is_anonymous || !u.email ? { kind: 'guest', email: '' } : { kind: 'email', email: u.email });
}
/** an account's session ended (signed out elsewhere, or its refresh token expired): stop, say so */
function sessionLost() {
  paused = true;
  setStatus('signedout', 'Phiên đăng nhập đã hết · tiến độ vẫn lưu trên máy này, đăng nhập lại để tiếp tục sao lưu');
}
async function currentUser() {
  const c = await getClient();
  const { data } = await c.auth.getSession();
  describe(data && data.session);
  return data && data.session ? data.session.user : null;
}
/** the user to write as: the signed-in one; a guest's anonymous user is made only for a guest's save */
async function userId(create) {
  const u = await currentUser();
  if (u) return u.id;
  if (!create) return null;
  if (store.get('cloud.owner', '')) { sessionLost(); throw new Error('signed-out'); }   // an account's save: never into a new guest
  const c = await getClient();
  const { data: d, error } = await c.auth.signInAnonymously();
  if (error) throw error;
  describe(d.session);
  return d.user.id;
}
const clock = (iso) => { const d = iso ? new Date(iso) : new Date(); return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`; };
const withTimeout = (p, ms) => Promise.race([p, new Promise((_, no) => setTimeout(() => no(new Error('timeout')), ms))]);

/** the copy in the cloud: { t, rev, updated_at, doc } or null */
async function fetchRemote(uid, full) {
  const c = await getClient();
  const cols = full ? 'doc, updated_at' : 'updated_at, t:doc->t';
  let res = await c.from('saves').select(`${cols}${legacy ? '' : ', rev'}`).eq('user_id', uid).maybeSingle();
  if (res.error && !legacy && /rev/.test(String(res.error.message || ''))) { legacy = true; res = await c.from('saves').select(cols).eq('user_id', uid).maybeSingle(); }
  if (res.error) throw res.error;
  const data = res.data;
  if (!data) return null;
  const t = full ? Number(data.doc && data.doc.t) || 0 : Number(data.t) || 0;
  return { t, rev: Number(data.rev) || 0, updated_at: data.updated_at, doc: full ? data.doc : null };
}
const synced = () => store.get('cloud.synced', 0);
/** the progress has changed on this device since it last matched the cloud */
const localChanged = () => store.edited > synced();

/**
 * Before the game reads the save: if this browser has synced before and is online, look at the
 * cloud copy for at most `ms`. If only the cloud moved on, take it; if both moved on, the choice
 * is offered once the game runs. Never throws.
 */
export async function boot(ms = 1500) {
  if (!enabled || !navigator.onLine || !hasSession()) return;
  const look = (async () => {
    const u = await currentUser();
    if (!u) { if (store.get('cloud.owner', '')) sessionLost(); return; }
    const r = await fetchRemote(u.id, true);
    if (!r) { store.set('cloud.rev', 0); return; }
    const rev = store.get('cloud.rev', 0);
    const cloudMoved = legacy ? r.t > synced() && r.t > store.edited : r.rev !== rev;
    if (!cloudMoved) { if (localChanged()) schedule(1000); return; }
    if (!localChanged() && !started) {
      store.adopt(r.doc);
      adopted(r);
      setStatus('ok', `Đã lấy tiến độ từ bản lưu trên mây (${clock(r.updated_at)})`);
    } else raiseConflict(r, 'both');
  })().catch((e) => { setStatus('error', 'Chưa xem được bản trên mây · vẫn chơi bằng bản trên máy này'); void e; });
  try { await withTimeout(look, ms); } catch (e) { /* the look goes on in the background */ }
}
function adopted(r) {
  store.set('cloud.rev', r.rev);
  store.set('cloud.synced', store.edited);
}
function raiseConflict(remote, why) {
  paused = true;
  setStatus('conflict', 'Bản trên máy này và bản trên mây khác nhau · hãy chọn giữ bản nào');
  setConflict({ remote, why });
}

async function push() {
  timer = 0;
  if (paused || !enabled) return;
  if (busy) { again = true; return; }
  busy = true;
  try { await pushOnce(); } finally {
    busy = false;
    if (again) { again = false; schedule(1500); }
  }
}
async function pushOnce() {
  if (!navigator.onLine) { setStatus('offline', 'Ngoại tuyến · tiến độ vẫn lưu trên máy này, sẽ gửi khi có mạng'); return; }
  setStatus('busy', 'Đang lưu lên mây…');
  try {
    const uid = await withTimeout(userId(true), 15000);
    const doc = store.syncDoc();
    const c = await getClient();
    if (!legacy) {
      const { data, error } = await withTimeout(c.rpc('put_save', { p_doc: doc, p_rev: store.get('cloud.rev', 0) }), 15000);
      if (error && /put_save|function|PGRST202|42883/.test(`${error.code || ''} ${error.message || ''}`)) legacy = true;
      else if (error) throw error;
      else if (Number(data) < 0) {
        // someone wrote since we last looked: fetch it, and let the visitor choose
        const r = await withTimeout(fetchRemote(uid, true), 10000);
        if (!r) { store.set('cloud.rev', 0); schedule(500); setStatus('idle', 'Bản trên mây vừa bị xoá · sẽ gửi lại bản trên máy này'); return; }
        raiseConflict(r, 'push');
        return;
      } else {
        store.set('cloud.rev', Number(data));
        store.set('cloud.synced', doc.t);
        lastSent = Date.now();
        if (!store.get('cloud.owner', '') && account.kind === 'email') store.set('cloud.owner', uid);
        failures = 0;
        setStatus('ok', `Đã lưu lên mây lúc ${clock()}`);
        return;
      }
    }
    // the older rule, until migration 2 (revisions_and_accounts) is run: newer progress time wins, never overwrite a newer copy
    const r = await withTimeout(fetchRemote(uid, false), 10000);
    if (r && r.t > store.edited) { paused = true; setStatus('newer', 'Trên mây có tiến độ mới hơn · tải lại trang để dùng'); return; }
    const { error } = await withTimeout(c.from('saves').upsert({ user_id: uid, doc }, { onConflict: 'user_id' }), 15000);
    if (error) throw error;
    store.set('cloud.synced', doc.t);
    lastSent = Date.now();
    failures = 0;
    setStatus('ok', `Đã lưu lên mây lúc ${clock()} (máy chủ chưa được nâng cấp)`);
  } catch (e) {
    if (String(e && e.message) === 'signed-out') return;
    // offline, the free project asleep, the CDN down: keep everything here and try again later
    failures++;
    if (failures > 8) { paused = true; setStatus('error', 'Không lưu lên mây được sau nhiều lần thử · tiến độ vẫn trên máy này. Tải lại trang để thử lại'); return; }
    setStatus('error', 'Chưa lưu lên mây được · vẫn lưu trên máy này, sẽ thử lại');
    schedule(Math.min(300000, 20000 * 2 ** Math.min(failures, 4)));
  }
}
function schedule(ms) {
  if (!enabled || paused) return;
  clearTimeout(timer);
  timer = setTimeout(push, ms);
}

/** the game is running: from now on every change is copied, a few seconds after it settles */
export function start() {
  started = true;
  if (!enabled) return;
  // a few seconds after the first change, not after the last: walking changes the trek log all
  // the time, and a debounce that restarts on every change would never fire
  store.onChange(() => {
    if (timer || paused) return;
    const wait = Math.max(4000, lastSent + GAP - Date.now());
    setStatus('local', wait > 5000 ? `Đã lưu trên máy này · gửi lên mây sau khoảng ${Math.round(wait / 1000)} giây` : 'Đã lưu trên máy này · sẽ gửi lên mây sau ít giây');
    schedule(wait);
  });
  // leaving or hiding the page: what is waiting goes now (best effort; it is safe on the device either way)
  const now = () => { if (timer && !paused && localChanged()) { clearTimeout(timer); push(); } };
  addEventListener('pagehide', now);
  document.addEventListener('visibilitychange', () => { if (document.hidden) now(); });
  addEventListener('online', () => schedule(800));
  addEventListener('offline', () => setStatus('offline', 'Ngoại tuyến · tiến độ vẫn lưu trên máy này, sẽ gửi khi có mạng'));
  if (!navigator.onLine) setStatus('offline', 'Ngoại tuyến · tiến độ vẫn lưu trên máy này, sẽ gửi khi có mạng');
  else if (status.state === 'idle') setStatus('idle', hasSession() ? 'Có bản sao trên mây từ lần trước · thay đổi mới sẽ được gửi khi bạn chơi' : 'Tiến độ lưu trên máy này · sẽ được sao lưu lên mây khi bạn bắt đầu chơi');
  if (hasSession()) currentUser().catch(() => {});
  if (conflict) setConflict(conflict);
}

/* ---------------------------------------------------------------- accounts */
/** what a save holds, to compare two copies: when it last changed and a few counts */
export function summary(doc) {
  const d = doc || {};
  const n = (table, field) => (d[table] && Array.isArray(d[table][field]) ? d[table][field].length : 0);
  return {
    t: Number(d.t) || 0,
    flowers: n('story', 'flowers'), days: n('story', 'done'), woven: n('game', 'woven'),
    fish: n('fish', 'seen'), sky: n('sky', 'obs'), notes: n('home', 'notes'),
    bond: d.cat && Number.isFinite(d.cat.bond) ? Math.round(d.cat.bond) : 0,
  };
}
const EMAIL = /^[^\s@]{1,64}@[^\s@]{1,190}\.[^\s@]{2,24}$/;
/**
 * Send a sign-in code. Resolves { ok, text }. The words never say whether the address already
 * has an account. The 60 s wait between two sends is the visitor's side only; the project has its
 * own limit, which may refuse sooner (that is reported as is).
 */
export async function sendCode(email) {
  const e = String(email || '').trim().toLowerCase();
  if (!EMAIL.test(e)) return { ok: false, text: 'Địa chỉ email chưa đúng dạng' };
  if (!navigator.onLine) return { ok: false, text: 'Đang ngoại tuyến · cần mạng để gửi mã' };
  try {
    const c = await getClient();
    const { error } = await withTimeout(c.auth.signInWithOtp({ email: e, options: { shouldCreateUser: true } }), 15000);
    if (error) return { ok: false, text: /rate|limit|429|seconds/i.test(String(error.message)) ? 'Gửi quá nhanh · chờ một lát rồi thử lại' : 'Chưa gửi được mã · thử lại sau ít phút' };
    return { ok: true, text: 'Nếu địa chỉ này nhận được thư, một mã 6 số đã được gửi tới. Mã dùng được trong một thời gian ngắn.' };
  } catch (err) { return { ok: false, text: 'Chưa gửi được mã (mạng hoặc máy chủ) · thử lại sau' }; }
}
/**
 * Check the code. On success you are signed in to that account; then the progress on this device
 * and the account's copy are put together: no copy yet → this device's progress goes up; the
 * account has one and this device has none of its own → the account's is used; both → the
 * visitor chooses (onConflict). Resolves { ok, text, next: 'uploaded'|'adopt'|'choose'|'same' }.
 */
export async function verifyCode(email, code) {
  const e = String(email || '').trim().toLowerCase(), token = String(code || '').replace(/\D/g, '');
  if (token.length !== 6) return { ok: false, text: 'Mã gồm 6 chữ số' };
  try {
    const c = await getClient();
    const { data, error } = await withTimeout(c.auth.verifyOtp({ email: e, token, type: 'email' }), 15000);
    if (error || !data || !data.session) return { ok: false, text: /expired|invalid/i.test(String(error && error.message)) ? 'Mã không đúng hoặc đã hết hạn · gửi mã mới nếu cần' : 'Chưa đăng nhập được · thử lại' };
    describe(data.session);
    const uid = data.session.user.id;
    const prevOwner = store.get('cloud.owner', '');
    paused = false; failures = 0; setConflict(null);
    const r = await withTimeout(fetchRemote(uid, true), 10000);
    if (prevOwner === uid) {
      if (r) store.set('cloud.rev', r.rev);
      schedule(500);
      return { ok: true, text: 'Đã đăng nhập lại', next: 'same' };
    }
    if (prevOwner && prevOwner !== uid) {
      // the progress here belongs to another account (its session ended without signing out):
      // it is put aside as a backup, never carried into this one
      await keepBackup(store.syncDoc(), 'Tiến trình của tài khoản đăng nhập trước');
      store.set('cloud.owner', uid);
      if (r) { store.adopt(r.doc); adopted(r); } else { store.reset(); store.set('cloud.owner', uid); store.set('cloud.rev', 0); store.set('cloud.synced', 0); }
      return { ok: true, text: 'Đã đăng nhập. Tiến trình của tài khoản trước đã được cất vào bản sao khôi phục · trang sẽ tải lại', next: 'adopt' };
    }
    store.set('cloud.owner', uid);
    if (!r) { store.set('cloud.rev', 0); schedule(300); return { ok: true, text: 'Đã đăng nhập. Tiến trình trên máy này đang được đưa lên tài khoản', next: 'uploaded' }; }
    if (!store.edited) {
      store.adopt(r.doc);
      adopted(r);
      return { ok: true, text: 'Đã đăng nhập. Dùng tiến trình của tài khoản · trang sẽ tải lại', next: 'adopt' };
    }
    raiseConflict(r, 'signin');
    return { ok: true, text: 'Đã đăng nhập. Tài khoản đã có tiến trình: hãy chọn giữ bản nào', next: 'choose' };
  } catch (err) { return { ok: false, text: 'Chưa đăng nhập được (mạng hoặc máy chủ) · thử lại' }; }
}
/**
 * Settle a conflict: 'local' keeps this device's progress (the cloud's copy is kept as a backup
 * first, then overwritten); 'cloud' takes the cloud's copy (this device's is kept as a backup
 * first; the page should reload). Resolves { ok, text }.
 */
export async function resolve(which) {
  if (!conflict) return { ok: false, text: '' };
  const { remote } = conflict;
  try {
    if (which === 'local') {
      await keepBackup(remote.doc, 'Bản trên mây trước khi bị thay');
      store.set('cloud.rev', remote.rev);
      setConflict(null); paused = false;
      schedule(100);
      return { ok: true, text: 'Giữ bản trên máy này · bản trên mây cũ đã được cất vào bản sao khôi phục' };
    }
    await keepBackup(store.syncDoc(), 'Bản trên máy trước khi lấy bản trên mây');
    store.adopt(remote.doc);
    adopted(remote);
    setConflict(null); paused = false;
    return { ok: true, text: 'Dùng bản trên mây · bản trên máy cũ đã được cất vào bản sao khôi phục. Trang sẽ tải lại', reload: true };
  } catch (e) {
    return { ok: false, text: 'Chưa cất được bản sao khôi phục, nên chưa thay gì cả · thử lại (hoặc sao lưu ra file trước)' };
  }
}
/**
 * Sign out of an account. keep: the progress stays on this device as a guest's (it is no longer
 * tied to the account); otherwise it is removed from this device (the account keeps its copy) and
 * the page should reload. Display settings stay either way.
 */
export async function signOut(keep) {
  try { const c = await getClient(); await withTimeout(c.auth.signOut({ scope: 'local' }), 10000); } catch (e) { /* the local session is dropped below anyway */ }
  store.set('cloud.auth', '');
  store.set('cloud.owner', '');
  store.set('cloud.rev', 0);
  store.set('cloud.synced', 0);
  setConflict(null);
  describe(null);
  if (!keep) { store.reset(); paused = true; return { ok: true, reload: true, text: 'Đã đăng xuất và xoá tiến trình khỏi máy này · tài khoản vẫn giữ bản của nó' }; }
  paused = false;
  setStatus('idle', 'Đã đăng xuất · tiến trình ở lại máy này như một khách');
  return { ok: true, text: 'Đã đăng xuất · tiến trình ở lại máy này như một khách' };
}
/** delete this user's copy in the cloud (not the account, not this device's progress); uploads stop for this visit */
export async function deleteCloudCopy() {
  try {
    const u = await currentUser();
    if (!u) return { ok: false, text: 'Chưa có bản nào trên mây' };
    const c = await getClient();
    const { error } = await withTimeout(c.from('saves').delete().eq('user_id', u.id), 15000);
    if (error) return { ok: false, text: 'Máy chủ chưa cho xoá (máy chủ chưa được nâng cấp) · chưa xoá gì' };
    const r = await fetchRemote(u.id, false).catch(() => 'unknown');
    if (r) return { ok: false, text: 'Chưa chắc đã xoá được · thử lại sau' };
    store.set('cloud.rev', 0); store.set('cloud.synced', 0);
    paused = true;
    setStatus('paused', 'Đã xoá bản trên mây · tạm dừng sao lưu tới khi tải lại trang');
    return { ok: true, text: 'Đã xoá bản trên mây. Tiến trình trên máy này vẫn còn' };
  } catch (e) { return { ok: false, text: 'Chưa xoá được (mạng hoặc máy chủ)' }; }
}
/** retry now (after an error, or after the visitor has dealt with something) */
export function retry() { if (conflict) return; paused = false; failures = 0; schedule(50); }

/** one anonymous performance line; resolves true when the row was accepted */
export async function sendTelemetry(row) {
  if (!navigator.onLine || MOCK) return false;
  try {
    if (!anonClient) {
      const { createClient } = await loadLib();
      // no session at all: requests go as `anon`, the only role the telemetry policy lets insert
      anonClient = createClient(URL_, KEY, { auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false, storageKey: 'av-telemetry' } });
    }
    const { error } = await withTimeout(anonClient.from('telemetry').insert(row), 15000);
    return !error;
  } catch (e) { return false; }
}
