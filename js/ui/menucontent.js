// What the menu's groups say, built from the real state of the game each time a group is shown.
// No invented progress: "Tiếp tục" only lists things the save holds; a suggestion says why it is
// suggested (the hour, the season) and can be put aside. "Dẫn đường" only sets the compass on a
// place (you walk there); "Tới chỗ ngồi" is the old seat jump and says so.
import { card, heading, grid, list, more, el } from './menu.js';
import { FISH, SPOTS as FISH_SPOTS, PARTS, partOf, takes, fishById, CREEL_MAX } from '../fishing/fishdata.js';
import { MYTH_LINES } from '../sky/myths.js';
import { TARGETS } from '../sky/astro.js';
import { vista } from './vista.js';

const SEASON = ['mùa xuân', 'mùa hạ', 'mùa thu', 'mùa đông'];

/** ctx: getters and the handlers main.js already has (see main.js "the menu") */
export function menuContent(ctx) {
  const dist = (x, z) => Math.round(Math.hypot(x - ctx.pos().x, z - ctx.pos().z));
  const guide = (name, x, z) => () => { ctx.setGuide(name, x, z); ctx.close(); ctx.toast(`La bàn chỉ tới ${name}, cách ${dist(x, z)} m`); };
  const frozen = () => ctx.winter() > 0.5;
  const night = () => ctx.dark();
  const st = ctx.store;
  let skipSuggest = false;

  /* ---------- what can be said about each activity right now ---------- */
  const fishState = () => `${frozen() ? 'Mùa đông: câu qua lỗ băng ở Vực suối và Ao lặng. ' : ''}Đã câu được ${st.get('fish.seen', []).filter((id) => FISH.some((f) => f.id === id)).length}/${FISH.length} loài.`;
  const scopeState = () => night() ? 'Trời đã tối: ngắm được.' : 'Trời còn sáng: chỉ thấy Mặt Trăng và hành tinh sáng khi chạng vạng; quay lại sau hoàng hôn.';
  const sailState = () => { const g = st.get('voyage.great', []).length; return st.get('voyage.done', false) ? 'Đã tới ngọn hải đăng đầu tiên.' : g ? `Đã thắp ${g}/6 ngọn đèn lớn.` : 'Bến gỗ trên đỉnh núi, thuyền còn buộc dây.'; };
  const nextChapter = () => {
    const done = st.get('sky.read', []);
    for (const l of MYTH_LINES) { const i = l.chapters.findIndex((c, k) => !done.includes(`${l.id}:${k}`)); if (i >= 0) return { line: l, i }; }
    return null;
  };

  const lanternCard = () => {
    const no = ctx.lanternNo();
    return card({ ic: 'lantern', title: 'Thả đèn trời', desc: 'Viết một điều ước, thắp ngọn đèn giấy rồi thả lên. Khắp thung lũng sẽ có đèn bay theo.', state: no || 'Trời tối rồi: thả được.', actions: [no ? { label: 'Tua tới đêm', run: () => { ctx.close(); ctx.toNight(); } } : { label: 'Thả đèn', primary: true, run: () => { ctx.close(); ctx.lantern(); } }] });
  };

  const canVideo = typeof MediaRecorder !== 'undefined' && !!HTMLCanvasElement.prototype.captureStream;
  const filmCards = () => ctx.films.map((f) => card({ ic: 'film', title: f.name, desc: f.desc, state: `${f.shots.length} cảnh, chừng ${Math.round(f.shots.reduce((s, x) => s + x.dur, 5) / 5) * 5} giây. Giờ và mùa của bạn giữ nguyên.`,
    actions: [{ label: 'Xem phim', primary: true, run: () => { ctx.close(); ctx.film(f.id); } }, ...(canVideo ? [{ label: 'Quay thành video', run: () => { ctx.close(); ctx.film(f.id, true); } }] : [])] }));

  const build = {
    overview(sec) {
      // the valley as it is now, and a suggestion for this moment, with its reason
      const head = el('div', 'vista-head');
      head.append(vista({ hour: ctx.hour(), season: ctx.season() }), el('p', 'vista-when', `${ctx.timeText()} · ${SEASON[ctx.season()]}`), el('h3', '', 'Hôm nay bạn muốn làm gì?'));
      sec.append(head);
      if (!skipSuggest) {
        let s = null;
        if (night() && !ctx.lanternNo() && !st.get('me.firsts', []).includes('lantern')) s = { t: 'Trời tối rồi: viết một điều ước và thả ngọn đèn trời đầu tiên.', a: { label: 'Thả đèn', run: () => { ctx.close(); ctx.lantern(); } } };
        else if (night() && !frozen()) s = { t: 'Đêm nay trời tối hẳn: lên đồi sau trại ngắm kính thiên văn.', a: { label: 'Dẫn đường', run: guide('Kính thiên văn', ctx.scope.x, ctx.scope.z + 1.6) } };
        else if (night()) s = { t: 'Đêm đông dài: ngồi bên lửa, hoặc thả thuyền ra biển mây.', a: { label: 'Ra khơi', run: () => { ctx.close(); ctx.voyage(); } } };
        else if (!frozen() && (ctx.hour() < 9 || ctx.hour() > 16)) s = { t: `${ctx.hour() < 9 ? 'Sáng sớm' : 'Chiều muộn'}: lúc cá hồi và cá hồi cờ hay cắn câu ở ghềnh suối.`, a: { label: 'Dẫn đường', run: guide(FISH_SPOTS[0].name, ctx.fishSpots[0].x, ctx.fishSpots[0].z) } };
        else if (frozen()) s = { t: 'Tuyết đã phủ: ghé chào Bấc, người tuyết sau đống lửa.', a: { label: 'Dẫn đường', run: guide('Bấc', 2.2, -4.6) } };
        else s = { t: 'Trời sáng đẹp: dạo một vòng qua các vườn hoa.', a: { label: 'Dạo vườn', run: () => { ctx.close(); ctx.stroll(true); } } };
        const box = el('div', 'm-suggest');
        box.append(el('p', '', s.t));
        const go = el('button', 'm-btn primary', s.a.label); go.type = 'button'; go.addEventListener('click', s.a.run);
        const no = el('button', 'm-btn', 'Bỏ qua'); no.type = 'button'; no.addEventListener('click', () => { skipSuggest = true; box.remove(); });
        const row = el('div', 'm-actions'); row.append(go, no); box.append(row);
        head.append(box);
      }
      sec.append(grid(
        card({ ic: 'walk', title: 'Dạo thung lũng', desc: 'Máy quay tự đi một vòng qua các vườn hoa; chạm phím bất kỳ để tự đi tiếp.', key: 'V', actions: [{ label: ctx.strolling() ? 'Dừng dạo' : 'Bắt đầu', primary: true, run: () => { ctx.close(); ctx.stroll(!ctx.strolling()); } }] }),
        lanternCard(),
        card({ ic: 'film', title: 'Phim ngắn', desc: 'Ba thước phim quay ngay trong thung lũng: một ngày, bốn mùa, một đêm cực quang.', actions: [{ label: 'Xem một ngày', primary: true, run: () => { ctx.close(); ctx.film('day'); } }, { label: 'Tất cả phim', run: () => ctx.menu.show('camp') }] }),
        card({ ic: 'fish', title: 'Câu cá', desc: 'Ba chỗ trên suối và ao, mười tám loài cá của vùng Lapland.', state: fishState(), actions: [{ label: 'Dẫn đường', primary: true, run: () => ctx.menu.show('fish') }] }),
        card({ ic: 'scope', title: 'Kính thiên văn', desc: 'Trên đồi sau trại. Mặt Trăng, hành tinh, sao đôi, cụm sao.', state: scopeState(), actions: [{ label: 'Dẫn đường', primary: true, run: guide('Kính thiên văn', ctx.scope.x, ctx.scope.z + 1.6) }] }),
        card({ ic: 'boat', title: 'Thuyền Mây', desc: 'Trò chơi riêng: lái thuyền trên biển mây, thắp những ngọn đèn đã tắt, đi tìm sổ của ông Kim. Thung lũng đứng yên chờ.', state: sailState(), key: 'M', actions: [{ label: 'Ra khơi', primary: true, run: () => { ctx.close(); ctx.voyage(); } }] }),
        card({ ic: 'orbit', title: 'Đài mô phỏng', desc: 'Mô hình Mặt Trời, tám hành tinh, Trái Đất và Mặt Trăng. Là mô phỏng, không phải cảnh nhìn thật.', actions: [{ label: 'Mở', primary: true, run: () => { ctx.close(); ctx.orrery(); } }] }),
        card({ ic: 'compass', title: 'Bản đồ', desc: 'Cả thung lũng vẽ theo đúng toạ độ: nơi đã tới, chỗ câu, kính, nhà và lều. Chọn một điểm để la bàn dẫn đường.', key: 'L', actions: [{ label: 'Mở bản đồ', primary: true, run: () => { ctx.close(); ctx.map(); } }] }),
        card({ ic: 'book', title: 'Đọc sách', desc: 'Giá sách ở ghế dưới gốc anh đào, hoặc bên lò sưởi trong nhà gỗ.', actions: [{ label: 'Dẫn đường', primary: true, run: guide('Ghế dưới anh đào', ctx.bench.x, ctx.bench.z) }] }),
      ));
      // what you were doing, from the save only
      const cont = [];
      const book = ctx.lastBook();
      if (book) cont.push({ name: `Đang đọc: ${book.title}`, desc: `Trang ${book.page} · mở lại ở ghế dưới gốc anh đào`, actions: [{ label: 'Dẫn đường', run: guide('Ghế dưới anh đào', ctx.bench.x, ctx.bench.z) }] });
      const nx = nextChapter(), anyMyth = st.get('sky.read', []).length;
      if (nx && anyMyth) cont.push({ name: `Thần thoại: ${nx.line.vi}`, desc: `Chương ${nx.i + 1}, ${nx.line.chapters[nx.i].title}`, actions: [{ label: 'Đọc tiếp', run: () => { ctx.close(); ctx.myth(nx.line.id, nx.i); } }] });
      const seen = st.get('fish.seen', []).length;
      if (seen) cont.push({ name: 'Bách thư cá', desc: `${seen}/${FISH.length} loài đã câu được`, actions: [{ label: 'Mở', run: () => { ctx.close(); ctx.journal('fish'); } }] });
      const obs = st.get('sky.obs', []).length;
      if (obs) cont.push({ name: 'Sổ quan sát', desc: `${obs}/${TARGETS.length} mục tiêu đã ngắm`, actions: [{ label: 'Mở', run: () => { ctx.close(); ctx.journal('sky'); } }] });
      if (cont.length) sec.append(heading('Tiếp tục'), list(cont));
    },

    camp(sec) {
      sec.append(heading('Quanh trại', '"Dẫn đường" đặt la bàn lên chỗ đó, bạn tự đi tới. "Tới chỗ ngồi" đưa thẳng máy quay tới một chỗ ngồi đẹp.'));
      sec.append(grid(
        card({ ic: 'walk', title: 'Dạo vườn', desc: 'Máy quay thong thả đi qua luống hoa và vườn bách hoa.', key: 'V', actions: [{ label: ctx.strolling() ? 'Dừng' : 'Bắt đầu', primary: true, pressed: ctx.strolling(), run: () => { ctx.close(); ctx.stroll(!ctx.strolling()); } }] }),
        card({ ic: 'compass', title: 'Lối lên đồi đông', desc: 'Một lối dạo ngắn (chừng 170 m): đầu lối, cầu gỗ qua sông, sườn đồi, rồi đỉnh đồi nhìn về cả thung lũng. La bàn dẫn từng chặng, bạn tự đi.', state: st.get('me.firsts', []).includes('trail') ? 'Đã lên tới đỉnh.' : '', actions: [{ label: ctx.trailOn() ? 'Thôi đi' : 'Bắt đầu', primary: true, pressed: ctx.trailOn(), run: () => { ctx.close(); ctx.trail(!ctx.trailOn()); } }] }),
        lanternCard(),
        card({ ic: 'camera', title: 'Tự lia máy', desc: 'Máy quay lướt chậm qua sáu góc đẹp.', key: 'T', actions: [{ label: ctx.touring() ? 'Dừng' : 'Bắt đầu', primary: true, pressed: ctx.touring(), run: () => { ctx.close(); ctx.tour(!ctx.touring()); } }] }),
        card({ ic: 'home', title: 'Nhà gỗ', desc: 'Lên hiên bấm "Vào nhà · E". Trong nhà: nằm đọc sách, ngồi bàn viết ghi chú, ghế bập bênh, pha trà bên bếp lò, nghỉ tới sáng.', actions: [{ label: 'Dẫn đường', primary: true, run: guide('Hiên nhà gỗ', ctx.porch.x, ctx.porch.z) }] }),
        card({ ic: 'tent', title: 'Lều', desc: 'Tới trước cửa lều bấm "Vào lều · E": ngồi, chui vào túi ngủ, đọc dưới đèn, khép mở cửa lều, nghỉ tới mốc giờ.', actions: [{ label: 'Dẫn đường', primary: true, run: guide('Cửa lều', ctx.tentDoor.x, ctx.tentDoor.z) }] }),
        card({ ic: 'lamp', title: 'Pha trà bên lửa', desc: 'Ghế đẩu phía nam đống lửa: đun nước, rót, nhấp từng ngụm.', actions: [{ label: 'Dẫn đường', primary: true, run: guide('Ghế đẩu pha trà', ctx.tea.x, ctx.tea.z + 0.8) }, { label: ctx.lampOn() ? 'Tắt đèn lều' : 'Bật đèn lều', run: () => { ctx.lamp(); ctx.menu.refresh(); } }] }),
      ));
      sec.append(heading('Phim ngắn', 'Quay ngay trong thung lũng của bạn. "Quay thành video" vừa chiếu vừa ghi, hết phim thì tải về máy này; thoát giữa chừng thì không lưu.'), grid(...filmCards()));
      sec.append(heading('Các nơi trong thung lũng'), list(ctx.places().map((p) => ({ name: p.name, desc: `${p.note} · ${dist(p.x, p.z)} m${p.found ? ' · đã tới' : ''}`, actions: [{ label: 'Dẫn đường', run: guide(p.name, p.x, p.z) }] }))));
      sec.append(heading('Tới chỗ ngồi', 'Đưa máy quay tới chỗ ngồi ngay lập tức (như trước đây).'));
      const spots = el('div', 'm-chips');
      ctx.spots().forEach((s, i) => { const b = el('button', 'm-chip', s.name); b.type = 'button'; b.addEventListener('click', () => { ctx.close(); ctx.goSpot(i); }); spots.append(b); });
      sec.append(spots);
    },

    fish(sec) {
      sec.append(heading('Câu cá', fishState()));
      const part = partOf(ctx.hour());
      sec.append(list(ctx.fishSpots.map((s, i) => {
        const w = (f) => (f.bite.spots[s.id] || 0) * f.bite.part[part] * (frozen() ? takes(f.id, 'ice') : 1);
        const here = FISH.filter((f) => w(f) > 0).sort((a, b) => w(b) - w(a)).slice(0, 3).map((f) => f.vi.toLowerCase());
        return { name: s.name, desc: `${FISH_SPOTS[i].note} ${PARTS[part]} hay gặp: ${here.join(', ')}. ${dist(s.x, s.z)} m.`, actions: [{ label: 'Dẫn đường', primary: true, disabled: frozen() && !s.ice ? 'Băng ở ghềnh mỏng, không khoan được' : '', run: guide(s.name, s.x, s.z) }] };
      })));
      sec.append(grid(card({ ic: 'book', title: 'Bách thư cá', desc: 'Hai mươi sáu hồ sơ: mười tám loài sống ở đây và tám loài để tham khảo.', actions: [{ label: 'Mở Bách thư', primary: true, run: () => { ctx.close(); ctx.journal('fish'); } }] })));
      const creel = st.get('fish.creel', []).map((c) => c.split(':')).filter(([id]) => fishById(id));
      sec.append(grid(card({ ic: 'fire', title: 'Giỏ cá', desc: creel.length ? `${creel.map(([id, cm]) => `${fishById(id).vi.toLowerCase()} ${cm.replace('.', ',')} cm`).join(', ')}. Mang tới đống lửa đang cháy để nướng.` : 'Đang trống. Con nào đủ cỡ thì có nút "Giữ lại để nướng" lúc vừa lên bờ.', state: `${creel.length}/${CREEL_MAX} con`, actions: [{ label: 'Tới đống lửa', disabled: creel.length ? '' : 'Giỏ chưa có cá', run: guide('Đống lửa', ctx.grill.x, ctx.grill.z) }] })));
      sec.append(heading('Kiểu chơi'), ctx.optFishRow());
      sec.append(more('Cách câu, từng bước',
        el('p', '', '1. Tới bờ nước, bấm "Câu cá" (phím E). 2. Kéo để đặt vòng sáng lên mặt nước, bấm "Quăng câu". 3. Phao rung khẽ là cá rỉa; chìm hẳn mới "Giật cần". 4. Giữ E (hoặc giữ nút) để thu dây; không cần bấm liên tục. 5. Ngắm cá rồi thả về nước, hoặc giữ lại nếu đủ cỡ. Esc hoặc bước đi để cất cần bất cứ lúc nào.'),
        el('p', '', 'Ba kiểu mồi (phím 1 2 3 lúc ngắm chỗ thả). Giun dưới phao: chờ phao chìm. Thìa xoay: giữ E kéo về, cá chỉ đuổi khi thìa đang chạy. Ruồi khô: thả cho trôi theo dòng, mặt nước vỡ ra là giật. Mỗi loài thích một kiểu, xem trong Bách thư.'),
        el('p', '', 'Mùa đông: ở Vực suối và Ao lặng, giữ E khoan một lỗ băng rồi thả mồi nhử thẳng xuống. Cá giữ lại thì nướng ở đống lửa trại: xiên que, trở mặt, gỡ ra ăn.'),
        el('p', '', 'Thư giãn: tự giật khi bạn lỡ nhịp, dây không đứt. Thủ công: có thanh độ căng, căng hay chùng quá lâu thì cá thoát. Cá thoát không làm mất gì.')));
    },

    sky(sec) {
      sec.append(heading('Bầu trời', 'Bốn nơi tách biệt: trò chơi Thuyền Mây, Đài thiên văn (mô phỏng và bài học), kính thật trên đồi, và Sổ quan sát. Không nơi nào làm đổi bầu trời thung lũng.'));
      sec.append(grid(
        card({ ic: 'boat', title: 'Thuyền Mây', desc: 'Trò chơi riêng: bảy vùng biển mây, đèn, vòng sáng, xưởng thuyền, hình thêu trên buồm.', state: sailState(), key: 'M', actions: [{ label: 'Ra khơi', primary: true, run: () => { ctx.close(); ctx.voyage(); } }, { label: 'Xưởng thuyền', run: () => { ctx.close(); ctx.voyage('yard'); } }] }),
        card({ ic: 'orbit', title: 'Đài thiên văn', desc: 'Chọn nơi và ngày giờ; xem mục tiêu nào đang lên, lúc nào tốt nhất; kính mô phỏng, Hệ Mặt Trời, chòm sao trong không gian, bài khám phá.', actions: [{ label: 'Mở', primary: true, run: () => { ctx.close(); ctx.observatory(); } }, { label: 'Bài khám phá', run: () => { ctx.close(); ctx.observatory('lessons'); } }] }),
        card({ ic: 'scope', title: 'Kính trên đồi', desc: 'Chiếc kính 90 mm sau trại, nhìn bầu trời của đêm mùa thung lũng.', state: scopeState(), actions: [{ label: 'Dẫn đường', primary: true, run: guide('Kính thiên văn', ctx.scope.x, ctx.scope.z + 1.6) }] }),
        card({ ic: 'book', title: 'Sổ quan sát', desc: 'Những gì đã nhìn qua kính, ngày giờ, nơi, thiết bị, ghi chú của bạn.', actions: [{ label: 'Mở', primary: true, run: () => { ctx.close(); ctx.observatory('log'); } }, { label: ctx.consOn() ? 'Ẩn hình chòm sao' : 'Hiện hình chòm sao', run: () => { ctx.cons(); ctx.menu.refresh(); } }] }),
      ));
      const read = st.get('sky.read', []);
      sec.append(heading('Thần thoại trên trời', 'Ba tuyến truyện Hy Lạp có ghi nguồn, đọc trong Sổ tay.'));
      sec.append(list(MYTH_LINES.map((l) => { const n = l.chapters.filter((c, i) => read.includes(`${l.id}:${i}`)).length, i = l.chapters.findIndex((c, k) => !read.includes(`${l.id}:${k}`)); return { name: l.vi, desc: `${n}/${l.chapters.length} chương đã đọc`, actions: [{ label: i < 0 ? 'Đọc lại' : n ? 'Đọc tiếp' : 'Đọc', primary: true, run: () => { ctx.close(); ctx.myth(l.id, Math.max(0, i)); } }] }; })));
      sec.append(heading('Kiểu ngắm kính'), ctx.optSkyRows());
    },

    book(sec) {
      sec.append(heading('Sổ tay', 'Mọi ghi chép nằm ở một nơi; menu chỉ dẫn tới đúng thẻ.'));
      const tabs = [['trip', 'Hành trình', 'Một ngày ở trại, nhật ký, Choco, sổ hoa, các nơi đã tới'], ['fish', 'Bách thư cá', 'Hai mươi sáu loài, tìm và lọc, mô hình xoay được'], ['sky', 'Bầu trời', 'Sổ quan sát, thần thoại, chuyện bảy chòm sao'], ['mine', 'Thung lũng của bạn', 'Tên thung lũng, góc ngắm yêu thích, trang trí'], ['guide', 'Hướng dẫn', 'Cách chơi từng hoạt động và mọi phím tắt'], ['data', 'Dữ liệu', 'Sao lưu ra file, khôi phục, xoá tiến trình']];
      sec.append(list(tabs.map(([id, name, desc]) => ({ name, desc, actions: [{ label: 'Mở', primary: id === 'trip', run: () => { ctx.close(); ctx.journal(id); } }] }))));
      sec.append(list([{ name: 'Sổ viết', desc: 'Truyện, thư, ghi chép của riêng bạn; tự lưu, tải về .txt. Chỉ trên trình duyệt này.', actions: [{ label: 'Mở', run: () => { ctx.close(); ctx.write(); } }] }, { name: 'Album ảnh', desc: 'Ảnh chụp trong thung lũng (phím P), chú thích, yêu thích. Chỉ trên trình duyệt này.', actions: [{ label: 'Mở', run: () => { ctx.close(); ctx.album(); } }] }]));
    },
  };

  /* ---------- what the search can find (names, groups, words without accents) ---------- */
  function items() {
    const it = [];
    const add = (name, group, desc, keys, label, run, extra = {}) => it.push({ name, group, desc, keys, label, run, ...extra });
    add('Dạo vườn', 'Quanh trại', 'Máy quay tự đi qua các vườn hoa', 'dao vuon di bo stroll V', ctx.strolling() ? 'Dừng' : 'Bắt đầu', () => ctx.stroll(!ctx.strolling()));
    add('Lối lên đồi đông', 'Quanh trại', 'Lối dạo ngắn qua cầu gỗ, tới đỉnh đồi nhìn cả thung lũng', 'loi mon di dao doi dong trail duong di bo ngam canh cau go song', ctx.trailOn() ? 'Thôi đi' : 'Bắt đầu', () => ctx.trail(!ctx.trailOn()));
    add('Thả đèn trời', 'Quanh trại', 'Viết một điều ước rồi thả ngọn đèn giấy lên trời đêm', 'den troi den long uoc dieu uoc tha den lantern wish', ctx.lanternNo() ? 'Tua tới đêm' : 'Thả đèn', () => { ctx.close(); if (ctx.lanternNo()) ctx.toNight(); else ctx.lantern(); });
    for (const f of ctx.films) add(`Phim: ${f.name}`, 'Quanh trại', f.desc, 'phim dien anh video quay cinema film', 'Xem phim', () => ctx.film(f.id));
    add('Tự lia máy', 'Quanh trại', 'Lướt qua sáu góc đẹp', 'tour camera T', ctx.touring() ? 'Dừng' : 'Bắt đầu', () => ctx.tour(!ctx.touring()));
    add('Câu cá', 'Câu cá', 'Ba chỗ câu, cách chơi, Bách thư', 'ca cau fishing', 'Xem', () => {}, { sec: 'fish', open: true });
    for (const s of ctx.fishSpots) add(s.name, 'Câu cá', 'Chỗ câu cá trên suối và ao', 'ca cau suoi ao ghenh vuc', 'Dẫn đường', guide(s.name, s.x, s.z));
    add('Bách thư cá', 'Sổ tay', 'Hai mươi sáu loài cá', 'ca loai fish book bach thu', 'Mở', () => ctx.journal('fish'));
    add('Kính thiên văn', 'Bầu trời', 'Trên đồi sau trại; ngắm khi trời tối', 'kinh thien van telescope ngam sao trang', 'Dẫn đường', guide('Kính thiên văn', ctx.scope.x, ctx.scope.z + 1.6));
    add('Sổ quan sát', 'Bầu trời', 'Những gì đã ngắm qua kính, ghi chú của bạn', 'so quan sat kinh nhat ky', 'Mở', () => ctx.observatory('log'));
    add('Thuyền Mây', 'Bầu trời', 'Trò chơi riêng: lái thuyền trên biển mây, thắp đèn', 'thuyen may bien may game choi M den hai dang ong kim', 'Ra khơi', () => ctx.voyage());
    add('Xưởng thuyền', 'Bầu trời · Thuyền Mây', 'Nâng thuyền, nhuộm buồm, thêu chòm sao', 'xuong thuyen buom nhuom theu chom sao det', 'Mở', () => ctx.voyage('yard'));
    add('Vẽ hình thêu', 'Bầu trời · Thuyền Mây', 'Tạo chòm sao tưởng tượng của riêng bạn', 'xuong tao chom sao tu tao ve hinh thien do', 'Mở', () => ctx.voyage('draw'));
    add('Đài thiên văn', 'Bầu trời', 'Nơi và ngày giờ tuỳ chọn, mục tiêu, biểu đồ độ cao, kính mô phỏng', 'dai thien van quan sat lap ke hoach muc tieu', 'Mở', () => ctx.observatory());
    add('Bài khám phá', 'Bầu trời · Đài thiên văn', 'Ngày đêm, mùa, pha Mặt Trăng, nhật thực, nghịch hành, chòm sao 3D', 'bai hoc kham pha mua pha mat trang nhat thuc nghich hanh', 'Mở', () => ctx.observatory('lessons'));
    add('Chòm sao trong không gian', 'Bầu trời · Đài thiên văn', 'Khoảng cách thật của các sao trong một chòm', 'chom sao 3d khong gian khoang cach', 'Mở', () => ctx.observatory('space'));
    add('Hình chòm sao', 'Bầu trời', 'Hiện hoặc ẩn hình bảy chòm (ban đêm)', 'chom sao C', ctx.consOn() ? 'Ẩn' : 'Hiện', () => ctx.cons());
    for (const l of MYTH_LINES) add(l.vi, 'Sổ tay · Bầu trời', 'Đọc từng chương: chuyện kể và bầu trời thật', 'than thoai hy lap myth perseus orion orpheus', 'Đọc', () => { const read = st.get('sky.read', []); ctx.myth(l.id, Math.max(0, l.chapters.findIndex((c, k) => !read.includes(`${l.id}:${k}`)))); });
    add('Đài mô phỏng', 'Bầu trời', 'Mô hình Hệ Mặt Trời', 'mo phong he mat troi hanh tinh trai dat orrery', 'Mở', () => ctx.orrery());
    add('Bản đồ', 'Quanh trại', 'Cả thung lũng, chọn điểm để dẫn đường', 'ban do map L huong di', 'Mở', () => ctx.map());
    add('Album ảnh', 'Sổ tay', 'Những ảnh đã chụp, chú thích, yêu thích', 'album anh chup photo P', 'Mở', () => ctx.album());
    add('Sổ viết', 'Sổ tay', 'Viết truyện, thư, ghi chép của riêng bạn', 'so viet truyen viet thu ghi chep writing', 'Mở', () => ctx.write());
    add('Nhà gỗ', 'Quanh trại', 'Giường, bàn viết, ghế bập bênh, bếp lò, pha trà', 'nha go cabin giuong nam doc sach ban ghi chu ghe bap benh lo suoi tra nghi ngu', 'Dẫn đường', guide('Hiên nhà gỗ', ctx.porch.x, ctx.porch.z));
    add('Lều', 'Quanh trại', 'Túi ngủ, đèn lều, cửa lều, nghỉ tới mốc giờ', 'leu tui ngu nam doc sach cua leu den nghi ngu tent', 'Dẫn đường', guide('Cửa lều', ctx.tentDoor.x, ctx.tentDoor.z));
    add('Pha trà', 'Quanh trại', 'Ghế đẩu bên lửa trại', 'tra pha lua', 'Dẫn đường', guide('Ghế đẩu pha trà', ctx.tea.x, ctx.tea.z + 0.8));
    add('Đọc sách', 'Quanh trại', 'Giá sách ở ghế dưới gốc anh đào', 'sach doc ghe anh dao', 'Dẫn đường', guide('Ghế dưới anh đào', ctx.bench.x, ctx.bench.z));
    add('Đèn lều', 'Quanh trại', 'Bật hoặc tắt đèn trong lều', 'den leu lamp', ctx.lampOn() ? 'Tắt' : 'Bật', () => ctx.lamp(), { stay: true });
    for (const p of ctx.places()) add(p.name, 'Quanh trại · nơi chốn', p.note, 'noi dia diem', 'Dẫn đường', guide(p.name, p.x, p.z));
    ctx.spots().forEach((s, i) => add(s.name, 'Quanh trại · chỗ ngồi', 'Đưa máy quay tới chỗ ngồi ngay', 'cho ngoi', 'Tới chỗ ngồi', () => ctx.goSpot(i)));
    for (const [id, name, keys] of [['trip', 'Hành trình', 'nhat ky choco so hoa'], ['mine', 'Thung lũng của bạn', 'ten trang tri goc ngam'], ['guide', 'Hướng dẫn', 'huong dan phim tat cach choi help'], ['data', 'Dữ liệu và sao lưu', 'sao luu khoi phuc xoa du lieu export import']]) add(name, 'Sổ tay', 'Mở thẻ này trong Sổ tay', keys, 'Mở', () => ctx.journal(id));
    add('Chụp ảnh', 'Ghi lại', 'Lưu khung hình thành tệp PNG', 'chup anh photo P', 'Chụp', () => ctx.photo());
    add('Lưu góc đang nhìn', 'Ghi lại', 'Giữ chỗ đứng và hướng nhìn', 'goc ngam luu view K', 'Lưu', () => ctx.saveView());
    add('Đi cùng bạn', 'Bạn bè', 'Mở phòng, gửi mã cho bạn', 'ban be di cung party', 'Mở', () => ctx.friends());
    for (const [set, name, keys] of [['world', 'Giờ, mùa, thời tiết, sắc trời', 'gio mua sac troi thoi gian thoi tiet mua tuyet suong may weather'], ['picture', 'Chất lượng hình ảnh', 'chat luong hinh anh xoa phong quang sang do hoa'], ['sound', 'Âm lượng và nhạc', 'am thanh am luong tieng nhac violin thien nhien music'], ['controls', 'Phím tắt và điều khiển', 'phim dieu khien'], ['help', 'Hỗ trợ', 'ho tro co chu chuyen dong ten ban nho'], ['data', 'Dữ liệu và đồng bộ', 'du lieu dong bo may telemetry']]) it.push({ name, group: 'Tuỳ chỉnh', desc: 'Mở nhóm này trong Tuỳ chỉnh', keys, label: 'Mở', sec: 'settings', set, open: true, run: () => {} });
    add('Toàn màn hình', 'Tiện ích', 'Bật hoặc tắt toàn màn hình', 'toan man hinh fullscreen F', 'Bật/tắt', () => ctx.fullscreen());
    add('Ẩn giao diện (Thiền)', 'Tiện ích', 'Ẩn mọi bảng, máy quay tự lia', 'an giao dien zen thien H', 'Bật', () => ctx.zen());
    return it;
  }
  return { build, items };
}
