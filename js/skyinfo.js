// What the observing log says about each telescope target. Our own short wording; the figures are
// from the pages named in `src` (read November 2026). `eye`: what a small telescope (the valley's
// 90 mm refractor) really shows; `fact`: the background. Nothing here is from memory without a
// source, except where `src` is the method used for the drawing.
const W = (t) => `https://en.wikipedia.org/wiki/${t}`;
export const TARGET_INFO = {
  moon: {
    eye: 'Ở 36× cả đĩa Trăng nằm gọn trong thị trường; ở 150× chỉ thấy một mảng. Chỗ đẹp nhất là dọc ranh giới sáng tối, nơi bóng của vách miệng hố đổ dài.',
    fact: 'Đường kính trung bình khoảng 3.474 km; bán trục lớn quỹ đạo khoảng 384.400 km. Các vùng tối ("biển") là đồng bằng dung nham cổ; Trăng luôn quay một mặt về phía Trái Đất.',
    src: [['Wikipedia: Moon', W('Moon')]],
    draw: 'Pha và phía được chiếu sáng tính từ vị trí Mặt Trời và Mặt Trăng (công thức độ chính xác thấp của Astronomical Almanac). Vị trí các biển lớn và vài miệng hố (Tycho, Copernicus, Plato…) đặt theo toạ độ trên Mặt Trăng; các hố nhỏ còn lại là minh hoạ.',
  },
  jupiter: {
    eye: 'Một đĩa nhỏ hơi dẹt với hai dải mây sẫm hai bên xích đạo, và bốn chấm sáng xếp gần như thẳng hàng: Io, Europa, Ganymede, Callisto. Vị trí của chúng đổi từng đêm.',
    fact: 'Galileo quan sát chúng vào tháng 12/1609 hoặc tháng 1/1610; lá thư ngày 7/1/1610 là lần đầu ông nhắc tới các vệ tinh của Sao Mộc. Vết Đỏ Lớn hiện rộng khoảng 1,3 lần đường kính Trái Đất (đo năm 2017) và rất khó thấy qua kính nhỏ.',
    src: [['Wikipedia: Galilean moons', W('Galilean_moons')], ['Wikipedia: Great Red Spot', W('Great_Red_Spot')], ['NASA NSSDCA Planetary Fact Sheet', 'https://nssdc.gsfc.nasa.gov/planetary/factsheet/']],
    draw: 'Vị trí hành tinh: các phần tử quỹ đạo của Standish (JPL). Vị trí bốn vệ tinh: phương pháp độ chính xác thấp của Meeus (chương 44), chỉ lệch đông tây.',
  },
  saturn: {
    eye: 'Một đĩa vàng nhạt với vành. Quanh năm 2025–2026 vành gần như nằm ngang mép nên trông như một sợi chỉ mảnh cắt qua hành tinh.',
    fact: 'Theo Wikipedia, lần mặt phẳng vành đi qua Trái Đất gần nhất là ngày 23/3/2025. Vành chủ yếu là băng nước.',
    src: [['Wikipedia: Rings of Saturn', W('Rings_of_Saturn')], ['Wikipedia: Saturn', W('Saturn')]],
    draw: 'Góc mở của vành tính theo Meeus (chương 45); hình đĩa và vành là minh hoạ.',
  },
  mars: {
    eye: 'Một đĩa nhỏ màu cam gạch. Chỉ khi gần xung đối (Trái Đất đi ngang qua giữa Mặt Trời và Sao Hoả) đĩa mới đủ lớn để thấy chỏm băng hay vùng sẫm.',
    fact: 'Bán kính trung bình 3.389,5 km; một năm Sao Hoả dài 687 ngày Trái Đất.',
    src: [['NASA NSSDCA Planetary Fact Sheet', 'https://nssdc.gsfc.nasa.gov/planetary/factsheet/']],
    draw: 'Kích thước biểu kiến tính từ khoảng cách (Standish, JPL); bề mặt là minh hoạ.',
  },
  albireo: {
    eye: 'Hai ngôi sao cách nhau khoảng 35″: một vàng hổ phách, một xanh lam. Một trong những cặp sao đẹp nhất cho kính nhỏ.',
    fact: 'Wikipedia ghi chưa biết hai sao có quay quanh nhau thật hay chỉ tình cờ nằm cùng hướng nhìn; khoảng cách đo được của chúng hơi khác nhau (khoảng 365 và 395 năm ánh sáng theo số liệu thiên trắc).',
    src: [['Wikipedia: Albireo', W('Albireo')]],
    draw: 'Vị trí, độ sáng và khoảng cách góc 35,3″ (góc vị trí 54°) theo Wikipedia.',
  },
  mizar: {
    eye: 'Mắt thường đã thấy Mizar có bạn đồng hành Alcor cách khoảng 12′. Qua kính, chính Mizar tách thành hai sao cách nhau 14,4″.',
    fact: 'Năm 1617 Benedetto Castelli nhờ Galileo quan sát Mizar và Galileo ghi chép lại; có thể đây là sao đôi đầu tiên người châu Âu biết qua kính thiên văn. Mizar A cũng là sao đôi quang phổ đầu tiên được phát hiện (quỹ đạo công bố năm 1890).',
    src: [['Wikipedia: Mizar', W('Mizar')], ['Wikipedia: Mizar and Alcor', W('Mizar_and_Alcor')]],
    draw: 'Khoảng cách 14,4″ theo Wikipedia; góc vị trí vẽ gần đúng.',
  },
  pleiades: {
    eye: 'Cụm sao rộng khoảng 2°, to hơn thị trường của mọi thị kính ở đây; đẹp nhất ở 36× hoặc ngay trong kính tìm. Mắt thường thấy sáu, bảy sao.',
    fact: 'Cách trung bình khoảng 444 năm ánh sáng, tuổi khoảng 125 triệu năm. Màn bụi xanh trong ảnh chụp nay được cho là một đám bụi không liên quan mà cụm đang đi ngang qua.',
    src: [['Wikipedia: Pleiades', W('Pleiades')]],
    draw: 'Chín sao sáng nhất (Alcyone, Atlas, Electra, Maia, Merope, Taygeta, Pleione, Celaeno, Asterope) đặt theo toạ độ Wikipedia; các sao mờ là minh hoạ.',
  },
  double: {
    eye: 'Hai đám sao dày đặc nằm cạnh nhau trong cùng một thị trường 36×.',
    fact: 'NGC 869 cách khoảng 7.460 và NGC 884 khoảng 7.640 năm ánh sáng; cả hai chỉ khoảng 14 triệu năm tuổi, rất trẻ so với Mặt Trời.',
    src: [['Wikipedia: NGC 869', W('NGC_869')], ['Wikipedia: NGC 884', W('NGC_884')]],
    draw: 'Tâm hai cụm theo Wikipedia; từng ngôi sao trong cụm là minh hoạ.',
  },
  m31: {
    eye: 'Qua thị kính chỉ là một vệt sáng mờ hình bầu dục với lõi sáng hơn; không có màu, không thấy cánh tay xoắn. Ảnh chụp màu là phơi sáng hàng giờ.',
    fact: 'Thiên hà lớn gần Ngân Hà nhất, cách khoảng 2,5 triệu năm ánh sáng: ánh sáng bạn thấy rời nó từ trước khi có loài người. Kích thước biểu kiến khoảng 3,2° × 1°. Mắt thường thấy được vào đêm không trăng.',
    src: [['Wikipedia: Andromeda Galaxy', W('Andromeda_Galaxy')]],
    draw: 'Kích thước theo Wikipedia; góc nghiêng vẽ gần đúng; độ sáng là minh hoạ.',
  },
  m42: {
    eye: 'Một màn sương xám nhạt hình quạt quanh bốn ngôi sao nhỏ xếp hình thang (Trapezium). Mắt người gần như không thấy màu đỏ hồng của ảnh chụp.',
    fact: 'Vùng hình thành sao khối lượng lớn gần Trái Đất nhất, cách khoảng 1.270 năm ánh sáng, rộng khoảng 1° trên trời. Từ 68° Bắc, nó chỉ lên cao chừng 16° vào mùa đông.',
    src: [['Wikipedia: Orion Nebula', W('Orion_Nebula')], ['Wikipedia: Trapezium Cluster', W('Trapezium_Cluster')]],
    draw: 'Kích thước theo Wikipedia; hình dạng, độ sáng và vị trí bốn sao Trapezium là minh hoạ.',
  },
  m57: {
    eye: 'Một vòng khói xám rất nhỏ, khoảng 1,5′ × 1′; cần 90× trở lên mới thấy rõ là vòng tròn.',
    fact: 'Tinh vân hành tinh cách khoảng 2.570 năm ánh sáng: vỏ khí một ngôi sao sắp tắt thổi ra trước khi thành sao lùn trắng. Không liên quan gì tới hành tinh.',
    src: [['Wikipedia: Ring Nebula', W('Ring_Nebula')]],
    draw: 'Kích thước theo Wikipedia; độ sáng là minh hoạ.',
  },
  // ---- added with the observatory: figures from the Wikipedia infoboxes (read Nov 2026) ----
  venus: {
    eye: 'Một đĩa trắng chói không có chi tiết bề mặt (mây dày che kín), nhưng có pha như Mặt Trăng: tròn khi ở xa phía sau Mặt Trời, khuyết thành lưỡi liềm lớn khi tới gần Trái Đất.',
    fact: 'Galileo quan sát các pha của Sao Kim năm 1610; pha đầy đủ của nó là một bằng chứng cho mô hình Mặt Trời ở giữa. Bán kính 6.051,8 km.',
    src: [['Wikipedia: Phases of Venus', W('Phases_of_Venus')], ['NASA NSSDCA Planetary Fact Sheet', 'https://nssdc.gsfc.nasa.gov/planetary/factsheet/']],
    draw: 'Vị trí: Standish (JPL). Pha và phần được chiếu sáng tính từ hình học Mặt Trời–Sao Kim–Trái Đất; màu và độ sáng là minh hoạ.',
  },
  uranus: {
    eye: 'Một chấm nhỏ màu xanh lục nhạt, đường kính biểu kiến chỉ khoảng 3–4″: ở 150× mới thấy là một đĩa chứ không phải một sao.',
    fact: 'William Herschel tìm ra nó năm 1781, hành tinh đầu tiên được phát hiện bằng kính thiên văn. Trục quay nghiêng 97,8°.',
    src: [['Wikipedia: Uranus', W('Uranus')], ['NASA NSSDCA Planetary Fact Sheet', 'https://nssdc.gsfc.nasa.gov/planetary/factsheet/']],
    draw: 'Vị trí và kích thước biểu kiến: Standish (JPL) và bán kính NSSDCA; màu là minh hoạ.',
  },
  vega: {
    eye: 'Một điểm sáng trắng xanh, sáng nhất vùng trời quanh nó. Qua kính, một ngôi sao vẫn chỉ là một điểm: không kính nào ở đây cho thấy đĩa của nó.',
    fact: 'Cấp sao +0,03, cách 25,04 ± 0,07 năm ánh sáng. Năm 1850 Vega là ngôi sao đầu tiên (sau Mặt Trời) được chụp ảnh.',
    src: [['Wikipedia: Vega', W('Vega')]],
    draw: 'Vị trí và độ sáng theo Wikipedia.',
  },
  polaris: {
    eye: 'Sao Bắc Cực vàng nhạt, và cách 18″ là một sao bạn mờ cấp 8,7: kính 90 mm tách được dễ nếu trời yên.',
    fact: 'Cách 446,5 ± 1,1 năm ánh sáng. Sao chính là một sao biến quang Cepheid. Nó cách cực trời chưa đến 1°, nên gần như đứng yên khi bầu trời quay.',
    src: [['Wikipedia: Polaris', W('Polaris')]],
    draw: 'Khoảng cách góc 18,2″ và góc vị trí 230,5° (năm 2005) theo Wikipedia.',
  },
  epslyr: {
    eye: 'Mắt thường tinh có thể thấy hai sao cách nhau 208″. Ở 36× là hai chấm; ở 150×, trời yên, mỗi chấm lại tách thành hai: "sao đôi kép".',
    fact: 'ε1 và ε2 cách Trái Đất khoảng 162 và 156 năm ánh sáng. Theo Wikipedia, mỗi cặp cách nhau khoảng 2,3–2,4″ (các phần trong trang ghi số hơi khác nhau).',
    src: [['Wikipedia: Epsilon Lyrae', W('Epsilon_Lyrae')]],
    draw: 'Vị trí hai cặp, khoảng cách 2,3″ (góc 347°) và 2,4″ (góc 79°) theo bảng quỹ đạo trên Wikipedia; độ sáng từng sao lấy theo phần mô tả.',
  },
  m44: {
    eye: 'Một đám sao rộng khoảng 1,5°, lớn hơn thị trường kính; đẹp nhất trong ống nhòm hoặc kính tìm.',
    fact: 'Cụm mở cách khoảng 610 năm ánh sáng, cấp 3,7: mắt thường thấy được như một vệt mờ ở trời tối.',
    src: [['Wikipedia: Beehive Cluster', W('Beehive_Cluster')]],
    draw: 'Tâm, cấp sao và kích thước 95′ theo Wikipedia; từng ngôi sao là minh hoạ.',
  },
  m13: {
    eye: 'Một quả cầu sáng mờ. Kính 90 mm chỉ tách được vài sao ở rìa; kính 200 mm thấy rìa vỡ thành nhiều chấm.',
    fact: 'Cụm sao cầu cách khoảng 24.100 năm ánh sáng, kích thước biểu kiến khoảng 20′, cấp 5,8.',
    src: [['Wikipedia: Messier 13', W('Messier_13')]],
    draw: 'Tâm, kích thước và cấp sao theo Wikipedia; các sao trong cụm là minh hoạ (một phân bố đậm dần vào tâm).',
  },
  m3: {
    eye: 'Một đốm tròn sáng dần vào tâm; ở kính nhỏ gần như không tách được sao nào.',
    fact: 'Cụm sao cầu cách khoảng 33.900 năm ánh sáng, kích thước khoảng 18′, cấp 6,39.',
    src: [['Wikipedia: Messier 3', W('Messier_3')]],
    draw: 'Tâm, kích thước và cấp sao theo Wikipedia; các sao trong cụm là minh hoạ.',
  },
  m27: {
    eye: 'Một vệt xám hình "lõi táo" hay quả tạ, khá dễ thấy ở trời tối; không có màu khi nhìn bằng mắt.',
    fact: 'Tinh vân hành tinh cách khoảng 389 parsec (chừng 1.270 năm ánh sáng), kích thước 8,0′ × 5,6′, cấp 7,4.',
    src: [['Wikipedia: Dumbbell Nebula', W('Dumbbell_Nebula')]],
    draw: 'Kích thước theo Wikipedia; hình dạng và hướng là minh hoạ (trang không cho góc vị trí).',
  },
  m1: {
    eye: 'Một vệt mờ hình bầu dục, không cấu trúc ở kính nhỏ; các sợi khí trong ảnh chụp không thấy được bằng mắt qua kính 90 mm.',
    fact: 'Tàn tích của vụ nổ siêu tân tinh được ghi lại năm 1054, cách khoảng 6.500 ± 1.600 năm ánh sáng; ở giữa là một sao xung.',
    src: [['Wikipedia: Crab Nebula', W('Crab_Nebula')]],
    draw: 'Kích thước 420″ × 290″ theo infobox (phần mô tả ghi khoảng 6′ × 4′); hình dạng là minh hoạ.',
  },
  m81: {
    eye: 'Một vệt bầu dục với lõi sáng, cùng thị trường thấp với M82 cách khoảng 37′.',
    fact: 'Thiên hà xoắn ốc cách 11,99 ± 0,16 triệu năm ánh sáng, kích thước 26,9′ × 14,1′, cấp 6,94.',
    src: [['Wikipedia: Messier 81', W('Messier_81')]],
    draw: 'Vị trí, kích thước và cấp sao theo Wikipedia; góc nghiêng vẽ gần đúng (trang không cho góc vị trí).',
  },
  m82: {
    eye: 'Một vệt mảnh như điếu xì gà, có khi thấy một dải tối cắt ngang ở kính lớn.',
    fact: 'Thiên hà bùng nổ hình thành sao, nhìn gần như nghiêng cạnh, cách khoảng 11,4–12,4 triệu năm ánh sáng; kích thước 11,2′ × 4,3′.',
    src: [['Wikipedia: Messier 82', W('Messier_82')]],
    draw: 'Vị trí, kích thước và cấp sao theo Wikipedia; hướng vẽ gần đúng.',
  },
  m51: {
    eye: 'Hai lõi mờ cạnh nhau (thiên hà chính và bạn đồng hành). Cánh tay xoắn chỉ thấy được bằng kính lớn ở trời rất tối.',
    fact: 'Thiên hà xoắn ốc cách khoảng 23,5 ± 7 triệu năm ánh sáng, kích thước 11,2′ × 6,9′, cấp 8,4. Cánh tay xoắn của nó được vẽ lần đầu năm 1845.',
    src: [['Wikipedia: Whirlpool Galaxy', W('Whirlpool_Galaxy')]],
    draw: 'Vị trí, kích thước và cấp sao theo Wikipedia; cánh tay xoắn chỉ vẽ ở "Minh hoạ tăng cường".',
  },
  m33: {
    eye: 'Rất khó dù khá sáng (cấp 5,7): ánh sáng trải trên một vùng rộng hơn cả Mặt Trăng nên độ sáng mặt rất thấp; trời có trăng hay chạng vạng là không thấy.',
    fact: 'Thiên hà xoắn ốc cách khoảng 2,88 triệu năm ánh sáng, kích thước 70,8′ × 41,7′.',
    src: [['Wikipedia: Triangulum Galaxy', W('Triangulum_Galaxy')]],
    draw: 'Vị trí, kích thước và cấp sao theo Wikipedia; độ sáng mặt thấp được mô phỏng bằng độ tương phản theo nền trời.',
  },
};
// The Pleiades' nine brightest (Wikipedia infoboxes, J2000): ra hours, dec degrees, V
export const PLEIADES = [
  ['Alcyone', 3.79141, 24.10514, 2.87], ['Atlas', 3.81937, 24.05342, 3.63], ['Electra', 3.74793, 24.11333, 3.70],
  ['Maia', 3.76378, 24.36775, 3.87], ['Merope', 3.77210, 23.94836, 4.18], ['Taygeta', 3.75347, 24.46728, 4.30],
  ['Pleione', 3.81978, 24.13671, 5.05], ['Celaeno', 3.74673, 24.28947, 5.45], ['Asterope', 3.76513, 24.55451, 5.76],
];
export const SKY_SOURCES = [
  ['Meeus, J. (1998), Astronomical Algorithms, 2nd ed. (sidereal time, Jupiter\'s moons, Saturn\'s rings)', ''],
  ['U.S. Naval Observatory / HMNAO, The Astronomical Almanac: low-precision formulae for the Sun and Moon', ''],
  ['Standish, E. M., Keplerian Elements for Approximate Positions of the Major Planets (JPL)', 'https://ssd.jpl.nasa.gov/planets/approx_pos.html'],
  ['NASA NSSDCA Planetary Fact Sheet', 'https://nssdc.gsfc.nasa.gov/planetary/factsheet/'],
];
