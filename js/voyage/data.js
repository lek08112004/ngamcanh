// The regions of the cloud sea: where things stand, the light, the wind, and what is new in each.
// Stones are partly set by hand and partly scattered from a seed (the same every time), keeping clear
// of the lamps and of the ways named in `clear`. tests/rules/voyage.mjs checks that every region can be
// finished and counts its rings.
import { allRings } from './rules.js';

const roll = (s) => () => {
  s = (s + 0x6D2B79F5) | 0;
  let t = Math.imul(s ^ (s >>> 15), 1 | s);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
/** n more stones in the box [x0, x1, z0, z1]; shapes: how likely [island, pillar, horn]; tall: [low, high] */
function scatter(R, n, box, shapes, size, tall) {
  const rnd = roll(R.seed * 977),
    nodes = [R.dock, ...R.lamps, R.great, ...(R.crates || []), ...(R.pages || [])].filter(Boolean),
    id = (i) => (i === 'dock' ? R.dock : i === 'great' ? R.great : R.lamps.find((l) => l.id === i));
  const near = (a, b, c) => {
    const dx = b.x - a.x, dz = b.z - a.z,
      k = Math.min(1, Math.max(0, ((c.x - a.x) * dx + (c.z - a.z) * dz) / (dx * dx + dz * dz)));
    return Math.hypot(a.x + dx * k - c.x, a.z + dz * k - c.z);
  };
  for (let i = 0, made = 0; i < 4000 && made < n; i++) {
    const u = rnd(), shape = u < shapes[0] ? 0 : u < shapes[0] + shapes[1] ? 1 : 2,
      r = (size[0] + (size[1] - size[0]) * rnd() ** 1.6) * (shape === 1 ? 0.62 : 1),
      c = { x: box[0] + (box[1] - box[0]) * rnd(), z: box[2] + (box[3] - box[2]) * rnd() };
    if (nodes.some((p) => Math.hypot(p.x - c.x, p.z - c.z) < r + 46) || R.rocks.some((p) => Math.hypot(p.x - c.x, p.z - c.z) < r + p.r + 34))
      continue;
    if ((R.clear || []).some((k) => {
      const [a, b] = k.split('-');
      return near(id(a), id(b), c) < r + 14;
    })) continue;
    if ((R.currents || []).some((w) => w.some((p, j) => j && near({ x: w[j - 1][0], z: w[j - 1][1] }, { x: p[0], z: p[1] }, c) < r + 34))) continue;
    R.rocks.push({ x: Math.round(c.x), z: Math.round(c.z), r: Math.round(r),
      h: Math.round((tall[0] + (tall[1] - tall[0]) * rnd()) * (shape === 0 ? 0.72 : 1)), s: 20 + i % 900, shape });
    made++;
  }
  return R;
}
const L = (o) => Object.entries(o).map(([id, [x, z, twin]]) => ({ id, x, z, ...(twin ? { twin } : {}) }));
const P = (list) => list.map(([x, z]) => ({ x, z }));

export const REGIONS = [
  scatter({
    id: 'mist', name: 'Vịnh Sương Sớm', seed: 11, reach: 330, wind: [70, 8.5], sea: [2.6, 9, 3],
    line: 'Bình minh. Một chuỗi đèn đã tắt từ lâu, và ngọn đèn lớn ở cuối vịnh.',
    dock: { x: 0, z: 0 }, great: { x: -60, z: -760 }, clear: ['dock-A', 'A-B', 'A-C', 'A-F', 'B-F', 'C-F', 'B-D', 'C-D', 'D-F', 'D-great'],
    lamps: L({ A: [0, -180], B: [230, -330], C: [-210, -390], D: [60, -560], F: [20, -360] }),
    crates: P([[-215, -95], [345, -430], [-150, -640]]), pages: P([[125, -300], [-110, -455]]),
    rocks: [{ x: -120, z: -170, r: 30, h: 46, s: 1, shape: 0 }, { x: 120, z: -190, r: 17, h: 74, s: 2, shape: 1 }, { x: 560, z: -480, r: 90, h: 190, s: 14, shape: 0 }, { x: -560, z: -520, r: 80, h: 170, s: 15, shape: 0 }, { x: -230, z: -930, r: 70, h: 140, s: 10, shape: 0 }, { x: -80, z: 130, r: 26, h: 34, s: 13, shape: 0 }],
    leaf: [[0.42, 0.20, 0.22], [0.52, 0.28, 0.27], [0.17, 0.21, 0.07], [0.23, 0.25, 0.09]],
    sky: { sun: [62, 9], sunCol: [3.5, 2.05, 1.25], zen: [0.10, 0.17, 0.42], hor: [0.95, 0.55, 0.47], glow: [1.05, 0.44, 0.24],
      amb: [0.42, 0.40, 0.58], haze: 1150, night: 0, aurora: 0, exposure: 0.60 },
  }, 11, [-480, 520, -1000, 120], [0.45, 0.4, 0.15], [16, 52], [50, 130]),
  scatter({
    id: 'bells', name: 'Quần đảo Chuông Gió', seed: 23, reach: 320, wind: [200, 9], sea: [3.2, 10, 3.2],
    line: 'Lướt sát một quả chuông thì gió quanh đó quay về phía chuông chỉ. Cột khí ấm nâng thuyền bay lên.',
    dock: { x: 0, z: 0 }, great: { x: 120, z: -980 }, clear: ['dock-A', 'A-B', 'A-C', 'B-C', 'B-D', 'C-D', 'D-E', 'C-E', 'D-F', 'E-F', 'F-G', 'G-great', 'E-G', 'F-great'],
    lamps: L({ A: [40, -200], B: [-190, -330], C: [180, -400], D: [-60, -540], E: [200, -680], F: [-80, -790], G: [100, -760] }),
    bells: [{ id: 'a', x: -80, z: -250, r: 230, to: 330 }, { id: 'b', x: 80, z: -480, r: 230, to: 20 }, { id: 'c', x: 10, z: -680, r: 230, to: 10 }],
    lifts: [{ x: 130, z: -270, r: 15, v: 11 }, { x: -150, z: -640, r: 15, v: 12 }, { x: 220, z: -850, r: 15, v: 12 }],
    crates: P([[-300, -480], [330, -540], [-190, -900]]), pages: P([[60, -330], [-10, -880]]),
    rocks: [{ x: 480, z: -300, r: 80, h: 150, s: 31, shape: 0 }, { x: -520, z: -700, r: 84, h: 170, s: 32, shape: 0 }, { x: 420, z: -1050, r: 66, h: 130, s: 33, shape: 2 }],
    leaf: [[0.30, 0.30, 0.08], [0.20, 0.26, 0.08], [0.55, 0.36, 0.12]],
    sky: { sun: [38, 27], sunCol: [3.6, 2.95, 2.1], zen: [0.055, 0.17, 0.52], hor: [0.62, 0.72, 0.86], glow: [0.75, 0.55, 0.30],
      amb: [0.40, 0.50, 0.72], haze: 1500, night: 0, aurora: 0, exposure: 0.53 },
  }, 17, [-480, 480, -1200, 100], [0.6, 0.2, 0.2], [18, 56], [30, 110]),
  scatter({
    id: 'pillars', name: 'Rừng Cột Đá', seed: 37, reach: 300, wind: [110, 8], sea: [2.2, 8, 2.8],
    line: 'Cột đá chắn đường sáng. Tìm khe hở, lượn sát đá để lấy đà.',
    dock: { x: 0, z: 0 }, great: { x: 0, z: -1010 }, clear: ['dock-A', 'A-B', 'B-D', 'A-C', 'C-E', 'D-F', 'E-F', 'F-H', 'G-H', 'H-great', 'D-E', 'F-G', 'B-C'],
    lamps: L({ A: [-30, -190], B: [-180, -350], C: [110, -360], D: [-110, -560], E: [130, -590], F: [20, -720], G: [230, -770], H: [70, -880] }),
    crates: P([[-280, -230], [300, -470], [-230, -790]]), pages: P([[-20, -440], [180, -900]]),
    rocks: [{ x: 460, z: -640, r: 70, h: 230, s: 41, shape: 0 }, { x: -470, z: -500, r: 76, h: 240, s: 42, shape: 0 }],
    leaf: [[0.13, 0.20, 0.06], [0.19, 0.25, 0.08], [0.26, 0.27, 0.10]],
    sky: { sun: [300, 24], sunCol: [3.7, 2.75, 1.65], zen: [0.09, 0.19, 0.44], hor: [0.80, 0.70, 0.55], glow: [0.95, 0.60, 0.26],
      amb: [0.36, 0.42, 0.52], haze: 880, night: 0, aurora: 0, exposure: 0.55 },
  }, 40, [-440, 440, -1180, 90], [0.06, 0.84, 0.10], [16, 40], [80, 210]),
  scatter({
    id: 'mirror', whale: true, name: 'Hồ Gương', seed: 53, reach: 330, wind: [250, 7.5], sea: [0.8, 3.4, 1.4],
    line: 'Hai hồ mây, từng đôi đèn sinh đôi. Đèn này chỉ giữ được lửa khi đèn kia cũng sáng.',
    dock: { x: 0, z: 0 }, great: { x: 0, z: -1000 }, clear: ['dock-A', 'dock-B', 'A-B', 'A-C', 'B-D', 'C-D', 'A-D', 'B-C', 'C-E', 'D-F', 'E-F', 'E-G', 'F-H', 'G-H', 'G-great', 'H-great'],
    lamps: L({ A: [-130, -190, 'B'], B: [130, -190, 'A'], C: [-160, -430, 'D'], D: [160, -430, 'C'], E: [-140, -660, 'F'],
      F: [140, -660, 'E'], G: [-120, -860, 'H'], H: [120, -860, 'G'] }),
    crates: P([[-330, -320], [340, -560], [0, -545]]), pages: P([[0, -310], [0, -760]]),
    rocks: [{ x: -520, z: -400, r: 84, h: 150, s: 51, shape: 0 }, { x: 520, z: -500, r: 88, h: 160, s: 52, shape: 0 }, { x: -330, z: -900, r: 60, h: 120, s: 53, shape: 0 }],
    leaf: [[0.55, 0.22, 0.10], [0.62, 0.34, 0.12], [0.45, 0.15, 0.11]],
    sky: { sun: [318, 5.5], sunCol: [3.7, 1.75, 0.85], zen: [0.12, 0.13, 0.36], hor: [1.05, 0.50, 0.32], glow: [1.35, 0.46, 0.14],
      amb: [0.42, 0.34, 0.50], haze: 1500, night: 0.05, aurora: 0, exposure: 0.56 },
  }, 12, [-520, 520, -1200, 110], [0.6, 0.2, 0.2], [18, 50], [40, 120]),
  scatter({
    id: 'whirl', whale: true, name: 'Vực Gió Xoáy', seed: 67, reach: 372, wind: [30, 10.5], sea: [4.6, 12, 3.6],
    line: 'Một cơn bão ngủ say quay chậm giữa vực. Đi theo chiều quay của nó, đừng cưỡng lại.',
    dock: { x: 0, z: 0 }, great: { x: 0, z: -560 }, clear: ['dock-A', 'A-B', 'B-C', 'C-D', 'D-E', 'E-F', 'F-G', 'G-H', 'H-I', 'A-I', 'D-great', 'F-great', 'B-great', 'H-great'],
    lamps: L({ A: [0, -190], B: [250, -330], C: [360, -560], D: [255, -780], E: [30, -900], F: [-190, -820], G: [-360, -640], H: [-300, -420], I: [-170, -260] }),
    whirl: { x: 0, z: -560, r: 430, v: 13 }, lifts: [{ x: 170, z: -500, r: 16, v: 12 }, { x: -130, z: -610, r: 16, v: 12 }, { x: 60, z: -720, r: 16, v: 12 }],
    crates: P([[420, -330], [150, -1020], [-440, -480]]), pages: P([[180, -640], [-210, -560]]),
    rocks: [{ x: 640, z: -700, r: 90, h: 200, s: 61, shape: 0 }, { x: -640, z: -760, r: 86, h: 190, s: 62, shape: 0 }, { x: 0, z: -1230, r: 80, h: 160, s: 63, shape: 2 }],
    leaf: [[0.10, 0.17, 0.12], [0.14, 0.20, 0.14]],
    sky: { sun: [285, 12], sunCol: [1.05, 1.15, 1.65], zen: [0.030, 0.060, 0.175], hor: [0.27, 0.34, 0.52],
      glow: [0.30, 0.30, 0.46], amb: [0.20, 0.27, 0.45], haze: 1050, night: 0.45, aurora: 0, exposure: 0.80 },
  }, 14, [-620, 620, -1300, 120], [0.3, 0.3, 0.4], [16, 44], [60, 160]),
  scatter({
    id: 'aurora', whale: true, name: 'Biển Cực Quang', seed: 83, reach: 340, wind: [340, 9], sea: [3.4, 10, 3.2],
    line: 'Cực quang chảy xuống tận mặt mây thành dòng. Vào dòng, thuyền đi nhanh gấp đôi.',
    dock: { x: 0, z: 0 }, great: { x: 0, z: -1380 }, clear: ['dock-A', 'A-B', 'A-C', 'B-C', 'B-D', 'C-E', 'D-E', 'D-F', 'E-G', 'F-G', 'F-H', 'G-J', 'H-J', 'H-I', 'I-J', 'I-great', 'J-great'],
    lamps: L({ A: [0, -220], B: [-190, -430], C: [190, -430], D: [-210, -700], E: [180, -700], F: [-150, -960], G: [160, -960],
      H: [-120, -1190], I: [0, -1100], J: [130, -1200] }),
    currents: [[[-70, -60], [-130, -220], [-60, -400], [30, -560], [0, -760], [-60, -900], [-20, -1040]], [[330, -300], [300, -520], [320, -760], [260, -980], [210, -1160], [90, -1310]], [[-330, -520], [-300, -760], [-310, -980], [-240, -1200], [-90, -1330]]],
    crates: P([[430, -640], [-430, -860], [60, -1500]]), pages: P([[0, -640], [0, -940]]),
    rocks: [{ x: 660, z: -700, r: 90, h: 180, s: 71, shape: 0 }, { x: -680, z: -640, r: 96, h: 190, s: 72, shape: 0 }],
    leaf: [[0.10, 0.18, 0.15], [0.16, 0.20, 0.20], [0.30, 0.16, 0.24]],
    sky: { sun: [40, 30], sunCol: [0.55, 0.72, 1.05], zen: [0.007, 0.014, 0.045], hor: [0.040, 0.095, 0.130],
      glow: [0.05, 0.08, 0.13], amb: [0.085, 0.155, 0.215], haze: 1250, night: 1, aurora: 1, exposure: 1.05 },
  }, 15, [-560, 560, -1600, 120], [0.5, 0.3, 0.2], [16, 48], [40, 130]),
  scatter({
    id: 'last', whale: true, name: 'Chuyến đêm cuối', seed: 97, reach: 1, wind: [0, 10], sea: [3.2, 10, 3], last: true,
    line: 'Sáu ngọn đèn lớn sau lưng, một dòng sáng trước mặt. Cứ đi theo nó.',
    dock: { x: 0, z: 0 }, great: { x: 0, z: -3300 }, clear: [], lamps: [], crates: [], pages: [],
    currents: [[[0, -40], [60, -260], [-80, -520], [-190, -800], [-60, -1080], [140, -1320], [230, -1600], [90, -1880], [-120, -2140], [-160, -2420], [0, -2720], [60, -3000], [10, -3220]]],
    rocks: [],
    leaf: [[0.42, 0.20, 0.22], [0.52, 0.28, 0.27], [0.23, 0.25, 0.09]],
    sky: { sun: [350, 7], sunCol: [0.75, 0.80, 1.05], zen: [0.008, 0.014, 0.046], hor: [0.055, 0.095, 0.150],
      glow: [0.08, 0.09, 0.14], amb: [0.095, 0.150, 0.225], haze: 1300, night: 1, aurora: 0.8, exposure: 1.02 },
    dawn: { sun: [2, 6], sunCol: [3.6, 1.95, 1.15], zen: [0.09, 0.15, 0.40], hor: [1.0, 0.56, 0.46], glow: [1.2, 0.48, 0.24],
      amb: [0.42, 0.38, 0.56], haze: 1500, night: 0.05, aurora: 0, exposure: 0.58 },
  }, 34, [-420, 420, -3500, -120], [0.45, 0.35, 0.2], [18, 58], [50, 170]),
];
for (const R of REGIONS) R.ringCount = R.last ? 0 : allRings(R).length;
export const regionById = (id) => REGIONS.find((r) => r.id === id);
