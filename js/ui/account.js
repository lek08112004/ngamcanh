// "Tài khoản và sao lưu" (in the menu, Tuỳ chỉnh → Dữ liệu) and the dialog that asks which copy
// of the save to keep. All the work is in cloud.js; this module only draws it and passes on what
// the visitor chooses. Text from the outside (an email address) is only ever set as textContent.
import * as cloud from '../core/cloud.js';
import { listBackups, keepBackup, usage, idbReason } from '../core/idb.js';
import { store } from '../core/store.js';

const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; };
const btn = (text, cls = 'chip') => { const b = el('button', cls, text); b.type = 'button'; return b; };
/** an address shown back to its owner, with the middle of the name hidden (screens are looked at by others) */
const mask = (e) => { const [n, d] = String(e).split('@'); return d ? `${n.slice(0, n.length > 3 ? 2 : 1)}•••@${d}` : ''; };
const when = (t) => { if (!t) return 'chưa có'; const d = new Date(t); return `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')} ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`; };
const COOL = 60;

/**
 * Build the section. ctx: { toast(text), reload() }. Returns the element to put in the menu.
 * Also builds the conflict dialog (once, on the page).
 */
export function createAccount(ctx) {
  const box = el('div', 'acct');
  box.id = 'acctBox';
  const who = el('p', 'acct-who');
  who.setAttribute('role', 'status');
  const msg = el('p', 'acct-msg');
  msg.setAttribute('aria-live', 'polite');
  const say = (text, kind = '') => { msg.textContent = text; msg.dataset.kind = kind; };

  // signing in: an address, then the code it receives
  const form = el('div', 'acct-form');
  const emailIn = el('input'); emailIn.type = 'email'; emailIn.id = 'acctEmail'; emailIn.autocomplete = 'email'; emailIn.placeholder = 'email của bạn'; emailIn.maxLength = 254;
  const emailLab = el('label', 'acct-lab', 'Email'); emailLab.htmlFor = 'acctEmail';
  const send = btn('Gửi mã'); send.id = 'acctSend';
  const codeIn = el('input'); codeIn.id = 'acctCode'; codeIn.inputMode = 'numeric'; codeIn.autocomplete = 'one-time-code'; codeIn.maxLength = 6; codeIn.placeholder = 'mã 6 số';
  const codeLab = el('label', 'acct-lab', 'Mã trong thư'); codeLab.htmlFor = 'acctCode';
  const verify = btn('Xác nhận'); verify.id = 'acctVerify';
  const codeRow = el('div', 'acct-row');
  codeRow.append(codeLab, codeIn, verify);
  codeRow.hidden = true;
  const emailRow = el('div', 'acct-row');
  emailRow.append(emailLab, emailIn, send);
  form.append(emailRow, codeRow, el('p', 'fineprint', 'Không bắt buộc. Đăng nhập để dùng cùng tiến trình trên nhiều thiết bị. Tài khoản chỉ mang tiến trình: ảnh trong album và Sổ viết vẫn chỉ ở trình duyệt này (xem bảng dưới). Không có mật khẩu: mỗi lần đăng nhập, một mã 6 số được gửi tới email. Email không hiện cho người chơi khác và không nằm trong thông tin hiệu năng.'));

  // signed in: sign out (and what happens to the progress here), delete the cloud copy
  const signed = el('div', 'acct-signed');
  const out = btn('Đăng xuất…'); out.id = 'acctOut';
  const outAsk = el('div', 'acct-ask');
  outAsk.hidden = true;
  const keep = btn('Giữ tiến trình trên máy này (thành khách)'); keep.id = 'acctOutKeep';
  const drop = btn('Xoá khỏi máy này'); drop.id = 'acctOutDrop';
  const outNo = btn('Thôi');
  outAsk.append(el('p', 'fineprint', 'Tài khoản vẫn giữ bản trên mây của nó. Trên máy này, tiến trình có thể ở lại như của một khách, hoặc được xoá đi.'), keep, drop, outNo);
  signed.append(out, outAsk);

  const tools = el('div', 'acct-tools');
  const retry = btn('Thử gửi lại ngay'); retry.id = 'acctRetry';
  const delCloud = btn('Xoá bản trên mây…'); delCloud.id = 'acctDelCloud';
  const reopen = btn('Chọn bản để giữ…'); reopen.id = 'acctReopen';
  tools.append(retry, reopen, delCloud);

  const backs = el('details', 'acct-backups');
  const backsSum = el('summary', '', 'Bản sao khôi phục');
  const backsList = el('ol', 'acct-blist');
  const room = el('p', 'fineprint');
  backs.append(backsSum, el('p', 'fineprint', 'Mỗi khi một bản lưu bị thay (chọn bản trên mây, đổi tài khoản…), bản cũ được cất ở đây, trong bộ nhớ của trình duyệt này (tối đa năm bản). Tải về để giữ lâu hơn.'), backsList, room);
  // where each kind of data lives, plainly: what goes to the cloud, which file holds it, what is lost
  const where = el('details', 'acct-where');
  where.append(el('summary', '', 'Dữ liệu của bạn nằm ở đâu'));
  const tbl = el('table', 'acct-table');
  const thead = el('tr');
  for (const h of ['Loại', 'Lưu ở', 'Lên mây (tài khoản)', 'Có trong tệp', 'Xoá dữ liệu trình duyệt']) thead.append(el('th', '', h));
  tbl.append(thead);
  for (const row of [
    ['Tiến trình (hoa, cá, sao, Choco, nhật ký, ghi chú bên bàn, tên thung lũng)', 'Trình duyệt này', 'Có, nếu sao lưu đang bật', 'Sao lưu tiến trình', 'Mất trên máy; còn trên mây nếu đã gửi lên'],
    ['Cài đặt của máy (chất lượng, phím, độ nhạy, nhạc, âm lượng, cỡ chữ)', 'Trình duyệt này', 'Không', 'Không', 'Mất, về mặc định'],
    ['Sổ viết', 'Trình duyệt này (IndexedDB)', 'Không', 'Xuất tất cả (Sổ viết)', 'Mất, trừ khi đã xuất'],
    ['Ảnh, chú thích, yêu thích', 'Trình duyệt này (IndexedDB)', 'Không', 'Xuất album', 'Mất, trừ khi đã xuất'],
    ['Bản sao khôi phục', 'Trình duyệt này (IndexedDB)', 'Không', 'Tải về từng bản', 'Mất'],
    ['Phiên đăng nhập', 'Trình duyệt này', 'Không', 'Không bao giờ', 'Phải đăng nhập lại'],
  ]) { const tr = el('tr'); for (const c of row) tr.append(el('td', '', c)); tbl.append(tr); }
  where.append(tbl, el('p', 'fineprint', 'Đổi sang máy khác: đăng nhập cùng email sẽ mang theo tiến trình; Sổ viết và album phải xuất ở máy cũ rồi nhập ở máy mới. Không có gì trong số này được gửi cho người cùng phòng khi đi cùng bạn.'));
  box.append(who, form, signed, tools, msg, backs, where,
    el('p', 'fineprint', 'Xoá tài khoản: trang chưa làm được việc này (cần một máy chủ riêng có quyền quản trị). Bạn có thể xoá bản trên mây và tiến trình trên máy; tài khoản rỗng thì vẫn còn.'));

  /* ---- state ---- */
  let acct = { kind: 'none', email: '' }, st = { state: 'off' }, coolUntil = 0, coolTimer = 0, sentTo = '';
  function sync() {
    const isEmail = acct.kind === 'email';
    who.textContent = !cloud.enabled ? 'Sao lưu lên mây đang tắt ở bản này · tiến trình chỉ lưu trên máy' : isEmail ? `Đã đăng nhập: ${mask(acct.email)}` : acct.kind === 'guest' ? 'Đang chơi như khách · có bản sao ẩn danh, chỉ trình duyệt này mở được' : 'Đang chơi như khách · tiến trình lưu trên máy này';
    form.hidden = !cloud.enabled || isEmail;
    signed.hidden = !isEmail;
    retry.hidden = !['error', 'offline', 'paused'].includes(st.state);
    reopen.hidden = st.state !== 'conflict';
    delCloud.hidden = !cloud.enabled || acct.kind === 'none';
    box.dataset.state = st.state;
  }
  function cooldown() {
    const left = Math.ceil((coolUntil - Date.now()) / 1000);
    send.disabled = left > 0;
    send.textContent = left > 0 ? `Gửi lại sau ${left} giây` : sentTo ? 'Gửi lại mã' : 'Gửi mã';
    if (left > 0) coolTimer = setTimeout(cooldown, 1000); else coolTimer = 0;
  }
  cloud.onAccount((a) => { acct = a; sync(); });
  cloud.onStatus((s) => { st = s; sync(); });

  send.addEventListener('click', async () => {
    if (Date.now() < coolUntil) return;
    send.disabled = true; say('Đang gửi mã…', 'busy');
    const r = await cloud.sendCode(emailIn.value);
    say(r.text, r.ok ? 'ok' : 'error');
    if (r.ok) { sentTo = emailIn.value.trim().toLowerCase(); codeRow.hidden = false; codeIn.focus(); coolUntil = Date.now() + COOL * 1000; clearTimeout(coolTimer); }
    cooldown();
  });
  emailIn.addEventListener('keydown', (e) => { if (e.key === 'Enter') send.click(); });
  codeIn.addEventListener('input', () => { codeIn.value = codeIn.value.replace(/\D/g, '').slice(0, 6); });
  codeIn.addEventListener('keydown', (e) => { if (e.key === 'Enter') verify.click(); });
  verify.addEventListener('click', async () => {
    verify.disabled = true; say('Đang kiểm tra mã…', 'busy');
    const r = await cloud.verifyCode(sentTo || emailIn.value, codeIn.value);
    verify.disabled = false;
    say(r.text, r.ok ? 'ok' : 'error');
    if (!r.ok) return;
    codeIn.value = ''; codeRow.hidden = true; sentTo = '';
    if (r.next === 'adopt') setTimeout(() => ctx.reload(), 1200);
  });
  out.addEventListener('click', () => { outAsk.hidden = false; keep.focus(); });
  outNo.addEventListener('click', () => { outAsk.hidden = true; out.focus(); });
  keep.addEventListener('click', async () => { const r = await cloud.signOut(true); outAsk.hidden = true; say(r.text, 'ok'); });
  drop.addEventListener('click', async () => {
    try { await keepBackup(store.syncDoc(), 'Tiến trình trên máy trước khi đăng xuất và xoá'); } catch (e) { say(`Chưa cất được bản sao khôi phục (${idbReason(e)}), nên chưa xoá gì`, 'error'); return; }
    const r = await cloud.signOut(false);
    say(r.text, 'ok');
    if (r.reload) setTimeout(() => ctx.reload(), 1200);
  });
  retry.addEventListener('click', () => { cloud.retry(); say('Đang thử lại…', 'busy'); });
  let delArmed = 0;
  delCloud.addEventListener('click', async () => {
    if (Date.now() > delArmed) { delArmed = Date.now() + 5000; delCloud.textContent = 'Bấm lần nữa để xoá bản trên mây'; setTimeout(() => { delCloud.textContent = 'Xoá bản trên mây…'; }, 5000); return; }
    delArmed = 0; delCloud.textContent = 'Xoá bản trên mây…';
    const r = await cloud.deleteCloudCopy();
    say(r.text, r.ok ? 'ok' : 'error');
  });
  reopen.addEventListener('click', () => dialog.show());

  /* ---- backups ---- */
  async function renderBackups() {
    backsList.textContent = '';
    let list = [];
    try { list = await listBackups(); } catch (e) { backsList.append(el('li', '', `Không đọc được: ${idbReason(e)}`)); return; }
    backsSum.textContent = `Bản sao khôi phục (${list.length})`;
    if (!list.length) backsList.append(el('li', 'fineprint', 'Chưa có bản nào.'));
    for (const b of list) {
      const li = el('li');
      let s = {};
      try { s = cloud.summary(JSON.parse(b.text)); } catch (e) { /* shown without counts */ }
      li.append(el('b', '', when(b.id)), el('span', '', ` · ${b.why} · ${s.flowers || 0} hoa, ${s.fish || 0} loài cá, ${s.sky || 0} mục tiêu kính`));
      const dl = btn('Tải về');
      dl.addEventListener('click', () => {
        const blob = new Blob([JSON.stringify({ app: 'aurora-vale', exported: new Date().toISOString(), ...JSON.parse(b.text) }, null, 2)], { type: 'application/json' });
        const a = document.createElement('a');
        a.href = URL.createObjectURL(blob); a.download = `aurora-vale-ban-sao-${b.id}.json`;
        a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 2000);
      });
      const use = btn('Dùng bản này…');
      let armed = 0;
      use.addEventListener('click', async () => {
        if (Date.now() > armed) { armed = Date.now() + 5000; use.textContent = 'Bấm lần nữa: thay tiến trình hiện tại'; return; }
        try { await keepBackup(store.syncDoc(), 'Tiến trình trên máy trước khi dùng một bản sao'); } catch (e) { say(`Chưa cất được tiến trình hiện tại (${idbReason(e)}), nên chưa thay gì`, 'error'); return; }
        store.import(JSON.stringify({ app: 'aurora-vale', ...JSON.parse(b.text) }));
        say('Đã dùng bản sao · trang sẽ tải lại', 'ok');
        setTimeout(() => ctx.reload(), 1000);
      });
      li.append(' ', dl, ' ', use);
      backsList.append(li);
    }
    const u = await usage();
    room.textContent = u && u.quota ? `Trang đang dùng khoảng ${(u.used / 1048576).toFixed(1)} MB bộ nhớ của trình duyệt (cho phép tới khoảng ${Math.round(u.quota / 1048576)} MB).` : '';
  }
  backs.addEventListener('toggle', () => { if (backs.open) renderBackups(); });

  /* ---- the choice between two copies ---- */
  const dialog = createConflictDialog(ctx, say);
  cloud.onConflict((c) => { if (c) dialog.open(c); else dialog.close(); sync(); });

  sync();
  return { el: box, refresh: () => { sync(); if (backs.open) renderBackups(); }, dialogOpen: () => dialog.isOpen() };
}

