// The shelf and the page, as drawn: the books on two boards (each spine's cloth painted once on a
// canvas), the page with its running head, drop cap, quotations, pictures of the owner's own books,
// the contents list, turning (keys, buttons, a swipe), the paper's grain, and where each book was
// left (read.at, read.book: one bookmark for every place you read). Moved out of main.js as one
// piece; what opens and closes the book (and where you sit or lie to read) stays there (openBook).
import { SHELF, pagesOf } from '../home/library.js';
import { makeRng } from '../world/world.js';

/**
 * ctx: { $, store, audio, note(id), shelfCtx() } — the game's own helpers.
 * Returns the book's state (`book`) and what main.js calls.
 */
export function createShelfUI({ $, store, audio, note, shelfCtx }) {
  const book = { open: false, id: '', pages: [], i: 0, turning: 0 };
  const bookOf = (id) => SHELF.find((b) => b.id === id);
  const bookEl = $('book');
  let hintIdle = 'Chọn một cuốn để đọc · E để đứng dậy';
  const story = { note };

  /** the saved page of a book ('id:n' in read.at) */
  function savedPage(id) {
    const hit = store.get('read.at', []).find((s) => s.startsWith(`${id}:`));
    return hit ? Number(hit.split(':')[1]) || 0 : 0;
  }
  function savePage(id, n) {
    store.set('read.at', [`${id}:${n}`, ...store.get('read.at', []).filter((s) => !s.startsWith(`${id}:`))]);
    store.set('read.book', id);
  }
  /* The shelf is two boards; the books stand in four groups, each with a brass plate on the board. */
  const SHELF_GROUPS = { classic: 'Kinh điển', notes: 'Sổ ghi chép', vale: 'Sách của thung lũng', licensed: 'Sách riêng' };
  const SHELF_TIERS = [['classic', 'notes'], ['vale', 'licensed']];
  const SPINE_TILT = { notes: -4, sky: 3 };
  /** a spine's cloth and ornament, drawn once on a canvas: a weave, gilt rules, and a device by kind
   *  (a lozenge for the classics, stitches and a label for the notebook, a picture of its own for
   *  each book of the valley, a plain modern block for the owner's own books) */
  const spineArtCache = new Map();
  function spineArt(b) {
    if (spineArtCache.has(b.id)) return spineArtCache.get(b.id);
    let url = '';
    try {
      const W = 112, H = 400, cx = W / 2, cv = document.createElement('canvas');
      cv.width = W; cv.height = H;
      const g = cv.getContext('2d');
      let seed = 7;
      for (const ch of b.id) seed = (seed * 31 + ch.charCodeAt(0)) % 100003;
      const r = makeRng(seed);
      g.fillStyle = b.color; g.fillRect(0, 0, W, H);
      for (let i = 0; i < 3000; i++) {                       // the weave of the cloth
        g.fillStyle = r() < 0.5 ? 'rgba(255,255,255,0.055)' : 'rgba(0,0,0,0.08)';
        g.fillRect(r() * W, r() * H, 1 + r() * 3, 1);
      }
      const gold = 'rgba(238,208,142,0.92)';
      const rule = (y, w) => { g.fillStyle = gold; g.fillRect(8, y, W - 16, w); };
      g.lineJoin = g.lineCap = 'round';
      if (b.kind === 'classic') {
        rule(9, 3); rule(16, 1); rule(84, 1); rule(88, 3); rule(H - 22, 1); rule(H - 17, 3);
        g.strokeStyle = gold; g.lineWidth = 2;
        g.beginPath(); g.moveTo(cx, 26); g.lineTo(cx + 21, 51); g.lineTo(cx, 76); g.lineTo(cx - 21, 51); g.closePath(); g.stroke();
        g.beginPath(); g.moveTo(cx, 36); g.lineTo(cx + 12, 51); g.lineTo(cx, 66); g.lineTo(cx - 12, 51); g.closePath(); g.stroke();
        g.fillStyle = gold; g.beginPath(); g.arc(cx, 51, 4, 0, 7); g.fill();
      } else if (b.kind === 'notes') {
        g.strokeStyle = 'rgba(255,255,255,0.55)'; g.lineWidth = 2; g.setLineDash([7, 6]);
        g.beginPath(); g.moveTo(11, 6); g.lineTo(11, H - 6); g.stroke(); g.setLineDash([]);
        g.fillStyle = 'rgba(8,12,18,0.55)'; g.fillRect(W - 20, 0, 7, H);              // the elastic band
        g.fillStyle = 'rgba(242,234,214,0.94)'; g.fillRect(24, 22, 56, 54);           // a paper label, three pencilled lines
        g.strokeStyle = 'rgba(60,60,70,0.55)'; g.lineWidth = 1.5;
        for (const y of [38, 49, 60]) { g.beginPath(); g.moveTo(31, y); g.lineTo(31 + 26 + r() * 16, y + (r() - 0.5) * 2); g.stroke(); }
      } else if (b.kind === 'licensed') {
        g.fillStyle = 'rgba(255,255,255,0.15)';
        g.beginPath(); g.moveTo(0, 0); g.lineTo(W, 0); g.lineTo(W, 72 + r() * 16); g.lineTo(0, 92 + r() * 16); g.closePath(); g.fill();
        g.strokeStyle = b.ink; g.lineWidth = 3; g.beginPath(); g.arc(cx, 46, 18, 0, 7); g.stroke();
        const a = r() * 6.28;
        g.beginPath(); g.moveTo(cx - Math.cos(a) * 18, 46 - Math.sin(a) * 18); g.lineTo(cx + Math.cos(a) * 18, 46 + Math.sin(a) * 18); g.stroke();
        g.fillStyle = b.ink; g.fillRect(14, H - 14, W - 28, 3);
      } else {
        rule(8, 2); rule(88, 2); rule(H - 14, 2);
        g.strokeStyle = b.ink; g.fillStyle = b.ink; g.lineWidth = 2.5;
        if (b.id === 'legend') {                              // the ring of mountains, the fire in the middle
          g.beginPath(); g.moveTo(14, 74); g.lineTo(30, 44); g.lineTo(42, 60); g.lineTo(56, 30); g.lineTo(72, 58); g.lineTo(84, 46); g.lineTo(98, 74); g.stroke();
          g.fillStyle = 'rgba(255,196,110,0.95)';
          g.beginPath(); g.moveTo(cx, 60); g.quadraticCurveTo(cx + 8, 70, cx, 78); g.quadraticCurveTo(cx - 8, 70, cx, 60); g.fill();
        } else if (b.id === 'flowers') {                      // three flowers on their stalks
          for (const [x, y, q] of [[34, 40, 9], [62, 32, 11], [82, 50, 8]]) {
            g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + 3, 68, cx, 82); g.stroke();
            for (let i = 0; i < 5; i++) { const t = i * 1.2566 + 0.3; g.beginPath(); g.ellipse(x + Math.cos(t) * q * 0.62, y + Math.sin(t) * q * 0.62, q * 0.55, q * 0.34, t, 0, 7); g.fill(); }
            g.fillStyle = 'rgba(255,214,120,0.95)'; g.beginPath(); g.arc(x, y, q * 0.3, 0, 7); g.fill(); g.fillStyle = b.ink;
          }
        } else if (b.id === 'sky') {                          // a little dipper of its own, and loose stars
          const pts = [[22, 36], [40, 30], [56, 38], [68, 52], [90, 50], [92, 70], [70, 72]];
          g.lineWidth = 1.5; g.globalAlpha = 0.7;
          g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.lineTo(68, 52); g.stroke();
          g.globalAlpha = 1;
          for (const [x, y] of pts) { g.beginPath(); g.arc(x, y, 3.2, 0, 7); g.fill(); }
          for (let i = 0; i < 9; i++) { g.beginPath(); g.arc(12 + r() * 88, 22 + r() * 56, 1 + r(), 0, 7); g.fill(); }
        } else {                                              // the diary: ruled lines, a pencil laid across
          g.lineWidth = 1.5; g.globalAlpha = 0.75;
          for (const y of [32, 44, 56, 68]) { g.beginPath(); g.moveTo(22, y); g.lineTo(90 - r() * 22, y); g.stroke(); }
          g.globalAlpha = 1; g.lineWidth = 5; g.strokeStyle = 'rgba(214,160,60,0.95)';
          g.beginPath(); g.moveTo(26, 76); g.lineTo(84, 26); g.stroke();
          g.strokeStyle = 'rgba(40,30,20,0.9)'; g.beginPath(); g.moveTo(84, 26); g.lineTo(88, 22.5); g.stroke();
        }
      }
      url = `url(${cv.toDataURL()})`;
    } catch (e) { /* a plain cloth spine then */ }
    spineArtCache.set(b.id, url);
    return url;
  }
  function renderShelf() {
    const el = $('shelf');
    el.textContent = '';
    const ctx = shelfCtx(), last = store.get('read.book', ''), hint = $('shelfHint');
    const idle = hintIdle;
    hint.textContent = idle;
    for (const kinds of SHELF_TIERS) {
      const row = document.createElement('div');
      row.className = 'shelf-row';
      for (const kind of kinds) {
        const books = SHELF.filter((b) => b.kind === kind);
        if (!books.length) continue;
        const group = document.createElement('div');
        group.className = 'shelf-group';
        group.dataset.kind = kind;
        const stand = document.createElement('div');
        stand.className = 'shelf-books';
        for (const b of books) {
          const n = pagesOf(b, ctx).length, at = savedPage(b.id);
          const s = document.createElement('button');
          s.type = 'button';
          s.className = `spine spine-${b.kind}${b.id === last ? ' reading-now' : ''}`;
          s.style.setProperty('--c', b.color);
          s.style.setProperty('--ink', b.ink);
          s.style.setProperty('--h', b.h);
          s.style.setProperty('--tilt', `${SPINE_TILT[b.id] || 0}deg`);
          const art = spineArt(b);
          if (art) s.style.setProperty('--art', art);
          s.dataset.book = b.id;
          s.setAttribute('aria-label', `${b.title}, ${b.author}`);
          s.innerHTML = '<span class="spine-title"></span><span class="spine-author"></span><span class="spine-mark"></span>';
          s.querySelector('.spine-title').textContent = b.title;
          s.querySelector('.spine-author').textContent = b.author;
          s.querySelector('.spine-mark').textContent = at > 0 ? `tr. ${Math.min(at, n - 1) + 1}/${n}` : `${n} tr.`;
          s.addEventListener('click', () => openVolume(b.id));
          // the caption under the shelf names the book under the hand
          const say = () => {
            hint.textContent = '';
            const t = document.createElement('b');
            t.textContent = b.title;
            hint.append(t, document.createElement('br'), `${b.author}${b.translator ? ` · ${b.translator} dịch` : ''} · ${at > 0 ? `đang đọc trang ${Math.min(at, n - 1) + 1}/${n}` : `${n} trang`}`);
          };
          s.addEventListener('pointerenter', say);
          s.addEventListener('focus', say);
          s.addEventListener('pointerleave', () => { hint.textContent = idle; });
          stand.append(s);
        }
        const plate = document.createElement('span');
        plate.className = 'shelf-plate';
        plate.textContent = SHELF_GROUPS[kind];
        group.append(stand, plate);
        row.append(group);
      }
      if (!row.childElementCount) continue;
      const tier = document.createElement('div');
      tier.className = 'shelf-tier';
      tier.append(row);
      el.append(tier);
    }
  }
  function showShelf() {
    book.id = '';
    hideToc();
    $('readView').classList.add('hidden');
    $('shelfView').classList.remove('hidden');
    renderShelf();
    const last = store.get('read.book', '');
    const btn = (last && $('shelf').querySelector(`[data-book="${last}"]`)) || $('shelf').querySelector('.spine');
    if (btn) btn.focus({ preventScroll: true });
  }
  const isCont = (p) => /\(tiếp\)\s*$/.test(p.h);
  function openVolume(id) {
    const b = bookOf(id);
    if (!b) return;
    book.id = id;
    book.pages = pagesOf(b, shelfCtx());
    book.i = Math.min(savedPage(id), book.pages.length - 1);
    $('shelfView').classList.add('hidden');
    $('readView').classList.remove('hidden');
    const sheet = $('bookSheet');
    sheet.style.setProperty('--c', b.color);
    sheet.classList.remove('turn-out', 'turn-in-next', 'turn-in-prev');
    void sheet.offsetWidth;
    sheet.classList.add('turn-in-next');
    // the contents: every page that opens a heading of its own (long books only)
    const tocPanel = $('bookTocPanel'), tocBtn = $('bookTocBtn');
    tocPanel.textContent = '';
    let chapCount = 0;
    book.pages.forEach((p, i) => {
      if (isCont(p)) return;
      chapCount++;
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'toc-item';
      btn.dataset.page = String(i);
      btn.textContent = p.h.length > 62 ? `${p.h.slice(0, 60)}…` : p.h;
      btn.addEventListener('click', () => { jumpPage(i); hideToc(); });
      tocPanel.append(btn);
    });
    tocBtn.classList.toggle('hidden', chapCount < 4);
    renderPage();
    savePage(id, book.i);
    story.note(`l:${id}`);
  }
  function renderPage() {
    const b = bookOf(book.id), p = book.pages[book.i];
    $('bookRun').textContent = b.title;
    $('bookAuthor').textContent = b.translator ? `${b.author} · ${b.translator} dịch` : b.author;
    $('bookTitle').textContent = p.h;
    $('bookSheet').classList.toggle('cont', isCont(p));
    const q = $('bookQuote'), ref = $('bookRef');
    q.classList.toggle('hidden', !p.q);
    q.textContent = p.q || '';
    ref.classList.toggle('hidden', !p.ref);
    ref.textContent = p.ref || '';
    const text = $('bookText');
    text.textContent = '';
    text.classList.toggle('gloss', b.kind === 'classic' && !!p.q);     // under a classic's own words: our free rendering
    // the valley's books and the notebooks are written in short blocks: keep a gap between them;
    // a whole book runs on as a printed page does, paragraph after paragraph with a first-line indent
    const blocks = b.kind !== 'licensed';
    for (const para of p.t.split('\n\n')) {
      // a whole book (private/): [[img:NN]] a picture, [[q]] a quoted passage, [[sub:…]] a chapter's subtitle
      const pic = /^\[\[img:(\d+)\]\]$/.exec(para);
      if (pic && b.imgBase) {
        const im = document.createElement('img');
        im.className = 'book-img'; im.loading = 'lazy'; im.alt = '';
        im.src = `${b.imgBase}${pic[1]}.jpg`;
        text.append(im);
        continue;
      }
      if (pic) continue;
      const e = document.createElement('p');
      const sub = /^\[\[sub:(.*)\]\]$/.exec(para);
      if (sub) { e.className = 'book-sub'; e.textContent = sub[1]; }
      else if (para.startsWith('[[q]]')) { e.className = 'book-q'; e.textContent = para.slice(5); }
      else { e.textContent = para; if (blocks && text.childElementCount) e.className = 'gap'; }
      text.append(e);
    }
    $('bookSrc').textContent = book.i === 0 ? b.src : '';
    $('bookPage').textContent = `${book.i + 1} / ${book.pages.length}`;
    $('bookProg').style.setProperty('--p', (book.pages.length > 1 ? book.i / (book.pages.length - 1) : 1).toFixed(4));
    $('bookPrev').disabled = book.i === 0;
    $('bookNext').disabled = book.i === book.pages.length - 1;
    // highlight the current chapter in the TOC panel and show its name in the running head
    const tocPanel = $('bookTocPanel');
    let curChapTitle = '';
    for (const btn of tocPanel.querySelectorAll('.toc-item')) {
      const pi = Number(btn.dataset.page);
      const active = pi <= book.i;
      btn.classList.toggle('toc-active', false);
      if (active) curChapTitle = btn.textContent.replace(/^▸\s+/, '');
    }
    // mark only the last chapter at or before current page
    const items = tocPanel.querySelectorAll('.toc-item');
    let lastActive = null;
    for (const btn of items) { if (Number(btn.dataset.page) <= book.i) lastActive = btn; }
    if (lastActive) lastActive.classList.add('toc-active');
    // show chapter name in the middle of the running head (only for long books with many chapters)
    const chapEl = $('bookChap');
    const tocBtn = $('bookTocBtn');
    if (chapEl) chapEl.textContent = (!tocBtn.classList.contains('hidden') && curChapTitle && curChapTitle !== p.h) ? curChapTitle : '';
    $('bookSheet').scrollTop = 0;
  }
  /** go straight to a page (the contents list): the same settling-in as a turned page */
  function jumpPage(to) {
    if (!book.id || !(to >= 0 && to < book.pages.length) || to === book.i) return;
    hideToc();
    const dir = to > book.i ? 1 : -1, sheet = $('bookSheet');
    book.i = to;
    audio.page();
    renderPage();
    savePage(book.id, book.i);
    sheet.classList.remove('turn-out', 'turn-in-next', 'turn-in-prev');
    void sheet.offsetWidth;
    sheet.classList.add(dir > 0 ? 'turn-in-next' : 'turn-in-prev');
  }
  /** turn a page slowly: the sheet lifts away, the next settles in */
  function turnPage(dir) {
    const to = book.i + dir;
    if (!book.id || to < 0 || to >= book.pages.length || performance.now() < book.turning) return;
    book.turning = performance.now() + 640;
    const sheet = $('bookSheet');
    sheet.classList.remove('turn-in-next', 'turn-in-prev');
    sheet.dataset.dir = dir > 0 ? 'next' : 'prev';
    sheet.classList.add('turn-out');
    audio.page();
    setTimeout(() => {
      book.i = to;
      renderPage();
      savePage(book.id, book.i);
      sheet.classList.remove('turn-out');
      void sheet.offsetWidth;
      sheet.classList.add(dir > 0 ? 'turn-in-next' : 'turn-in-prev');
    }, 300);
  }
  /** paper grain drawn once on a canvas: fine speckle, a few long fibres, faint foxing */
  let paperDone = false;
  function paintPaper() {
    if (paperDone) return;
    paperDone = true;
    try {
      const n = 256, cv = document.createElement('canvas');
      cv.width = cv.height = n;
      const g = cv.getContext('2d'), img = g.createImageData(n, n), r = makeRng(1854);
      for (let i = 0; i < n * n; i++) {
        const v = (r() - 0.5) * 22;
        img.data[i * 4] = 120 + v; img.data[i * 4 + 1] = 96 + v; img.data[i * 4 + 2] = 60 + v;
        img.data[i * 4 + 3] = 10 + r() * 16;
      }
      g.putImageData(img, 0, 0);
      g.lineCap = 'round';
      for (let i = 0; i < 70; i++) {                       // fibres, wrapped so the tile repeats
        const x = r() * n, y = r() * n, a = r() * Math.PI, l = 6 + r() * 22;
        g.strokeStyle = `rgba(${r() < 0.5 ? '120,90,50' : '255,250,235'},${0.06 + r() * 0.08})`;
        g.lineWidth = 0.5 + r() * 0.7;
        for (const [dx, dy] of [[0, 0], [n, 0], [-n, 0], [0, n], [0, -n]]) {
          g.beginPath(); g.moveTo(x + dx, y + dy);
          g.quadraticCurveTo(x + dx + Math.cos(a + 0.4) * l * 0.5, y + dy + Math.sin(a + 0.4) * l * 0.5, x + dx + Math.cos(a) * l, y + dy + Math.sin(a) * l);
          g.stroke();
        }
      }
      for (let i = 0; i < 5; i++) {                        // foxing: soft brown spots of old paper
        const x = r() * n, y = r() * n, rad = 3 + r() * 9;
        const gr = g.createRadialGradient(x, y, 0, x, y, rad);
        gr.addColorStop(0, 'rgba(150,100,50,0.07)'); gr.addColorStop(1, 'rgba(150,100,50,0)');
        g.fillStyle = gr; g.fillRect(x - rad, y - rad, rad * 2, rad * 2);
      }
      $('bookSheet').style.setProperty('--paper', `url(${cv.toDataURL()})`);
    } catch (e) { /* plain ivory then */ }
  }

  function hideToc() {
    $('bookTocPanel').classList.add('hidden');
    const btn = $('bookTocBtn');
    if (btn) btn.setAttribute('aria-expanded', 'false');
  }
  $('bookPrev').addEventListener('click', () => turnPage(-1));
  $('bookNext').addEventListener('click', () => turnPage(1));
  $('bookShelf').addEventListener('click', showShelf);
  $('bookTocBtn').addEventListener('click', (e) => {
    const panel = $('bookTocPanel'), isOpen = !panel.classList.contains('hidden');
    if (isOpen) { hideToc(); return; }
    panel.classList.remove('hidden');
    $('bookTocBtn').setAttribute('aria-expanded', 'true');
    // scroll the active chapter into view
    const active = panel.querySelector('.toc-active');
    if (active) active.scrollIntoView({ block: 'nearest' });
    e.stopPropagation();
  });

  // close the TOC panel when clicking anywhere outside it
  bookEl.addEventListener('click', (e) => {
    if (!$('bookTocPanel').classList.contains('hidden') &&
        !$('bookTocPanel').contains(e.target) && e.target !== $('bookTocBtn')) hideToc();
  });
  // a swipe across the page turns it (phones)
  {
    let x0 = null;
    $('bookSheet').addEventListener('pointerdown', (e) => { x0 = e.clientX; });
    $('bookSheet').addEventListener('pointerup', (e) => { if (x0 !== null && Math.abs(e.clientX - x0) > 50) turnPage(e.clientX < x0 ? 1 : -1); x0 = null; });
  }

  return {
    book, bookOf, savedPage, savePage, renderShelf, showShelf, openVolume, renderPage, jumpPage, turnPage, paintPaper, hideToc,
    /** the words under the shelf when no book is pointed at (they depend on where you read) */
    setHint(t) { hintIdle = t; const h = $('shelfHint'); if (h && !book.id) h.textContent = t; },
  };
}
