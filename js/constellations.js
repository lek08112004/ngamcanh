// The constellation figures: real star positions (J2000, checked against Wikipedia) and the lines
// that join them. Data only (no three.js), shared by the valley's overlay (game.js), Thiên đồ
// (atlas/), the telescope, the observatory and the journal.
const DEG = Math.PI / 180;
// Star positions: [right ascension (hours), declination (degrees)]
export const CONSTELLATIONS = [
  {
    id: 'uma', name: 'Bắc Đẩu', latin: 'Ursa Major',
    legend: 'Bảy ngôi sao hình chiếc gáo. Hai sao ở miệng gáo chỉ thẳng về sao Bắc Cực.',
    stars: [[11.062, 61.75], [11.031, 56.38], [11.897, 53.69], [12.257, 57.03], [12.900, 55.96], [13.399, 54.93], [13.792, 49.31]],
    edges: [[0, 1], [1, 2], [2, 3], [3, 0], [3, 4], [4, 5], [5, 6]],
  },
  {
    id: 'cas', name: 'Thiên Hậu', latin: 'Cassiopeia',
    legend: 'Chữ W nằm đối diện Bắc Đẩu qua sao Bắc Cực, mang tên một nữ hoàng trong thần thoại Hy Lạp.',
    stars: [[0.153, 59.15], [0.675, 56.54], [0.945, 60.72], [1.430, 60.24], [1.907, 63.67]],
    edges: [[0, 1], [1, 2], [2, 3], [3, 4]],
  },
  {
    id: 'ori', name: 'Lạp Hộ', latin: 'Orion',
    legend: 'Chàng thợ săn với ba ngôi sao thắt lưng thẳng hàng, Betelgeuse đỏ cam trên vai và Rigel xanh trắng dưới chân.',
    stars: [[5.919, 7.41], [5.419, 6.35], [5.679, -1.94], [5.604, -1.20], [5.533, -0.30], [5.796, -9.67], [5.242, -8.20]],
    edges: [[0, 1], [0, 2], [1, 4], [2, 3], [3, 4], [2, 5], [4, 6], [5, 6]],
  },
  {
    id: 'cyg', name: 'Thiên Nga', latin: 'Cygnus',
    legend: 'Cánh chim bay dọc dải Ngân Hà, còn gọi là Thập tự phương Bắc. Deneb là ngôi sao ở đuôi.',
    stars: [[20.690, 45.28], [20.370, 40.26], [19.512, 27.96], [20.770, 33.97], [19.750, 45.13]],
    edges: [[0, 1], [1, 2], [1, 3], [1, 4]],
  },
  {
    id: 'lyr', name: 'Thiên Cầm', latin: 'Lyra',
    legend: 'Cây đàn lia nhỏ xíu với Vega, một trong những ngôi sao sáng nhất bầu trời phương Bắc.',
    stars: [[18.616, 38.78], [18.746, 37.61], [18.835, 33.36], [18.982, 32.69], [18.908, 36.90]],
    edges: [[0, 1], [1, 2], [2, 3], [3, 4], [4, 1]],
  },
  {
    id: 'leo', name: 'Sư Tử', latin: 'Leo',
    legend: 'Chiếc lưỡi liềm ngược là bờm sư tử, còn Regulus nằm ngay ở trái tim.',
    stars: [[10.139, 11.97], [10.122, 16.76], [10.333, 19.84], [10.278, 23.42], [9.879, 26.01], [9.764, 23.77], [11.235, 20.52], [11.818, 14.57], [11.237, 15.43]],
    edges: [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [2, 6], [6, 7], [7, 8], [8, 0], [6, 8]],
  },
  {
    id: 'sco', name: 'Thiên Yết', latin: 'Scorpius',
    legend: 'Antares đỏ rực là trái tim bọ cạp, chiếc đuôi cong móc về phía tâm Ngân Hà.',
    stars: [[16.091, -19.81], [16.006, -22.62], [15.981, -26.11], [16.490, -26.43], [16.836, -34.29], [16.864, -38.05], [17.622, -43.00], [17.560, -37.10]],
    edges: [[0, 1], [1, 2], [1, 3], [3, 4], [4, 5], [5, 6], [6, 7]],
  },
];

