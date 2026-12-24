// "Kỷ niệm": the moments the valley has really kept, gathered from records the game already
// writes once each (me.firsts, cat.marks, fish.first, sky.first, trek.found). Nothing here
// guesses how you felt or what you like, nothing is counted twice (each record exists once), and
// nothing can be gained by leaving the game running: these are things you did.
import { MARKS } from '../animals/catmind.js';
import { fishById, PARTS as FISH_PARTS, SPOTS as FISH_SPOTS } from '../fishing/fishdata.js';
import { TARGETS } from '../sky/astro.js';
import { SEASONS } from '../core/seasons.js';

const FIRSTS = {
  tea: 'Chén trà đầu tiên bên lửa trại.',
  fireside: 'Lần đầu ngồi ghế bập bênh bên lò, nghe củi tí tách.',
  bed: 'Lần đầu nằm trên chiếc giường trong nhà gỗ.',
  bedrest: 'Giấc ngủ đầu tiên dưới mái cỏ của nhà gỗ.',
  cabintea: 'Ấm trà đầu tiên pha bên bếp lò trong nhà.',
  tent: 'Lần đầu chui vào lều.',
  tentrest: 'Giấc ngủ đầu tiên trong lều, gió lùa qua vải.',
  note: 'Dòng ghi chú đầu tiên trên bàn trong nhà gỗ.',
  write: 'Trang đầu tiên trong Sổ viết.',
  ice: 'Con cá đầu tiên kéo lên qua lỗ băng.',
  grill: 'Bữa cá nướng đầu tiên bên lửa trại.',
  sail: 'Ngọn đèn lớn đầu tiên trên biển mây.',
  lantern: 'Ngọn đèn trời đầu tiên thả lên từ trại.',
  film: 'Thước phim đầu tiên quay về thung lũng này.',
  trail: 'Lần đầu theo lối mòn lên tới đỉnh đồi đông.',
};
const seasonName = (v) => { const s = SEASONS[Number(v)] || SEASONS.find((x) => x.id === v); return s ? s.name.toLowerCase() : ''; };

/** [{ group, items: [text] }] from the save (only groups that have something) */
export function memoriesFrom(store, places) {
  const groups = [];
  const add = (group, items) => { if (items.length) groups.push({ group, items }); };
  add('Lần đầu ở trại', store.get('me.firsts', []).filter((id) => FIRSTS[id]).map((id) => FIRSTS[id]));
  add('Với Choco', store.get('cat.marks', []).filter((id) => MARKS[id]).map((id) => MARKS[id]));
  add('Bên dòng suối', store.get('fish.first', []).map((r) => {
    const [id, spot, season, part, cm] = r.split('|');
    const f = fishById(id);
    if (!f) return '';
    const where = (FISH_SPOTS.find((s) => s.id === spot) || {}).name;
    return `Lần đầu câu được ${f.vi.toLowerCase()}${cm ? ` (${cm} cm)` : ''}${where ? ` ở ${where.toLowerCase()}` : ''}${FISH_PARTS[Number(part)] ? `, ${FISH_PARTS[Number(part)].toLowerCase()}` : ''}${seasonName(season) ? ` ${seasonName(season)}` : ''}.`;
  }).filter(Boolean));
  add('Dưới bầu trời', store.get('sky.first', []).map((r) => {
    const [id, season, hh] = r.split('|');
    const t = TARGETS.find((x) => x.id === id);
    return t ? `Lần đầu nhìn thấy ${t.vi} qua kính trên đồi${hh ? `, lúc ${hh} giờ` : ''}${seasonName(season) ? `, ${seasonName(season)}` : ''}.` : '';
  }).filter(Boolean));
  add('Những nơi đã tới', store.get('trek.found', []).map((id) => (places.find((p) => p.id === id) || {}).name).filter(Boolean).map((n) => `${n}.`));
  return groups;
}
