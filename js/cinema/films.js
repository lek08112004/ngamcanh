// The short films of the valley, as data: what the camera does, when it is, and what is said.
// No renderer code here; cinema.js directs them.
//
// A film: { id, name, desc, card: [title, line under it], end, shots }
// A shot:
//   dur      seconds on screen (the dissolve into the next one is on top of its first second)
//   path     where the camera goes, [x, height above the ground, z] ...; one point = it stands still
//   look     what it looks at, the same way (one point, or as many as you like: they are spread evenly)
//   animal   'dog' | 'cat' instead of path and look: a slow arc round it, { r, h, arc } metres and degrees;
//            mark: where it is put for the shot, [x, z, heading, pose] (it goes back afterwards)
//   fov      degrees, or [from, to] for a slow zoom
//   hour     the clock, or [from, to]
//   season   0 spring, 1 summer, 2 autumn, 3 winter; absent: the season it is
//   sky      weather kind (weather.js); mood: the aurora's (index into MOODS)
//   focus    metres to what is sharp, or [from, to] to pull focus; back: how soft what lies behind it goes (0..1)
//   fire     how high the camp fire burns
//   cut      'hard' for a straight cut into this shot; absent: a dissolve
//   say      the line under the picture
import { CABIN, CAMP, GARDEN } from '../core/layout.js';

const F = CAMP.fire, T = CAMP.tent;
const G = (x, h, z) => [GARDEN.x + x, h, GARDEN.z + z];

const DAY = {
  id: 'day', name: 'Một ngày ở Aurora Vale', desc: 'Từ lúc sương còn trên sông tới khi cực quang kéo màn.',
  card: ['Một ngày', 'ở Aurora Vale'], end: 'Ngày mai, thung lũng vẫn ở đây.',
  shots: [
    { dur: 9, path: [[-6, 15, 34], [-3, 8.5, 22], [0, 4.2, 13]], look: [[4, 12, -120], [3, 6, -90]], fov: [46, 40], hour: [6.15, 6.7], sky: 'clear' },
    { dur: 7, path: [[17, 1.5, -61], [12, 1.7, -53]], look: [[5, 1.0, -43], [4, 1.2, -38]], fov: 38, hour: [6.8, 7.1], sky: 'fog', say: 'Buổi sáng tới từ phía sông.' },
    { dur: 7, path: [[-4.4, 1.0, -7.4], [-2.6, 1.02, -8.0]], look: [[-3.7, 0.72, -10.2], [-1.5, 0.74, -10.8]], fov: 34, hour: [8.4, 8.6], sky: 'clear', focus: [1.4, 2.6], back: 0.9, say: 'Hoa mở cánh, không chờ ai nhìn.' },
    { dur: 7, animal: 'cat', mark: [15.55, 10.95, -1.5, 'sit'], r: 1.35, h: 0.34, arc: 24, fov: 30, hour: [9.4, 9.6], back: 1, say: 'Choco đã dậy từ lâu. Hoặc là chưa hề ngủ.' },
    { dur: 8, path: [G(-19, 1.5, 0), G(-13, 1.55, 0), G(-7, 1.6, 0)], look: [G(-4, 1.7, 0), G(6, 1.9, -1)], fov: [48, 42], hour: [10.4, 10.8], say: 'Lối đi này dẫn tới một cái cổng không bao giờ khoá.' },
    { dur: 7, path: [G(-15, 8, 17), G(-5, 9.5, 21), G(8, 9, 20)], look: [G(0, 1.5, 0)], fov: 40, hour: [13.6, 14], cut: 'hard' },
    { dur: 6, animal: 'dog', mark: [17.2, 11.3, -1.4, 'sit'], r: 2.1, h: 0.5, arc: -26, fov: 32, hour: [16.2, 16.4], back: 0.9, say: 'Bơ canh trại. Canh rất kỹ, trừ những lúc nằm.' },
    { dur: 8, path: [[24, 1.3, -88], [21, 1.5, -92]], look: [[-10, 9, -190], [-20, 12, -190]], fov: 42, hour: [17.6, 18.05], sky: 'clear', say: 'Mặt trời đi chậm lại, như người không muốn về.' },
    { dur: 7, path: [[-8.9, 1.2, -3.6], [-7.8, 1.5, -6.2]], look: [[CABIN.x, 2.6, CABIN.z]], fov: [44, 38], hour: [19.0, 19.5], fire: 0.7, say: 'Ai đó đã thắp đèn.' },
    { dur: 8, path: [[F.x - 3.0, 1.0, F.z + 1.6], [F.x - 1.6, 0.95, F.z + 3.0], [F.x + 0.6, 1.0, F.z + 3.3]], look: [[F.x, 0.7, F.z]], fov: 48, hour: [21.6, 21.8], fire: 1, focus: 3.3, back: 0.5, say: 'Lửa kể chuyện. Không ai ngắt lời.' },
    { dur: 11, path: [[T.x - 9, 1.1, T.z + 13], [T.x - 7, 1.5, T.z + 11.5]], look: [[T.x, 1.5, T.z], [T.x - 4, 16, T.z - 18], [T.x - 12, 40, T.z - 40]], fov: [44, 56], hour: [22.4, 22.6], mood: 0, fire: 0.8, say: 'Rồi bầu trời bắt đầu.' },
  ],
};

