// What you see and press while fishing (fishing.js does the work): a small status card with the
// tension of the line, the choice between relaxed and manual play, and the card of the fish you
// have just landed. The catch is written into the save here, once, when 'landed' fires (never
// when a fish is drawn), so a fish that slips off is not recorded and pressing again records nothing.
import { store } from '../core/store.js';
import { SPOTS, PARTS, partOf, SEASON_VI, BAITS, ICE, CREEL_MAX, keepWhy } from './fishdata.js';

const CREEL_FULL = `Giỏ đã có ${CREEL_MAX} con, đủ cho một bữa. Thả con này về nhé.`;
const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; };

export function createFishUI({ fishing, toast, note, openBook, getClock }) {
  /* ---------- DOM ---------- */
  const hud = el('div', 'fish-hud hidden');
  hud.setAttribute('role', 'status');
  hud.setAttribute('aria-live', 'polite');
  const head = el('div', 'fish-head');
  const where = el('b', 'fish-where');
  const modes = el('div', 'fish-modes');
  modes.setAttribute('role', 'group');
  modes.setAttribute('aria-label', 'Cách câu');
  const mRelax = el('button', 'chip', 'Thư giãn'); mRelax.type = 'button'; mRelax.title = 'Tự giật khi bạn lỡ nhịp, tự nhả dây khi cá vùng chạy, dây không bao giờ đứt';
  const mManual = el('button', 'chip', 'Thủ công'); mManual.type = 'button'; mManual.title = 'Bạn tự giật, tự giữ nhịp thu dây và để ý độ căng';
  modes.append(mRelax, mManual);
  head.append(where, modes);
  // what goes on the line (keys 1-3 too); through the ice there is only the jig
  const baits = el('div', 'fish-baits');
  baits.setAttribute('role', 'group');
  baits.setAttribute('aria-label', 'Mồi câu');
  const baitBtns = BAITS.map((b, i) => {
    const c = el('button', 'chip', b.name); c.type = 'button'; c.title = `${b.note} (phím ${i + 1})`; c.dataset.bait = b.id;
    c.addEventListener('click', () => setBait(b.id));
    baits.append(c);
    return c;
  });
  const line = el('p', 'fish-line');
  const meter = el('div', 'fish-meter');
  meter.setAttribute('aria-hidden', 'true');
  const fill = el('i'); const mark = el('em');
  meter.append(fill, mark);
  const keys = el('p', 'fish-keys');
  hud.append(head, baits, line, meter, keys);

  const card = el('div', 'catch-card hidden');
  card.setAttribute('role', 'dialog');
  card.setAttribute('aria-label', 'Cá vừa câu được');
  const cTag = el('p', 'eyebrow');
  const cName = el('h3');
  const cSci = el('p', 'catch-sci');
  const cSize = el('p', 'catch-size');
  const cNote = el('p', 'catch-note');
  const cKeep = el('p', 'catch-keep');
  const cRow = el('div', 'catch-row');
  const bBook = el('button', 'chip', 'Xem trong Bách thư'); bBook.type = 'button';
  const bFree = el('button', 'btn primary', 'Thả về nước · E'); bFree.type = 'button';
  const bKeep = el('button', 'chip', 'Giữ lại để nướng · 2'); bKeep.type = 'button';
  cRow.append(bBook, bKeep, bFree);
  card.append(cTag, cName, cSci, cSize, cNote, cKeep, cRow);
  document.body.append(hud, card);

  /* ---------- the save ---------- */
  const seen = new Set(store.get('fish.seen', []));
  const setMode = (m) => {
    store.set('fish.mode', m);
    fishing.setMode(m);
    mRelax.setAttribute('aria-pressed', String(m === 'relaxed'));
    mManual.setAttribute('aria-pressed', String(m === 'manual'));
    meter.classList.toggle('hidden', m !== 'manual');
  };
  mRelax.addEventListener('click', () => setMode('relaxed'));
  mManual.addEventListener('click', () => setMode('manual'));
  bFree.addEventListener('click', () => fishing.release());
  function setBait(id) {
    if (!fishing.setBait(id)) return false;
    store.set('fish.bait', id);
    showBait();
    const b = BAITS.find((x) => x.id === id);
    toast(`${b.name}. ${b.note}`);
    return true;
  }
  function showBait() {
    const S = fishing.state;
    baits.classList.toggle('hidden', S.ice);
    for (const c of baitBtns) { c.setAttribute('aria-pressed', String(c.dataset.bait === S.bait)); c.disabled = S.state !== 'aim'; }
  }
  /** the fish in your hands goes into the creel, if it may ('id:cm', kept until it is eaten) */
  function keep() {
    const S = fishing.state;
    if (S.state !== 'landed') return;
    const { fish, cm } = S.catch, creel = store.get('fish.creel', []);
    const why = keepWhy(fish.id, cm) || (creel.length >= CREEL_MAX ? CREEL_FULL : '');
    if (why) { toast(why); return; }
    if (fishing.keep()) store.set('fish.creel', [...creel, `${fish.id}:${cm}`]);
  }
  bKeep.addEventListener('click', keep);
  let lastId = '';
  bBook.addEventListener('click', () => openBook(lastId));

  function record({ fish, cm, spot }) {
    const { season, hour } = getClock();
    const first = !seen.has(fish.id);
    seen.add(fish.id);
    store.set('fish.seen', [...seen]);
    store.set('fish.count', store.get('fish.count', 0) + 1);
    if (first) {
      const f = store.get('fish.first', []);
      if (!f.some((x) => x.startsWith(fish.id + '|'))) store.set('fish.first', [...f, `${fish.id}|${spot.id}|${season}|${partOf(hour)}|${cm}`]);
      note(`a:${fish.id}`);
    }
    const best = store.get('fish.best', []);
    const old = best.find((x) => x.startsWith(fish.id + ':'));
    const oldCm = old ? Number(old.split(':')[1]) : 0;
    if (cm > oldCm) store.set('fish.best', [...best.filter((x) => x !== old), `${fish.id}:${cm}`]);
    return { first, record: !first && cm > oldCm, oldCm };
  }

  /* ---------- what happens ---------- */
  fishing.on((ev, d) => {
    const S = fishing.state, tech = S.ice ? 'ice' : S.bait, relaxed = S.mode === 'relaxed';
    if (ev === 'nibble') toast(tech === 'fly' ? 'Một con cá ngoi lên xem con ruồi rồi lặn xuống. Chờ nó đớp thật' : 'Phao rung khẽ: có cá đang rỉa mồi. Chờ phao chìm hẳn');
    if (ev === 'bite') {
      if (tech === 'spin') toast('Cá đớp thìa! Giữ nguyên tay thu');
      else if (tech === 'fly') toast('Mặt nước vỡ ra: cá đớp ruồi! Giật ngay (E)');
      else toast(relaxed ? 'Phao chìm! Bấm E (hoặc nút) để giật cần' : 'Phao chìm! Giật ngay (E)');
    }
    if (ev === 'late') toast(tech === 'spin' ? 'Dây chùng đúng lúc cá đớp, nó nhả ra rồi. Thu tiếp, con khác có thể đuổi theo' : tech === 'fly' ? 'Cá nhổ con ruồi ra rồi. Ruồi vẫn trôi, chờ con khác' : 'Cá nhả mồi rồi. Không sao, phao vẫn ở đó, chờ con khác');
    if (ev === 'empty') toast(d.why === 'drift' ? 'Ruồi trôi hết đường rồi. Thu về, quăng lại lên phía trên dòng' : 'Thìa về tới bờ, chưa con nào đuổi theo. Quăng sang chỗ khác xem');
    if (ev === 'drilled') toast('Khoan thủng rồi, nước dâng lên miệng lỗ. Bấm E để thả mồi xuống');
    if (ev === 'kept') toast(`Cho ${d.fish.vi.toLowerCase()} vào giỏ. Mang về đống lửa ở trại để nướng`);
    if (ev === 'early') { /* the reason is shown by the caller */ }
    if (ev === 'hooked') toast(tech === 'spin' ? 'Dính rồi! Giữ E hoặc giữ nút, thu đều tay' : d.auto ? 'Cá đã mắc câu (tự giật). Giữ E hoặc giữ nút để thu dây' : 'Dính rồi! Giữ E hoặc giữ nút để thu dây');
    if (ev === 'lost') toast(d.why === 'snap' ? 'Căng quá, lưỡi câu tuột khỏi miệng cá. Cá bơi đi, không mất gì cả' : 'Dây chùng lâu quá, cá giũ được lưỡi câu. Quăng lại nhé');
    if (ev === 'landed') {
      const r = record(d);
      lastId = d.fish.id;
      cTag.textContent = r.first ? 'Loài mới · đã ghi vào Bách thư' : r.record ? `Con lớn nhất từng câu (trước: ${r.oldCm} cm)` : 'Đã có trong Bách thư';
      cName.textContent = d.fish.vi;
      cSci.textContent = d.fish.sci;
      cSize.textContent = `Dài khoảng ${String(d.cm).replace('.', ',')} cm · ${d.spot.name}`;
      cNote.textContent = d.fish.id_[0];
      const creel = store.get('fish.creel', []);
      const why = keepWhy(d.fish.id, d.cm) || (creel.length >= CREEL_MAX ? CREEL_FULL : '');
      cKeep.textContent = why || `Đủ cỡ để giữ lại. Trong giỏ: ${creel.length}/${CREEL_MAX} con.`;
      bKeep.classList.toggle('hidden', !!why);
      card.classList.remove('hidden');
      setTimeout(() => { try { bFree.focus({ preventScroll: true }); } catch (e) { /* ignore */ } }, 50);
    }
    if (ev === 'state') {
      if (d !== 'landed') card.classList.add('hidden');
      hud.classList.toggle('hidden', d === 'off' || d === 'landed');
      showBait();
    }
  });

  let lastLine = '', lastKeys = '';
  return {
    seen, setBait, keep,
    /** fishing starts at a spot */
    begin(spot, ice = false) {
      const { season, hour } = getClock();
      where.textContent = `${spot.name} · ${PARTS[partOf(hour)].toLowerCase()} ${SEASON_VI[season].toLowerCase()}${ice ? ` · ${ICE.name.toLowerCase()}` : ''}`;
      fishing.begin(spot, { mode: store.get('fish.mode', 'relaxed'), bait: store.get('fish.bait', 'worm'), ice, season, hour, seen });
      setMode(store.get('fish.mode', 'relaxed'));
    },
    /** the action button's label for this moment ('' = none) and what it does */
    action() {
      const S = fishing.state, st = S.state;
      const go = !S.ice ? 'Quăng câu · E' : fishing.holeAt(S.spot && S.spot.id) ? 'Thả mồi xuống lỗ · E' : 'Khoan ở đây · E';
      if (st === 'aim') return ['fcast', S.aimOk ? go : S.aimWhy || 'Nhìn xuống mặt nước'];
      if (st === 'drill') return ['freel', `Giữ E để khoan · ${Math.round(S.drill * 100)}%`];
      if (st === 'wait' && S.bait === 'spin' && !S.ice) return ['freel', 'Giữ E để kéo thìa'];
      if (st === 'wait') return ['fstrike', 'Giật cần · E'];
      if (st === 'hooked') return ['freel', 'Giữ E để thu dây'];
      if (st === 'landed') return ['frelease', 'Thả cá về nước · E'];
      return ['', ''];
    },
    update() {
      const S = fishing.state;
      if (S.state === 'off') return;
      let text = '';
      if (S.state === 'aim') text = S.ice && S.aimOk ? (fishing.holeAt(S.spot.id) ? 'Lỗ băng đã sẵn sàng. Thả mồi nhử xuống' : 'Chọn chỗ khoan trên mặt băng. Kéo để nhìn chỗ khác') : S.aimOk ? 'Vòng sáng trên mặt nước là chỗ phao sẽ rơi. Kéo để nhìn chỗ khác' : S.aimWhy;
      else if (S.state === 'drill') text = S.reel ? 'Mũi khoan ăn dần xuống, vụn băng đùn lên quanh lỗ' : 'Giữ E (hoặc giữ nút) để quay khoan. Thả tay thì khoan dừng, không mất gì';
      else if (S.state === 'cast') text = S.ice ? 'Mồi chìm xuống dưới lớp băng…' : 'Dây vút ra…';
      else if (S.state === 'wait' && S.bait === 'spin' && !S.ice) text = S.bit ? 'Cá đớp thìa! Đừng nới tay' : S.reel ? 'Thìa xoay lấp lánh trên đường về' : 'Thìa nằm yên thì cá không đuổi. Giữ E để kéo về';
      else if (S.state === 'wait' && S.bait === 'fly' && !S.ice) text = S.bit ? 'Cá đớp ruồi!' : 'Ruồi trôi theo dòng. Mặt nước vỡ ra là giật';
      else if (S.state === 'wait') text = S.bit ? 'Phao chìm rồi!' : 'Chờ phao. Rung khẽ là cá rỉa, chìm hẳn mới giật';
      else if (S.state === 'hooked') text = S.ice ? `Còn ${S.dist.toFixed(1).replace('.', ',')} m dây dưới băng. ${S.run > 0 ? 'Cá lao xuống, để nó kéo' : 'Cá nghỉ: thu đều tay'}` : S.run > 0 ? (S.mode === 'relaxed' ? 'Cá đang vùng chạy, để nó mệt' : 'Cá vùng chạy: nhả tay cho dây ra') : 'Cá đang nghỉ: thu dây đều tay';
      else if (S.state === 'landed') text = 'Ngắm cá một chút rồi thả nó về nước';
      else if (S.state === 'keep') text = 'Cho cá vào giỏ…';
      else if (S.state === 'release' || S.state === 'retrieve') text = 'Thu dây về…';
      if (text !== lastLine) { lastLine = text; line.textContent = text; }
      const k = S.state === 'hooked' ? 'Giữ E / giữ nút: thu dây · Esc: thu cần' : S.state === 'aim' ? (S.ice ? 'W A S D: đi chỗ khác · Esc: cất cần' : 'E: quăng · 1 2 3: đổi mồi · W A S D: đi chỗ khác · Esc: cất cần') : 'Esc: thu cần';
      if (k !== lastKeys) { lastKeys = k; keys.textContent = k; }
      const show = S.state === 'hooked' && S.mode === 'manual';
      meter.style.visibility = show ? 'visible' : 'hidden';
      if (show) {
        fill.style.transform = `scaleX(${Math.min(1.15, S.tension) / 1.15})`;
        meter.classList.toggle('hot', S.tension > 0.95);
      }
    },
    hideCard() { card.classList.add('hidden'); },
  };
}
export { SPOTS };