function createConflictDialog(ctx, say) {
  const wrap = el('div', 'sync-conflict hidden');
  wrap.id = 'syncConflict';
  wrap.setAttribute('role', 'dialog');
  wrap.setAttribute('aria-modal', 'true');
  wrap.setAttribute('aria-labelledby', 'syncConflictTitle');
  const card = el('div', 'glass sync-card');
  const title = el('h2', '', 'Giữ bản lưu nào?');
  title.id = 'syncConflictTitle';
  const why = el('p', 'sync-why');
  const cols = el('div', 'sync-cols');
  const local = btn('Giữ bản trên máy này', 'chip primary'); local.id = 'syncKeepLocal';
  const remote = btn('Dùng bản trên mây', 'chip'); remote.id = 'syncUseCloud';
  const later = btn('Để sau', 'chip'); later.id = 'syncLater';
  const note = el('p', 'fineprint', 'Bản không được chọn không mất: nó được cất vào "Bản sao khôi phục" (Tuỳ chỉnh → Dữ liệu) trước khi bị thay. Trong lúc chưa chọn, tiến trình vẫn lưu trên máy này nhưng không gửi lên mây.');
  const res = el('p', 'acct-msg'); res.setAttribute('aria-live', 'polite');
  const row = el('div', 'sync-row');
  row.append(local, remote, later);
  card.append(title, why, cols, row, res, note);
  wrap.append(card);
  document.body.append(wrap);
  let ret = null, isOpen = false;
  const column = (head, s, at) => {
    const c = el('div', 'sync-col');
    c.append(el('b', '', head), el('span', '', `Thay đổi lần cuối: ${when(s.t)}${at ? ` · gửi lên lúc ${when(Date.parse(at))}` : ''}`));
    const ul = el('ul');
    for (const [k, v] of [['Hoa đã ép', s.flowers], ['Trang "Một ngày ở trại"', s.days], ['Chòm sao đã khâu', s.woven], ['Loài cá đã câu', s.fish], ['Mục tiêu đã ngắm qua kính', s.sky], ['Ghi chú bên bàn', s.notes], ['Độ thân với Choco', s.bond]]) ul.append(el('li', '', `${k}: ${v}`));
    c.append(ul);
    return c;
  };
  const api = {
    open(c) {
      cols.textContent = '';
      cols.append(column('Trên máy này', cloud.summary(store.syncDoc())), column('Trên mây', cloud.summary(c.remote.doc), c.remote.updated_at));
      why.textContent = c.why === 'signin' ? 'Tài khoản này đã có tiến trình từ trước, và máy này cũng có tiến trình riêng.' : 'Từ lần đồng bộ trước, cả máy này và một nơi khác (thiết bị hoặc tab khác) đều đã thay đổi tiến trình.';
      res.textContent = '';
      if (!isOpen) ret = document.activeElement;
      isOpen = true;
      wrap.classList.remove('hidden');
      local.focus();
    },
    close() {
      if (!isOpen) return;
      isOpen = false;
      wrap.classList.add('hidden');
      if (ret && document.contains(ret)) ret.focus({ preventScroll: true });
    },
    show() { if (isOpen) return; isOpen = true; ret = document.activeElement; wrap.classList.remove('hidden'); local.focus(); },
    isOpen: () => isOpen,
  };
  const pick = async (which) => {
    local.disabled = remote.disabled = true;
    const r = await cloud.resolve(which);
    local.disabled = remote.disabled = false;
    res.textContent = r.text;
    if (!r.ok) return;
    say(r.text, 'ok');
    ctx.toast(r.text);
    if (r.reload) setTimeout(() => ctx.reload(), 1200);
  };
  local.addEventListener('click', () => pick('local'));
  remote.addEventListener('click', () => pick('cloud'));
  later.addEventListener('click', () => { api.close(); ctx.toast('Chưa chọn: tiến trình vẫn lưu trên máy này, chưa gửi lên mây. Chọn lại trong Tuỳ chỉnh → Dữ liệu'); });
  // a dialog: Tab stays inside it; Esc is "Để sau"
  wrap.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') { e.stopPropagation(); later.click(); return; }
    if (e.key !== 'Tab') return;
    const f = [local, remote, later].filter((x) => !x.disabled);
    const i = f.indexOf(document.activeElement);
    e.preventDefault();
    f[(i + (e.shiftKey ? f.length - 1 : 1) + f.length) % f.length].focus();
  });
  return api;
}
