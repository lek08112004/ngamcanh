// "Lối lên đồi đông": a short walk with somewhere to arrive. The compass leads from one stop to the
// next (you walk; nothing moves you), each stop says a line about where you are, and on the east
// hill a card says what can be seen from there, worked out from where things really stand and from
// the hour (the sun's side, or tonight's constellation), so it is never the same card twice in a
// year. Arriving writes one diary line a season ('e:<season>') and a first ('trail').
// No geometry of its own: the stops are places in the existing valley (the river is crossed on
// the footbridge of river.js). Main.js calls update() with the walker's
// place from the compass tick (every 8 frames), nothing runs while no walk is under way.
const DIRS = ['bắc', 'đông bắc', 'đông', 'đông nam', 'nam', 'tây nam', 'tây', 'tây bắc'];
/** compass word for a direction from (x, z) to (tx, tz); north is -z */
export function dirWord(x, z, tx, tz) {
  const b = (Math.atan2(tx - x, -(tz - z)) * 180 / Math.PI + 360 + 22.5) % 360;
  return DIRS[Math.floor(b / 45)];
}

/**
 * env: { streamX, streamW, setGuide(name, x, z), toast(text), note(id) -> bool, first(id),
 *        season() 0..3, winter() 0..1, hour(), dark() bool, fireLit() bool, sun() [x,y,z],
 *        sights(): [{ name, x, z }], star() '' | constellation name, show(card), audio }
 */
export function createTrail(env) {
  // the river is crossed on its footbridge (river.js); its two ends
  const B = env.bridge;
  const STOPS = [
    { id: 'start', name: 'Đầu lối mòn', x: -2, z: -22, r: 5,
      say: () => 'Đầu lối mòn: từ đây xuống thung lũng, qua cầu gỗ rồi lên đồi phía đông.' },
    { id: 'bridge', name: 'Cầu gỗ', x: B.west.x, z: B.west.z, r: 2.2,
      say: () => env.winter() > 0.5 ? 'Cầu gỗ: dưới chân, sông đã đóng băng thành một vệt xám.' : 'Cầu gỗ bắc ngang sông: dừng giữa cầu mà nghe nước chảy dưới chân.' },
    { id: 'across', name: 'Bên kia cầu', x: B.east.x, z: B.east.z, r: 2.2,
      say: () => 'Đã sang bờ đông. Từ đây lên dốc, về phía mặt trời mọc.' },
    { id: 'slope', name: 'Sườn đồi đông', x: 62, z: -52, r: 6,
      say: () => `Sườn đồi đông: ngoảnh lại về phía ${dirWord(62, -52, 0, 8)} là trại${env.fireLit() ? ', khói lửa còn bay lên' : ''}. Còn một quãng dốc thoải nữa.` },
    { id: 'top', name: 'Đỉnh đồi đông', x: 118, z: -58, r: 8, say: () => '' },
  ];
  const st = { on: false, i: 0, t0: 0 };

  function lead() {
    const s = STOPS[st.i];
    env.setGuide(s.name, s.x, s.z);
  }
  /** what the hill shows now: a heading and a few lines */
  function view() {
    const { x, z } = STOPS[STOPS.length - 1];
    const lines = [];
    for (const p of env.sights()) {
      const d = Math.round(Math.hypot(p.x - x, p.z - z) / 10) * 10;
      lines.push(`${p.name}: phía ${dirWord(x, z, p.x, p.z)}, chừng ${d} m.`);
    }
    if (env.dark()) {
      const s = env.star();
      lines.push(s ? `Trời tối: ở đây không có ánh lửa trại, hợp để tìm chòm ${s}.` : 'Trời tối: ở đây không có ánh lửa trại, sao rõ hơn dưới thung lũng.');
    } else {
      const [sx, , sz] = env.sun();
      lines.push(`Mặt trời đang ở phía ${dirWord(0, 0, sx, sz)}${env.hour() > 15 ? ': nắng chiều chiếu xiên qua thung lũng' : env.hour() < 9 ? ': nắng sớm còn thấp' : ''}.`);
    }
    if (env.winter() > 0.5) lines.push('Cả thung lũng dưới tuyết; dòng sông là một vệt băng xám.');
    return { title: 'Đỉnh đồi đông', lines };
  }
  function arrive() {
    const s = STOPS[st.i];
    if (s.id !== 'top') {
      env.toast(s.say());
      if (env.audio) env.audio.node(st.i + 2);
      st.i++;
      lead();
      return;
    }
    st.on = false;
    env.setGuide('', 0, 0);
    env.first('trail');
    env.note(`e:${env.season()}`);
    if (env.audio) env.audio.node(7);
    env.show(view());
  }
  return {
    STOPS,
    get on() { return st.on; },
    get at() { return st.on ? STOPS[st.i].id : ''; },
    start() { st.on = true; st.i = 0; lead(); env.toast('Lối lên đồi đông: la bàn dẫn từng chặng, bạn tự đi (giữ Shift để đi nhanh).'); },
    stop(quiet) { if (!st.on) return; st.on = false; env.setGuide('', 0, 0); if (!quiet) env.toast('Thôi đi dạo lối mòn.'); },
    /** from the compass tick: x, z of the walker */
    update(x, z) {
      if (!st.on) return;
      const s = STOPS[st.i];
      if (Math.hypot(s.x - x, s.z - z) < s.r) arrive();
    },
    view,
  };
}