// one framing, four times: the camera never stops moving while the year turns round the cherry tree
const TREE = { path: [G(-15.5, 1.7, 9.5), G(-11.5, 1.9, 12.6), G(-6.5, 2.2, 14.6), G(-1, 2.5, 15.4)], look: [G(0, 2.7, 0)] };
const YEAR = {
  id: 'year', name: 'Bốn mùa', desc: 'Một gốc anh đào, một đường máy quay, cả một năm.',
  card: ['Bốn mùa', 'quanh một gốc cây'], end: 'Rồi lại từ đầu.',
  shots: [
    ...[['clear', 9.6, 'Mùa xuân đến bằng cánh hoa.'], ['clear', 10.6, 'Mùa hạ đến bằng ong bướm.'], ['clear', 16.4, 'Mùa thu đến bằng màu lửa.'], ['snow', 11.0, 'Mùa đông không gõ cửa.']]
      .map(([sky, hour, say], i) => ({ dur: 7, part: [i / 4, (i + 1) / 4], ...TREE, fov: 44, hour: [hour, hour + 0.2], season: i, sky, say })),
    { dur: 7, path: [[20, 1.4, -84], [16, 1.6, -80]], look: [[-6, 5, -160]], fov: 42, hour: [11, 11.3], season: 3, sky: 'clear', say: 'Con sông cũng biết nghỉ.' },
    { dur: 7, path: [[-8.5, 1.2, -4.5], [-7.6, 1.5, -6.6]], look: [[CABIN.x, 2.4, CABIN.z]], fov: 42, hour: [18.9, 19.3], season: 3, sky: 'snow', fire: 0.8, say: 'Trong nhà có trà.' },
    { dur: 7, path: [[-3.6, 0.92, -7.2], [-2.6, 0.95, -7.9]], look: [[-2.4, 0.58, -10.4]], fov: 34, hour: [7.6, 7.9], season: 0, sky: 'clear', focus: [2.8, 1.5], back: 0.9, say: 'Và dưới tuyết, có thứ vẫn nhớ đường lên.' },
  ],
};

const NIGHT = {
  id: 'night', name: 'Đêm phương Bắc', desc: 'Hoàng hôn, lửa trại và ba lần cực quang đổi màu.',
  card: ['Đêm', 'phương Bắc'], end: 'Ngủ ngon.',
  shots: [
    { dur: 8, path: [[108, 3, -50], [114, 4, -54]], look: [[20, 4, -30], [0, 6, -40]], fov: [40, 46], hour: [18.0, 18.6], sky: 'clear', say: 'Nhìn từ đồi đông, cả thung lũng vừa một bàn tay.' },
    { dur: 7, path: [[F.x + 2.4, 0.75, F.z + 2.0], [F.x + 1.6, 0.6, F.z + 2.6]], look: [[F.x, 0.55, F.z]], fov: 40, hour: [21, 21.2], fire: 1, focus: 2.9, back: 0.7, say: 'Người ta lại gần lửa trước, rồi mới lại gần nhau.' },
    { dur: 10, path: [[22, 1.2, -78], [16, 1.6, -86]], look: [[-6, 26, -180], [2, 30, -180]], fov: 60, hour: [22.4, 22.8], mood: 0, sky: 'clear', say: 'Lần thứ nhất, màu của lá non.' },
    { dur: 10, path: [[-34, 3, 10], [-28, 3.6, 7]], look: [[-10, 16, -60], [6, 26, -80]], fov: 56, hour: [23.2, 23.6], mood: 1, say: 'Lần thứ hai, màu của má ai đó hơ lửa.' },
    { dur: 10, path: [[-2, 1.4, 104], [-1, 2.2, 98]], look: [[0, 26, -20], [4, 44, -30]], fov: 58, hour: [0.4, 0.8], mood: 2, season: 3, say: 'Lần thứ ba, màu của những thứ không nói được.' },
    { dur: 9, path: [[T.x - 7.4, 0.9, T.z + 7], [T.x - 6.4, 0.85, T.z + 6]], look: [[T.x, 1.0, T.z]], fov: [38, 32], hour: [1.4, 1.6], mood: 4, fire: 0.1, say: 'Còn một ngọn đèn thức.' },
  ],
};

export const FILMS = [DAY, YEAR, NIGHT];

/** the first time someone enters: from above the camp down to where they will stand. `to` is that place and gaze. */
export const opening = (to) => ({
  id: 'opening', card: ['Aurora Vale', '68° vĩ Bắc'], quiet: true,
  shots: [{ dur: 8, path: [[to.x - 10, 19, to.z + 26], [to.x - 4, 9, to.z + 13], [to.x, to.h, to.z]], look: [[to.lx * 0.7, to.lh, to.lz], [to.lx, to.lh, to.lz]], fov: [42, to.fov], land: true }],
});
