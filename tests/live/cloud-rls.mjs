// Developer tool: check the real Supabase project's rules with two real (anonymous) identities,
// using only the publishable key, the way a visitor's browser would. Run only on purpose:
//   node tests/live/cloud-rls.mjs
// It leaves behind two anonymous users and two tiny rows in `saves` marked {"test":"rls-check"}
// (before migration 2 (revisions_and_accounts) nobody may delete their own row; after it, this script deletes them).
// It never touches the telemetry table, never sends an email, never changes any setting.
const URL_ = 'https://koycwvchywvfstxtuujs.supabase.co';
const KEY = 'sb_publishable_YZGsEC4x3Q2K0ybeJikmig_teuxDySx';
const fails = [];
const check = (ok, text) => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${text}`); if (!ok) fails.push(text); };
const H = (token) => ({ apikey: KEY, 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) });

async function anon() {
  const r = await fetch(`${URL_}/auth/v1/signup`, { method: 'POST', headers: H(), body: JSON.stringify({ data: {} }) });
  const j = await r.json();
  if (!r.ok || !j.access_token) throw new Error(`anonymous sign-in refused (${r.status} ${j.msg || j.error_code || ''})`);
  return { token: j.access_token, id: j.user.id, anon: j.user.is_anonymous };
}
const rest = (path, token, init = {}) => fetch(`${URL_}/rest/v1/${path}`, { ...init, headers: { ...H(token), Prefer: 'return=representation', ...(init.headers || {}) } });
const rows = async (r) => { try { const j = await r.json(); return Array.isArray(j) ? j : j; } catch (e) { return null; } };

const A = await anon(), B = await anon();
check(A.anon && B.anon && A.id !== B.id, 'two real anonymous identities from the project (guests, as the site makes them)');
const doc = (who) => ({ test: 'rls-check', who, t: Date.now() });

let r = await rest('saves?on_conflict=user_id', A.token, { method: 'POST', headers: { Prefer: 'resolution=merge-duplicates,return=representation' }, body: JSON.stringify({ user_id: A.id, doc: doc('A') }) });
check(r.status === 201 || r.status === 200, `A writes its own copy (${r.status})`);
r = await rest('saves?on_conflict=user_id', B.token, { method: 'POST', headers: { Prefer: 'resolution=merge-duplicates,return=representation' }, body: JSON.stringify({ user_id: B.id, doc: doc('B') }) });
check(r.status === 201 || r.status === 200, `B writes its own copy (${r.status})`);

r = await rest('saves?select=user_id,doc', B.token);
let list = await rows(r);
check(Array.isArray(list) && list.length === 1 && list[0].user_id === B.id, `B reading every row sees only its own (${Array.isArray(list) ? list.length : r.status} row)`);
r = await rest(`saves?select=doc&user_id=eq.${A.id}`, B.token);
list = await rows(r);
check(Array.isArray(list) && list.length === 0, 'B asking for A\'s row by id gets nothing');
r = await rest(`saves?user_id=eq.${A.id}`, B.token, { method: 'PATCH', body: JSON.stringify({ doc: { hacked: true } }) });
list = await rows(r);
check(Array.isArray(list) && list.length === 0, `B updating A's row changes nothing (${r.status}, ${Array.isArray(list) ? list.length : '?'} rows)`);
r = await rest('saves', B.token, { method: 'POST', body: JSON.stringify({ user_id: A.id, doc: { hacked: true } }) });
check(r.status === 401 || r.status === 403 || r.status === 409, `B inserting a row in A's name is refused (${r.status})`);
r = await rest(`saves?user_id=eq.${A.id}`, B.token, { method: 'DELETE' });
list = await rows(r);
check(!Array.isArray(list) || list.length === 0, `B deleting A's row deletes nothing (${r.status})`);
r = await rest('saves?select=user_id', null);
list = await rows(r);
check(Array.isArray(list) && list.length === 0, `nobody signed in (the publishable key alone) sees no row (${Array.isArray(list) ? list.length : r.status})`);
r = await rest(`saves?select=doc&user_id=eq.${A.id}`, A.token);
list = await rows(r);
check(Array.isArray(list) && list.length === 1 && list[0].doc.who === 'A' && !list[0].doc.hacked, 'A\'s copy is as A left it');
r = await rest('saves?select=user_id,doc', A.token);
list = await rows(r);
check(Array.isArray(list) && list.length === 1, 'and A, too, sees only its own');

// migration 2 (revisions_and_accounts): is put_save there? (the site falls back to the older rule when it is not)
r = await fetch(`${URL_}/rest/v1/rpc/put_save`, { method: 'POST', headers: H(A.token), body: JSON.stringify({ p_doc: doc('A'), p_rev: 0 }) });
const j = await r.json().catch(() => ({}));
const hasRevisions = r.ok;
console.log(`      put_save: ${r.status} ${j.code || ''} → migration 2 (revisions_and_accounts) ${hasRevisions ? 'IS' : 'is NOT'} on the project`);
if (hasRevisions) {
  check(Number(j) === -1, 'with migration 2: a second "first copy" is refused (-1), the revision rule holds');
  r = await rest(`saves?user_id=eq.${A.id}`, A.token, { method: 'DELETE' }); list = await rows(r);
  check(Array.isArray(list) && list.length === 1, 'with migration 2: A may delete its own row (test rows removed)');
  await rest(`saves?user_id=eq.${B.id}`, B.token, { method: 'DELETE' });
} else {
  check(r.status === 404 && /PGRST202/.test(j.code || ''), 'without migration 2 the call fails with PGRST202, which is what cloud.js takes as "use the older rule"');
  console.log(`      left on the project: 2 anonymous users and 2 rows marked {"test":"rls-check"} (no delete policy before migration 2)`);
}
console.log(fails.length ? `\n${fails.length} check(s) failed` : '\nall live checks passed');
process.exitCode = fails.length ? 1 : 0;
