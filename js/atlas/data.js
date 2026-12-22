// Thiên đồ: the data of the star-map game (no DOM, no three.js).
//
// The map is the game's own: real star positions (J2000, the same as game.js's figures, which were
// checked against Wikipedia), drawn on a flat chart. It never touches the valley's sky.
// Magnitudes here are rounded values (Wikipedia, Nov 2026) used only to size the dots.
// Faint "field" stars between them are generated (a hash), and are labelled as illustration.
import { CONSTELLATIONS, MYTH_CONS } from '../sky/constellations.js';

// rounded visual magnitudes of the figures' stars, in the order game.js lists them
export const MAGS = {
  uma: [1.8, 2.4, 2.4, 3.3, 1.8, 2.2, 1.9],
  cas: [2.2, 2.3, 2.2, 2.7, 3.4],
  ori: [0.5, 1.6, 1.8, 1.7, 2.2, 2.1, 0.1],
  cyg: [1.3, 2.2, 3.1, 2.5, 2.9],
  lyr: [0.0, 4.3, 3.5, 3.3, 4.3],
  leo: [1.4, 3.5, 2.0, 3.4, 3.9, 3.0, 2.6, 2.1, 3.3],
  sco: [2.6, 2.3, 2.9, 1.0, 2.3, 3.0, 1.9, 1.6],
  cep: [2.5, 3.2, 3.2, 3.5, 3.4],
  and: [2.1, 3.3, 2.1, 2.1, 3.9, 4.5],
  per: [3.8, 2.9, 1.8, 3.0, 2.9, 2.9, 2.1],
  cet: [2.5, 3.5, 4.1, 3.0, 3.7, 3.5, 2.0, 3.6, 3.4, 3.6],
};
// the names of the stars that serve as landmarks (sao mốc) and a few others
export const NAMES = {
  uma: ['Dubhe', 'Merak', 'Phecda', 'Megrez', 'Alioth', 'Mizar', 'Alkaid'],
  cas: ['Schedar', 'Caph', 'γ Cas', 'Ruchbah', 'Segin'],
  ori: ['Betelgeuse', 'Bellatrix', 'Alnitak', 'Alnilam', 'Mintaka', 'Saiph', 'Rigel'],
  cyg: ['Deneb', 'Sadr', 'Albireo', 'Gienah', 'δ Cyg'],
  lyr: ['Vega', 'ζ Lyr', 'Sheliak', 'Sulafat', 'δ Lyr'],
  leo: ['Regulus', 'η Leo', 'Algieba', 'Adhafera', 'Rasalas', 'ε Leo', 'Zosma', 'Denebola', 'Chertan'],
  sco: ['Acrab', 'Dschubba', 'π Sco', 'Antares', 'ε Sco', 'μ Sco', 'Sargas', 'Shaula'],
  cep: ['Alderamin', 'Alfirk', 'Errai', 'ι Cep', 'ζ Cep'],
  and: ['Alpheratz', 'δ And', 'Mirach', 'Almach', 'μ And', 'ν And'],
  per: ['η Per', 'γ Per', 'Mirfak', 'δ Per', 'ε Per', 'ζ Per', 'Algol'],
  cet: ['Menkar', 'γ Cet', 'δ Cet', 'Mira', 'ζ Cet', 'τ Cet', 'Diphda', 'ι Cet', 'η Cet', 'θ Cet'],
};
// the Bayer letters of Lyra's five (the memory game shows these, not only a colour or a tone)
export const LYRA_LETTERS = ['α', 'ζ', 'β', 'γ', 'δ'];
// stars between Perseus, Andromeda and Cassiopeia used as stepping stones on the route chapter
// (J2000 from Wikipedia: Triangulum's three and two of Aries'; magnitudes rounded)
export const EXTRA = [
  { id: 'tri0', name: 'α Tri', ra: 1.8847, dec: 29.58, mag: 3.4 },
  { id: 'tri1', name: 'β Tri', ra: 2.1591, dec: 34.99, mag: 3.0 },
  { id: 'tri2', name: 'γ Tri', ra: 2.2886, dec: 33.85, mag: 4.0 },
  { id: 'ari0', name: 'Hamal', ra: 2.1196, dec: 23.46, mag: 2.0 },
  { id: 'ari1', name: 'Sheratan', ra: 1.9107, dec: 20.81, mag: 2.6 },
];

export const allCons = () => [...CONSTELLATIONS, ...MYTH_CONS];
export const consById = (id) => allCons().find((c) => c.id === id);

