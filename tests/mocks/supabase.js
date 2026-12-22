// A stand-in for supabase-js, for the test tools only (?debug=1&cloud=mock on localhost; this file
// is not deployed). It copies the parts of the API cloud.js uses and the rules of the real project
// (supabase/migrations/: saves_and_telemetry + revisions_and_accounts): each user sees and writes only its own row; put_save
// writes only on the revision the caller last saw. The "server" lives in window.name, so it
// survives a reload of the same tab (the way a real server survives one). Tests reach it as
// window.__cloudMock: { state, save(), codeFor(email), otherDeviceWrites(uid, doc) }.
const load = () => { try { const s = JSON.parse(window.name || '{}'); return s && s.mock ? s.mock : null; } catch (e) { return null; } };
const state = load() || { users: {}, rows: {}, mail: {}, sent: {}, legacy: false, offline: false, revoked: {}, n: 0 };
const save = () => { window.name = JSON.stringify({ mock: state }); };
const listeners = [];
const uuid = () => `00000000-0000-4000-8000-${String(++state.n).padStart(12, '0')}`;
const fail = () => { if (state.offline) throw new TypeError('Failed to fetch'); };
const later = (v) => new Promise((r) => setTimeout(() => r(v), 30));

window.__cloudMock = {
  state, save,
  codeFor: (email) => state.mail[email],
  /** another device of this user writes a newer copy (the revision moves on) */
  otherDeviceWrites(uid, doc) { const r = state.rows[uid]; state.rows[uid] = { doc, rev: (r ? r.rev : 0) + 1, updated_at: new Date().toISOString() }; save(); },
};

export function createClient(url, key, opts = {}) {
  const storage = opts.auth && opts.auth.persistSession !== false ? opts.auth.storage : null;
  const K = 'mock-session';
  let mem = null;
  const read = () => { if (!storage) return mem; const v = storage.getItem(K); return v ? JSON.parse(v) : null; };
  const write = (s) => { if (!storage) { mem = s; return; } if (s) storage.setItem(K, JSON.stringify(s)); else storage.removeItem(K); };
  const emit = (ev, s) => { for (const fn of listeners) fn(ev, s); };
  const me = () => { const s = read(); return s && !state.revoked[s.user.id] ? s.user : null; };
  const session = (user) => { const s = { access_token: `tok-${user.id}`, user }; write(s); emit('SIGNED_IN', s); return s; };

  const auth = {
    async getSession() {
      fail();
      const s = read();
      if (s && state.revoked[s.user.id]) { write(null); emit('SIGNED_OUT', null); return { data: { session: null }, error: null }; }
      return later({ data: { session: s }, error: null });
    },
    async signInAnonymously() { fail(); const user = { id: uuid(), is_anonymous: true }; state.users[user.id] = user; save(); return later({ data: { user, session: session(user) }, error: null }); },
    async signInWithOtp({ email }) {
      fail();
      if (state.sent[email] && Date.now() - state.sent[email] < 60000) return later({ data: null, error: { message: 'For security purposes, you can only request this after 60 seconds' } });
      state.sent[email] = Date.now();
      state.mail[email] = String(100000 + Math.floor(Math.random() * 900000));
      save();
      return later({ data: {}, error: null });
    },
    async verifyOtp({ email, token, type }) {
      fail();
      if (type !== 'email' || !state.mail[email] || state.mail[email] !== token) return later({ data: {}, error: { message: 'Token has expired or is invalid' } });
      delete state.mail[email];
      let user = Object.values(state.users).find((u) => u.email === email);
      if (!user) { user = { id: uuid(), email, is_anonymous: false }; state.users[user.id] = user; }
      delete state.revoked[user.id];
      save();
      return later({ data: { user, session: session(user) }, error: null });
    },
    async signOut() { write(null); emit('SIGNED_OUT', null); return { error: null }; },
    onAuthStateChange(fn) { listeners.push(fn); return { data: { subscription: { unsubscribe() {} } } }; },
  };

  function from(table) {
    if (table !== 'saves') return { insert: async () => ({ error: null }) };
    const q = { cols: '', uid: null, op: 'select', value: null };
    const run = async () => {
      fail();
      const u = me();
      const row = u && q.uid === u.id ? state.rows[q.uid] : null;     // RLS: own row only
      if (q.op === 'select') {
        if (state.legacy && /\brev\b/.test(q.cols)) return { data: null, error: { message: 'column saves.rev does not exist' } };
        if (!row) return { data: null, error: null };
        const out = {};
        if (/\bdoc\b/.test(q.cols.replace(/doc->t/, ''))) out.doc = JSON.parse(JSON.stringify(row.doc));
        if (/doc->t/.test(q.cols)) out.t = row.doc.t;
        if (/updated_at/.test(q.cols)) out.updated_at = row.updated_at;
        if (/\brev\b/.test(q.cols)) out.rev = row.rev;
        return later({ data: out, error: null });
      }
      if (q.op === 'delete') {
        if (state.legacy) return { data: null, error: { message: 'permission denied' } };
        if (row) { delete state.rows[q.uid]; save(); }
        return later({ data: null, error: null });
      }
      return { data: null, error: null };
    };
    const chain = {
      select(cols) { q.cols = cols; return chain; },
      eq(col, v) { q.uid = v; return chain; },
      maybeSingle: run,
      delete() { q.op = 'delete'; return { eq(col, v) { q.uid = v; return run(); } }; },
      async upsert({ user_id: uid, doc }) {
        fail();
        const u = me();
        if (!u || u.id !== uid) return { error: { message: 'new row violates row-level security policy' } };
        const r = state.rows[uid];
        state.rows[uid] = { doc, rev: (r ? r.rev : 0) + 1, updated_at: new Date().toISOString() };
        save();
        return later({ error: null });
      },
    };
    return chain;
  }

  async function rpc(name, { p_doc: doc, p_rev: rev }) {
    fail();
    if (state.legacy || name !== 'put_save') return { data: null, error: { code: 'PGRST202', message: 'Could not find the function public.put_save' } };
    const u = me();
    if (!u) return { data: null, error: { message: 'not signed in' } };
    if (JSON.stringify(doc).length > 200000) return { data: null, error: { message: 'violates check constraint "saves_doc_size"' } };
    const r = state.rows[u.id];
    if (rev === 0) {
      if (r) return later({ data: -1, error: null });
      state.rows[u.id] = { doc, rev: 1, updated_at: new Date().toISOString() };
      save();
      return later({ data: 1, error: null });
    }
    if (!r || r.rev !== rev) return later({ data: -1, error: null });
    state.rows[u.id] = { doc, rev: r.rev + 1, updated_at: new Date().toISOString() };
    save();
    return later({ data: r.rev + 1, error: null });
  }

  return { auth, from, rpc };
}