// The constellations of the myth chapters only (myths.js). They are kept out of CONSTELLATIONS so
// that the labels, the journal's seven stories, the keepsakes and the classic weave order stay as
// they were. Positions checked against Wikipedia (J2000).
export const MYTH_CONS = [
  {
    id: 'cep', name: 'Tiên Vương', latin: 'Cepheus', myth: true,
    stars: [[21.310, 62.59], [21.478, 70.56], [23.656, 77.63], [22.828, 66.20], [22.181, 58.20]],
    edges: [[0, 1], [1, 2], [2, 3], [3, 4], [4, 0], [0, 3]],
  },
  {
    id: 'and', name: 'Tiên Nữ', latin: 'Andromeda', myth: true,
    stars: [[0.140, 29.09], [0.655, 30.86], [1.162, 35.62], [2.065, 42.33], [0.946, 38.50], [0.830, 41.08]],
    edges: [[0, 1], [1, 2], [2, 3], [2, 4], [4, 5]],
  },
  {
    id: 'per', name: 'Anh Tiên', latin: 'Perseus', myth: true,
    stars: [[2.845, 55.90], [3.080, 53.51], [3.405, 49.86], [3.715, 47.79], [3.964, 40.01], [3.902, 31.88], [3.136, 40.96]],
    edges: [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [2, 6]],
  },
  {
    id: 'cet', name: 'Kình Ngư', latin: 'Cetus', myth: true,
    stars: [[3.038, 4.09], [2.722, 3.24], [2.658, 0.33], [2.322, -2.98], [1.858, -10.34], [1.735, -15.94], [0.726, -17.99], [0.324, -8.82], [1.143, -10.18], [1.400, -8.18]],
    edges: [[0, 1], [1, 2], [2, 0], [2, 3], [3, 4], [4, 5], [5, 6], [6, 7], [7, 8], [8, 9], [9, 4]],
  },
];

// The order the sky is woven in, simplest first: a five-star chain, then the shapes with a
// loop, then the big ones with many branches. CONSTELLATIONS keeps its own order (the labels
// and the journal use it); only the game walks this list.
export const WEAVE_ORDER = ['cas', 'cyg', 'lyr', 'uma', 'sco', 'ori', 'leo'];
// What each step up takes away. `stage` counts every constellation woven in the game, across
// visits (saved), so the difficulty climbs with you and not with the session:
//   0-1  faint guide lines show the whole figure, the next good star glows gold
//   2-3  no guide lines: you must know the shape (the gold hint stays)
//   3+   a weave tolerates a few wrong strokes (a star not joined to one already lit); one
//        too many and the threads come loose and the figure must be begun again
//   4+   no gold hint
//   5+   dawn is coming: finish before the sky pales for the full bonus
//   7+   (second round of the sky) unlit stars only show near the firefly; fewer slips allowed
export function weaveRules(stage) {
  return {
    guides: stage < 2,
    beckon: stage < 4,
    slips: stage < 3 ? Infinity : stage < 7 ? 3 : 2,
    dawn: stage < 5 ? 0 : Math.max(55, 100 - 6 * (stage - 5)),
    hidden: stage >= 7,
    dust: Math.max(0, Math.min(4, Math.floor(stage / 2))),
  };
}

// Project each constellation onto a local tangent plane, normalised to a unit box.
for (const c of [...CONSTELLATIONS, ...MYTH_CONS]) {
  const ra0 = c.stars.reduce((s, p) => s + p[0], 0) / c.stars.length;
  const de0 = c.stars.reduce((s, p) => s + p[1], 0) / c.stars.length;
  const pts = c.stars.map(([ra, de]) => [-(ra - ra0) * 15 * Math.cos(de0 * DEG), de - de0]);
  const xs = pts.map((p) => p[0]), ys = pts.map((p) => p[1]);
  const ext = Math.max(Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys));
  const mx = (Math.max(...xs) + Math.min(...xs)) / 2, my = (Math.max(...ys) + Math.min(...ys)) / 2;
  c.local = pts.map(([x, y]) => [(x - mx) / ext, (y - my) / ext]);
  c.adj = c.stars.map(() => new Set());
  for (const [a, b] of c.edges) { c.adj[a].add(b); c.adj[b].add(a); }
}