/** every star of a figure as { id, name, ra, dec, mag } */
export function starsOf(cid) {
  const c = consById(cid);
  return c.stars.map(([ra, dec], k) => ({ id: `${cid}${k}`, name: (NAMES[cid] || [])[k] || `${c.latin} ${k + 1}`, ra, dec, mag: (MAGS[cid] || [])[k] ?? 3.5, cons: cid, k }));
}

/* ---------------------------------------------------------------- the levels */
// Dệt chòm sao: the seven classic figures, simplest first, then the four of the myth lines.
export const WEAVES = ['cas', 'cyg', 'lyr', 'uma', 'sco', 'ori', 'leo', 'cep', 'and', 'per', 'cet'];

/*
 * Hành trình thần thoại: each line has chapters; a chapter is one or two steps, each a mechanic:
 *   { kind: 'weave', cons }                               connect the figure's real lines
 *   { kind: 'route', from, to, reach, shroud, stars }     find a way star to star within reach
 *   { kind: 'memory', rounds, noReplay }                  answer a sequence on Lyra's five stars
 * The `done` of a chapter is saved as 'line:n' in sky.myth (the same ids as before this round),
 * so chapters woven in the old star game stay done.
 *
 * Each line carries its dossier (`file`): what the tale follows, the sources read, the variant
 * chosen, the other variants, what the game adds, and the link to the sky. The tale texts are our
 * own retelling in Vietnamese, not translations.
 */
