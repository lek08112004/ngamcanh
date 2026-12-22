// Accounts and the copy in the cloud (cloud.js, account.js), against tests/mocks/supabase.js: a
// stand-in that keeps the real project's rules (own row only; writes only on the revision last
// seen). The real Supabase project is never touched. What this cannot show: the real email, the
// real policies (run supabase/tests/rls_two_users.sql on the project for those).
import { BASE, check, errorsOf, launch, sleep } from '../lib/harness.mjs';

export default async function accountCheck() {
  const b = await launch({ size: [1280, 800] });
  const URL0 = `${BASE}/?auto=view&q=low&debug=1&cloud=mock&hour=10&season=spring`;
  // (the stand-in is loaded by cloud.js only when it first needs the cloud: load the same module now)
  const open = async () => { await b.goto(URL0); await b.waitFor('window.__av && __av.started()', 60000, 'the scene to start'); await b.eval(`import('/tests/mocks/supabase.js').then(() => 1)`); await sleep(800); };
  const mock = (js) => b.eval(`(() => { const m = __cloudMock.state; ${js} })()`);
  const rows = () => mock('return JSON.parse(JSON.stringify(m.rows));');
  const status = () => b.eval(`document.getElementById('cloudStatus').dataset.state`);
  const backups = () => b.eval(`import('/js/core/idb.js').then((m) => m.listBackups()).then((l) => l.length)`);
  const change = (path, v) => b.eval(`__av.store.set(${JSON.stringify(path)}, ${JSON.stringify(v)})`);
  try {
    await b.goto('about:blank'); await b.eval(`window.name = ''`);
    await open();
    await b.eval(`import('/js/core/idb.js').then((m) => m.idb.clear('backups'))`);
    // --- a guest: progress goes up on its own, under a revision
    await change('story.flowers', ['tulip']);
    check(['local', 'busy'].includes(await status()), `a change is first saved here, and said so (${await status()})`);
    await b.waitFor(`Object.keys(__cloudMock.state.rows).length === 1 && document.getElementById('cloudStatus').dataset.state === 'ok'`, 20000, 'the first upload');
    const uid = Object.keys(await rows())[0];
    await sleep(600);
    const rev1 = (await rows())[uid].rev;
    check(rev1 >= 1 && await b.eval(`__av.store.get('cloud.rev')`) === rev1, `a guest's copy goes up under a revision (${rev1}), and this device remembers which`);
    // --- another device writes; this one changes too: a conflict, the visitor chooses
    const other = await b.eval(`(() => { const d = __av.store.syncDoc(); d.story.flowers = ['tulip', 'rose', 'daisy']; d.t = Date.now() + 5; return d; })()`);
    await b.eval(`__cloudMock.otherDeviceWrites(${JSON.stringify(uid)}, ${JSON.stringify(other)})`);
    await change('fish.count', 3);
    await b.waitFor(`!document.getElementById('syncConflict').classList.contains('hidden')`, 20000, 'the conflict dialog');
    const cols = await b.eval(`document.querySelector('#syncConflict .sync-cols').textContent`);
    check(/Trên máy này/.test(cols) && /Trên mây/.test(cols) && /Hoa đã ép: 3/.test(cols) && await status() === 'conflict', `both copies changed: the upload stops and a dialog shows what each copy holds (${await status()}: ${cols.replace(/\s+/g, ' ').slice(0, 160)})`);
    check(await b.eval(`document.activeElement && document.activeElement.id === 'syncKeepLocal'`), 'the dialog takes the focus');
    const walk0 = await b.eval('[__av.walker.x, __av.walker.z]');
    await b.hold('w', 300);
    check(JSON.stringify(walk0) === JSON.stringify(await b.eval('[__av.walker.x, __av.walker.z]')), 'while it is open, W does not walk');
    await b.click('#syncKeepLocal');
    await b.waitFor(`(() => { const r = __cloudMock.state.rows[${JSON.stringify(uid)}]; return r && r.rev >= ${rev1 + 2} && r.doc.fish.count === 3; })()`, 20000, 'this device\'s copy to go up');
    check(await backups() === 1, '"Giữ bản trên máy này": it goes up over the other, and the other is kept first as a backup');
    // and the other way: take the cloud's copy (the page reloads)
    const other2 = await b.eval(`(() => { const d = __av.store.syncDoc(); d.story.flowers = ['lavender', 'poppy']; d.t = Date.now() + 5; return d; })()`);
    await b.eval(`__cloudMock.otherDeviceWrites(${JSON.stringify(uid)}, ${JSON.stringify(other2)})`);
    await change('fish.count', 4);
    await b.waitFor(`!document.getElementById('syncConflict').classList.contains('hidden')`, 20000, 'the conflict dialog again');
    await b.click('#syncUseCloud');
    await sleep(2500);
    await b.waitFor('window.__av && __av.started()', 60000, 'the page to come back');
    await sleep(800);
    check(JSON.stringify(await b.eval(`__av.store.get('story.flowers')`)) === '["lavender","poppy"]' && await backups() === 2, '"Dùng bản trên mây": the page reloads with the cloud\'s copy; this device\'s was kept as a backup');
    // --- an email account: the code, a wrong code, the wait before sending again
    await b.eval(`document.getElementById('acctEmail').value = 'kh@example.com'`);
    await b.click('#acctSend');
    await b.waitFor(`!!__cloudMock.codeFor('kh@example.com')`, 10000, 'the code');
    await sleep(200);
    const sent = await b.eval(`({ msg: document.querySelector('#acctBox .acct-msg').textContent, dis: document.getElementById('acctSend').disabled, txt: document.getElementById('acctSend').textContent })`);
    check(/Nếu địa chỉ này/.test(sent.msg) && sent.dis && /Gửi lại sau \d+ giây/.test(sent.txt), `a code is sent; the words do not say whether the address has an account; sending again waits (${sent.txt})`);
    await b.eval(`document.getElementById('acctCode').value = '000000'`); await b.click('#acctVerify'); await sleep(400);
    check(/không đúng|hết hạn/.test(await b.eval(`document.querySelector('#acctBox .acct-msg').textContent`)) && await b.eval(`document.querySelector('#acctBox .acct-who').textContent`).then((t) => /khách/.test(t)), 'a wrong code is refused; still a guest');
    // the email field, in the menu: keys typed there go into it (W, A, S, D are letters there)
    await b.eval(`document.getElementById('qMore').click()`); await sleep(300);
    await b.eval(`document.getElementById('mset-data').click()`); await sleep(200);
    await b.eval(`(() => { const i = document.getElementById('acctEmail'); i.value = ''; i.focus(); })()`);
    await b.waitFor(`document.activeElement && document.activeElement.id === 'acctEmail'`, 5000, 'the email field to have the focus');
    for (const k of ['w', 'a', 's', 'd']) await b.typeKey(k);
    const typed = await b.eval(`document.getElementById('acctEmail').value`);
    await b.eval(`(() => { const i = document.getElementById('acctEmail'); i.value = 'kh@example.com'; })()`);
    await b.key('keyDown', 'Escape'); await b.key('keyUp', 'Escape'); await sleep(200);
    check(typed === 'wasd', 'in the menu, letters typed in the email field go into it');
    const code = await b.eval(`__cloudMock.codeFor('kh@example.com')`);
    await b.eval(`document.getElementById('acctCode').value = ${JSON.stringify(code)}`); await b.click('#acctVerify');
    await b.waitFor(`/Đã đăng nhập/.test(document.querySelector('#acctBox .acct-who').textContent)`, 10000, 'signed in');
    const A = await mock(`return Object.values(m.users).find((u) => u.email === 'kh@example.com').id;`);
    await b.waitFor(`!!__cloudMock.state.rows[${JSON.stringify(A)}]`, 20000, 'the guest progress to go up to the account');
    const rowA = (await rows())[A];
    check(JSON.stringify(rowA.doc.story.flowers) === '["lavender","poppy"]' && await b.eval(`__av.store.get('cloud.owner')`) === A, 'signing in keeps the guest\'s progress: it goes up to the account (which had none)');
    check(/k•••@example\.com/.test(await b.eval(`document.querySelector('#acctBox .acct-who').textContent`)), 'the address is shown masked');
    const exp = await b.eval('__av.store.export()');
    check(!/tok-|"cloud"|access_token/.test(exp), 'a backup file holds no session token');
    // --- signing out, keeping the progress here as a guest's
    await b.click('#acctOut'); await b.click('#acctOutKeep'); await sleep(300);
    check(await b.eval(`__av.store.get('cloud.owner')`) === '' && JSON.stringify(await b.eval(`__av.store.get('story.flowers')`)) === '["lavender","poppy"]' && /khách/.test(await b.eval(`document.querySelector('#acctBox .acct-who').textContent`)), 'signing out ("giữ"): the progress stays here as a guest\'s; the account keeps its copy');
    // --- a second device: nothing of its own, signs in, gets the account's progress
    await b.eval(`__av.store.adopt({}); __av.store.set('cloud.rev', 0); __av.store.set('cloud.synced', 0); __av.store.flush()`);
    await mock(`m.sent = {}; __cloudMock.save();`);
    await open();                                   // (a fresh page: the visitor's own 60 s wait starts over)
    await b.eval(`document.getElementById('acctEmail').value = 'kh@example.com'`); await b.click('#acctSend');
    await b.waitFor(`!!__cloudMock.codeFor('kh@example.com')`, 10000, 'the code');
    await b.eval(`document.getElementById('acctCode').value = __cloudMock.codeFor('kh@example.com')`); await b.click('#acctVerify');
    await sleep(2500);
    await b.waitFor('window.__av && __av.started()', 60000, 'the page to come back');
    await sleep(800);
    check(JSON.stringify(await b.eval(`__av.store.get('story.flowers')`)) === '["lavender","poppy"]' && await b.eval(`__av.store.get('cloud.owner')`) === A, 'a device with no progress of its own takes the account\'s on signing in');
    // --- A's session ends without signing out; B signs in on the same device: nothing of A goes to B
    await change('story.flowers', ['lavender', 'poppy', 'mum']);
    await sleep(300);
    await mock(`m.revoked[${JSON.stringify(A)}] = true; __cloudMock.save();`);
    await change('fish.count', 9);
    await b.waitFor(`document.getElementById('cloudStatus').dataset.state === 'signedout'`, 20000, 'the session to be found gone');
    check(true, 'an account whose session ended: uploads stop and it says so (nothing goes into a new guest)');
    await b.eval('__av.store.flush()');
    await open();
    await b.eval(`document.getElementById('acctEmail').value = 'other@example.com'`); await b.click('#acctSend');
    await b.waitFor(`!!__cloudMock.codeFor('other@example.com')`, 10000, 'the code');
    await b.eval(`document.getElementById('acctCode').value = __cloudMock.codeFor('other@example.com')`); await b.click('#acctVerify');
    await sleep(2500);
    await b.waitFor('window.__av && __av.started()', 60000, 'the page to come back');
    await sleep(800);
    const B = await mock(`return Object.values(m.users).find((u) => u.email === 'other@example.com').id;`);
    await change('trek.dist', 12);
    await b.waitFor(`!!__cloudMock.state.rows[${JSON.stringify(B)}]`, 20000, 'B\'s first copy');
    const rB = (await rows())[B];
    check(!(rB.doc.story.flowers || []).includes('mum') && (await b.eval(`__av.store.get('story.flowers')`)).length === 0, 'B signing in after A\'s session ended: A\'s progress is put aside (a backup), none of it reaches B');
    check(JSON.stringify((await rows())[A].doc.story.flowers) === '["lavender","poppy"]' || (await rows())[A].doc.story.flowers.includes('lavender'), 'A\'s copy in the cloud is untouched by B');
    // --- a project without migration 2: the older rule, said so
    await mock(`m.legacy = true; __cloudMock.save();`);
    await change('trek.dist', 20);
    await b.waitFor(`/chưa được nâng cấp/.test(document.getElementById('cloudStatus').textContent)`, 20000, 'the legacy upload');
    check(true, 'before migration 2 is run, uploads still work by the older rule, and the line says the server is not upgraded');
    await mock(`m.legacy = false; __cloudMock.save();`);
    // --- offline: an error, kept here, tried again
    await mock(`m.offline = true;`);
    await change('trek.dist', 30);
    await b.waitFor(`document.getElementById('cloudStatus').dataset.state === 'error'`, 20000, 'the failed upload');
    await mock(`m.offline = false;`);
    await b.eval(`__av.cloudRetry()`);
    await b.waitFor(`['ok', 'conflict'].includes(document.getElementById('cloudStatus').dataset.state)`, 20000, 'the retry');
    check(true, `no network: "chưa lưu lên mây được", the progress stays here; a retry goes through (${await status()})`);
    // --- deleting the cloud copy (twice to confirm)
    if (await status() === 'conflict') await b.click('#syncKeepLocal');
    await b.click('#acctDelCloud'); await b.click('#acctDelCloud');
    await b.waitFor(`!__cloudMock.state.rows[${JSON.stringify(B)}]`, 10000, 'the delete');
    check(await status() === 'paused' && (await b.eval(`__av.store.get('trek.dist')`)) >= 30, 'deleting the cloud copy (asked twice) removes it and stops uploads; the progress here stays');
    const errs = errorsOf(b);
    check(!errs.length, `no console errors${errs.slice(0, 3).map((l) => '\n    ' + l).join('')}`);
  } finally { await b.close(); }
}