const W = (t) => `https://en.wikipedia.org/wiki/${t}`;
const TH = (p) => `https://www.theoi.com/Text/${p}`;
export const LINES = [
  {
    id: 'perseus', vi: 'Perseus và Andromeda', art: 'chain',
    lead: 'Một hoàng hậu kiêu ngạo, một vị vua bối rối, một con quái biển, một nàng công chúa và một chàng trai trở về từ chuyến đi xa. Năm chòm sao nằm gần nhau ở trời bắc kể cùng câu chuyện ấy.',
    file: {
      follows: 'Apollodorus, Thư viện 2.4.3 (bản dịch Frazer), có đối chiếu Ovid, Biến hình 4.663–5.249.',
      variants: [
        'Ovid kể Perseus hạ con quái bằng thanh gươm cong; một số bản khác (ví dụ được nhắc trong các sách về chòm sao) kể con quái hoá đá khi nhìn thấy đầu Medusa.',
        'Hyginus (De Astronomia 2.9–2.12) kể Cassiopeia ngồi trên ngai, và vì lời khoe mà có lúc phải chúc đầu xuống khi trời quay.',
      ],
      game: 'Các chương dùng ba cách chơi: dệt hình (nối các đường của chòm sao), và một chương tìm đường: dẫn ánh sáng từ sao Algol tới Andromeda qua các sao trong tầm với. Đường đi ấy là cách chuyển thể của trò chơi; không nguồn cổ nào kể Perseus bay theo các vì sao.',
      sky: 'Cả năm chòm (Thiên Hậu, Tiên Vương, Tiên Nữ, Anh Tiên, Kình Ngư) đều là chòm sao chính thức của IAU và nằm cạnh nhau trên trời thật.',
      src: [['Apollodorus, Library 2.4.3', TH('Apollodorus2.html')], ['Ovid, Metamorphoses 4.663–5.249', TH('OvidMetamorphoses4.html')], ['Hyginus, De Astronomia 2.9–2.12', TH('HyginusAstronomica2.html')]],
    },
    chapters: [
      { cons: 'cas', title: 'Lời khoe của hoàng hậu', art: 'throne', steps: [{ kind: 'weave', cons: 'cas' }],
        tale: ['Cassiopeia là vợ vua Cepheus xứ Aethiopia. Nàng tuyên bố mình đẹp hơn mọi Nereid, các nàng tiên biển con thần Nereus. Các Nereid giận dữ, và Poseidon, chúa tể biển cả, đứng về phía họ.'],
        play: 'Dệt hình chữ W: nối đúng năm ngôi sao theo đường của chòm Thiên Hậu.',
        sky: ['Chữ W nằm đối diện Bắc Đẩu qua sao Bắc Cực. Từ vĩ độ 68° của thung lũng, Thiên Hậu không bao giờ lặn.'],
        obs: ['double'] },
      { cons: 'cep', title: 'Lời sấm của nhà vua', art: 'crown', steps: [{ kind: 'weave', cons: 'cep' }],
        tale: ['Poseidon dâng lũ và thả một con quái biển. Lời sấm của thần Ammon nói tai hoạ chỉ dứt nếu công chúa Andromeda bị dâng cho quái vật.', 'Bị dân chúng ép, Cepheus để con gái bị xích vào một mỏm đá ngoài biển.'],
        play: 'Dệt hình ngôi nhà mái nhọn của Tiên Vương.',
        sky: ['Trong chòm có δ Cephei, sáng lên tối đi đều đặn chừng 5 ngày 9 giờ; các sao "Cepheid" cùng kiểu là thước đo khoảng cách tới các thiên hà.'],
        obs: [] },
      { cons: 'cet', title: 'Con quái biển', art: 'wave', steps: [{ kind: 'weave', cons: 'cet' }],
        tale: ['Người Hy Lạp gọi nó là Ketos. Các bản kể không tả nó giống loài vật nào; tranh cổ thường vẽ một con rắn biển có đầu thú.'],
        play: 'Dệt chòm Kình Ngư: lớn, mờ, nhiều nhánh. Sao mốc là Diphda và Menkar.',
        sky: ['Trong chòm có Mira, độ sáng đổi từ cấp 2 tới cấp 10 trong chừng 11 tháng.'],
        obs: [] },
      { cons: 'and', title: 'Nàng công chúa trên mỏm đá', art: 'chain',
        steps: [
          { kind: 'route', from: 'per6', to: 'and0', reach: 12.5, shroud: ['tri1'], stars: ['per', 'and', 'tri0', 'tri1', 'tri2', 'ari0', 'ari1', 'cas'] },
          { kind: 'weave', cons: 'and' },
        ],
        tale: ['Andromeda bị xích vào đá, nhìn ra biển chờ con quái. Ovid tả nàng đứng bất động đến mức nếu không có làn gió lay tóc và giọt nước mắt, người ta tưởng đó là một pho tượng.', 'Đúng lúc ấy, có người bay ngang bầu trời bằng đôi dép có cánh.'],
        play: 'Bước 1 (chuyển thể của trò chơi): dẫn ánh sáng từ Algol, "con mắt" trên đầu Medusa mà Perseus mang theo, tới Alpheratz, chỉ nhảy giữa các sao trong tầm với; sao bị mây biển che (có gạch chéo) thì không đi qua được. Bước 2: dệt hình Tiên Nữ.',
        sky: ['Cạnh Mirach là đốm mờ của thiên hà Andromeda (M31), cách khoảng 2,5 triệu năm ánh sáng: một trong những vật xa nhất mắt thường còn thấy được, vào đêm không trăng.'],
        obs: ['m31'] },
      { cons: 'per', title: 'Perseus trở về', art: 'sandal', steps: [{ kind: 'weave', cons: 'per' }],
        tale: ['Perseus xin Cepheus gả Andromeda cho mình nếu chàng hạ được quái vật. Chàng lao xuống, đánh bại con quái và cởi xích cho nàng.', 'Các sách về chòm sao thời cổ kể nữ thần Athena đặt cả gia đình lên trời: Cepheus, Cassiopeia, Andromeda, Perseus, và cả con quái biển.'],
        play: 'Dệt hình Anh Tiên. Sao mốc: Mirfak, sáng nhất chòm.',
        sky: ['Algol (β Persei) cứ 2 ngày 21 giờ lại tối đi vài giờ vì một ngôi sao mờ hơn đi ngang qua trước nó.', 'Mỗi tháng Tám, mưa sao băng Anh Tiên (Perseid) toả ra từ chòm này; đó là bụi của sao chổi Swift–Tuttle.'],
        obs: ['double'] },
    ],
  },
  {
    id: 'orion', vi: 'Orion và Bọ Cạp', art: 'bow',
    lead: 'Một người thợ săn khổng lồ, một lời khoe, và một con bọ cạp nhỏ. Hai chòm sao không bao giờ cùng ở trên trời.',
    file: {
      follows: 'Bản trong Hyginus, De Astronomia 2.26 và 2.34: Orion khoe sẽ giết sạch muông thú, Đất Mẹ (Gaia, người La Mã gọi Terra) sai bọ cạp đến.',
      variants: [
        'Ovid, Lịch lễ hội (Fasti) 5.493–544, kể khác: Orion chết khi che chở nữ thần Leto.',
        'Aratus, Hiện tượng (Phaenomena) 634–646, kể bọ cạp do nữ thần Artemis sai đến.',
        'Vì các nguồn khác nhau, trò chơi chỉ kể một bản và nêu rõ bản nào; không ghép các chi tiết thành một câu chuyện "gốc".',
      ],
      game: 'Hai chương dệt hình. Hình Bọ Cạp được dệt trên bản đồ của trò chơi; ở thung lũng thật (68,4°B), phần lớn chòm này không bao giờ mọc.',
      sky: 'Orion (xích kinh khoảng 5,5 giờ) và Bọ Cạp (khoảng 16,5 giờ) cách nhau gần nửa vòng trời.',
      src: [['Hyginus, De Astronomia 2.26, 2.34', TH('HyginusAstronomica2.html')], ['Ovid, Fasti 5.493–544', TH('OvidFasti5.html')], ['Aratus, Phaenomena 634–646', TH('AratusPhaenomena.html')]],
    },
    chapters: [
      { cons: 'ori', title: 'Người thợ săn', art: 'bow', steps: [{ kind: 'weave', cons: 'ori' }],
        tale: ['Orion đi săn cùng nữ thần Artemis và mẹ nàng là Leto. Theo Hyginus, chàng khoe sẽ giết sạch mọi loài thú trên mặt đất.', 'Đất Mẹ nghe thấy và nổi giận.'],
        play: 'Dệt hình người thợ săn. Sao mốc: Betelgeuse đỏ cam ở vai, Rigel trắng xanh ở chân.',
        sky: ['Betelgeuse và Rigel là hai sao khổng lồ ở rất xa nhau; ba sao thắt lưng chỉ trùng hướng nhìn (xem "Chòm sao trong không gian" ở Đài thiên văn). Dưới thắt lưng là tinh vân M42, nơi sao đang hình thành.'],
        obs: ['m42'] },
      { cons: 'sco', title: 'Con bọ cạp', art: 'sting', steps: [{ kind: 'weave', cons: 'sco' }],
        tale: ['Con bọ cạp do Đất Mẹ sai đến đã chích Orion. Zeus đặt cả hai lên trời; người ta kể họ ở hai đầu bầu trời, nên khi Bọ Cạp mọc thì Orion lặn, như vẫn còn chạy trốn.'],
        play: 'Dệt hình Bọ Cạp. Sao mốc: Antares, "trái tim" đỏ.',
        sky: ['Ở thung lũng này, Antares (xích vĩ −26,4°) không bao giờ mọc: một vật phải có xích vĩ trên khoảng −21,6° mới mọc được ở 68,4°B.'],
        obs: [] },
    ],
  },
  {
    id: 'orpheus', vi: 'Orpheus và cây đàn lia', art: 'lyre',
    lead: 'Một cây đàn làm từ mai rùa, một người nhạc công làm đá cũng phải nghe, một lần ngoái lại. Chòm Thiên Cầm nhỏ xíu với sao Vega là cây đàn ấy.',
    file: {
      follows: 'Cây đàn: Thánh ca Homer gửi Hermes (bản dịch Evelyn-White). Cuộc xuống cõi âm: Apollodorus, Thư viện 1.3.2, và Ovid, Biến hình 10 (bản dịch Brookes More). Cái chết của Orpheus: Ovid, Biến hình 11. Cây đàn lên trời: theo tóm lược trên trang Wikipedia "Lyra" (dẫn Ian Ridpath, Star Tales).',
      variants: [
        'Điều kiện của thần cõi âm: Apollodorus viết Orpheus không được quay lại "cho tới khi về đến nhà mình"; Ovid viết chỉ cần chàng ngoái nhìn nàng là mất món quà.',
        'Cái chết: Ovid kể các phụ nữ Cicones giết chàng; Apollodorus kể chàng bị các Maenad xé xác và được chôn ở Pieria; một bản được trang Lyra nhắc (theo Eratosthenes) cho rằng chàng chỉ tôn thờ Apollo nên bị các tín đồ của Dionysus giết.',
        'Có nguồn cổ (De Astronomia, gắn tên Hyginus) cho rằng chòm Lyra là đàn của Theseus; trò chơi không kể bản này.',
        'Phần Hyginus 2.7 và Eratosthenes, Catasterismi 24 (hai nguồn chính về chòm Lyra) không đọc được trong lần soạn này (trang lỗi). Chi tiết "Zeus đặt đàn lên trời, các Nàng Thơ chôn cất Orpheus" lấy theo tóm lược thứ cấp, chưa đối chiếu nguyên văn.',
      ],
      game: 'Hai chương dùng cách chơi "ghi nhớ": các sao của Thiên Cầm sáng lên theo một chuỗi (kèm chữ cái Hy Lạp và một nốt nhạc), bạn lặp lại. Đây là cách diễn đạt của trò chơi; không nguồn cổ nào nói Orpheus chơi một giai điệu như thế. Ở chế độ thử thách của chương 2, bạn không được "ngoái lại" xem lại chuỗi: một cách gợi lại điều kiện trong truyện, không phải chi tiết của nguồn.',
      sky: 'Thiên Cầm (Lyra) là chòm sao chính thức của IAU. Vega, sao sáng nhất của nó, cách chừng 25 năm ánh sáng; Sheliak và Sulafat cách hàng trăm năm ánh sáng.',
      src: [['Thánh ca Homer gửi Hermes', TH('HomericHymns2.html')], ['Apollodorus, Library 1.3.2', TH('Apollodorus1.html')], ['Ovid, Metamorphoses 10', TH('OvidMetamorphoses10.html')], ['Ovid, Metamorphoses 11', TH('OvidMetamorphoses11.html')], ['Wikipedia: Lyra (Lịch sử và thần thoại)', W('Lyra')]],
    },
    chapters: [
      { cons: 'lyr', title: 'Cây đàn từ mai rùa', art: 'tortoise', steps: [{ kind: 'memory', rounds: [3, 4, 5] }],
        tale: ['Thánh ca Homer kể: vừa ra đời, Hermes gặp một con rùa trước cửa hang. Cậu lấy mai rùa, cắm hai cái sừng, gác một thanh ngang, căng da bò và bảy dây bằng ruột cừu: cây đàn lia đầu tiên.', 'Sau vụ trộm đàn bò của Apollo, Hermes chơi đàn cho Apollo nghe, rồi tặng đàn để hai anh em làm lành; Apollo giao cho Hermes trông nom các đàn gia súc.'],
        play: 'Ghi nhớ: các sao của Thiên Cầm lần lượt sáng (mỗi sao có chữ cái Hy Lạp riêng và một nốt). Lặp lại đúng thứ tự. Sai thì xem lại, không mất gì.',
        sky: ['Vega (α Lyr) là một trong những sao sáng nhất trời bắc, cách khoảng 25 năm ánh sáng. Trong chòm có sao đôi ε Lyrae ("sao đôi kép") và tinh vân Chiếc Nhẫn M57.'],
        obs: ['epslyr', 'm57'] },
      { cons: 'lyr', title: 'Xuống cõi âm', art: 'lookback', steps: [{ kind: 'memory', rounds: [4, 5, 6], noReplay: true }],
        tale: ['Eurydice, vợ Orpheus, chết vì rắn cắn. Orpheus xuống cõi âm, hát trước Pluto và Persephone; theo Ovid, không ai ở đó từ chối được lời cầu xin của chàng.', 'Chàng được đưa vợ về, với một điều kiện: không được ngoái lại nhìn nàng (Apollodorus: cho tới khi về đến nhà). Gần tới nơi, chàng ngoái lại. Nàng tuột khỏi tay chàng, chỉ kịp nói lời vĩnh biệt.'],
        play: 'Ghi nhớ với chuỗi dài hơn. Thử thách (tuỳ chọn): xem chuỗi một lần, không được xem lại.',
        sky: ['Sheliak (β Lyr) là một sao đôi che khuất: hai ngôi sao gần nhau tới mức trao đổi vật chất, độ sáng đổi theo chu kỳ gần 13 ngày.'],
        obs: ['vega'] },
      { cons: 'lyr', title: 'Cây đàn giữa các vì sao', art: 'starlyre', steps: [{ kind: 'weave', cons: 'lyr' }],
        tale: ['Ovid kể các phụ nữ xứ Cicones giết Orpheus; đầu chàng và cây đàn trôi theo sông Hebrus ra biển tới đảo Lesbos. Dưới cõi âm, bóng chàng tìm lại Eurydice.', 'Theo các bản kể về chòm sao (được tóm lược trên trang Wikipedia "Lyra"), Zeus đặt cây đàn lên trời, và các Nàng Thơ chôn cất Orpheus.'],
        play: 'Dệt hình Thiên Cầm: một hình bình hành nhỏ treo dưới Vega.',
        sky: ['Thiên Cầm nằm gần đỉnh đầu vào những đêm cuối hè ở thung lũng; Vega, Deneb (Thiên Nga) và Altair (Thiên Ưng) làm thành "tam giác mùa hè".'],
        obs: ['vega', 'm57'] },
    ],
  },
];
export const lineById = (id) => LINES.find((l) => l.id === id);
