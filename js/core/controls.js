// The keys, and how the mouse or finger turns the view. One table of actions and their default
// keys; the visitor may give an action another key (settings.keys, this device only). main.js
// asks translate(key) first: the key pressed comes back as the *default* key of the action it is
// bound to, so the rest of the game keeps comparing with one set of names, and a default key that
// now belongs to nothing does nothing. Esc, the arrow keys, Enter, Backspace, Tab, digits and ?
// are fixed (menus, the cat's six choices, the moods and the books rely on them).
// The guide and the settings list are drawn from this table, so they always show the real keys.
import { store } from './store.js';

/** [action, what it does, default key] (keys as KeyboardEvent.key, lower case; ' ' is Space) */
export const ACTIONS = [
  ['forward', 'Đi tới', 'w'], ['back', 'Đi lùi', 's'], ['left', 'Bước sang trái', 'a'], ['right', 'Bước sang phải', 'd'],
  ['run', 'Chạy (giữ)', 'shift'],
  ['act', 'Làm việc của nút vàng (giữ để thu dây khi câu)', 'e'],
  ['rest', 'Nghỉ tới… (khi đang nằm)', 'r'],
  ['menu', 'Menu Khám phá', 'x'], ['settings', 'Tuỳ chỉnh', 'b'], ['journal', 'Sổ tay', 'j'], ['map', 'Bản đồ', 'l'],
  ['time', 'Tua tới buổi kế tiếp', 'n'], ['photo', 'Chụp ảnh vào album', 'p'], ['zen', 'Ẩn giao diện', 'h'],
  ['full', 'Toàn màn hình', 'f'], ['mute', 'Tắt hoặc bật tiếng', 'o'], ['stoke', 'Thêm củi vào lửa', ' '],
  ['tour', 'Tự lia máy', 't'], ['stroll', 'Dạo vườn', 'v'], ['view', 'Lưu góc đang nhìn', 'k'],
  ['cons', 'Hình chòm sao (ban đêm)', 'c'], ['play', 'Thuyền Mây (trò chơi riêng)', 'm'], ['wave', 'Vẫy tay (khi đi cùng bạn)', 'g'],
];
const FIXED = new Set(['escape', 'enter', 'backspace', 'tab', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright', '?', 'pageup', 'pagedown',
  '0', '1', '2', '3', '4', '5', '6', '7', '8', '9', 'meta', 'control', 'alt', 'capslock', 'contextmenu']);
const DEFAULT = Object.fromEntries(ACTIONS.map(([a, , k]) => [a, k]));

let bound = {};            // action -> key (all actions)
let byKey = new Map();     // key -> action
function load() {
  bound = { ...DEFAULT };
  for (const s of store.get('settings.keys', [])) {
    const i = s.indexOf('=');
    const a = s.slice(0, i), k = s.slice(i + 1);
    if (DEFAULT[a] !== undefined && k && !FIXED.has(k)) bound[a] = k;
  }
  // two actions on one key (an old or edited save): the later loses its own and goes back to default
  const seen = new Map();
  for (const [a] of ACTIONS) { const k = bound[a]; if (seen.has(k)) bound[a] = DEFAULT[a]; seen.set(bound[a], a); }
  byKey = new Map(Object.entries(bound).map(([a, k]) => [k, a]));
}
function save() {
  store.set('settings.keys', ACTIONS.filter(([a]) => bound[a] !== DEFAULT[a]).map(([a]) => `${a}=${bound[a]}`));
  load();
}
load();

/** the key pressed (lower case) → the default key of its action, the key itself if it is fixed or free, '' if it is a default key now given away */
export function translate(key) {
  const a = byKey.get(key);
  if (a) return DEFAULT[a];
  if (FIXED.has(key)) return key;
  const owner = ACTIONS.find(([, , k]) => k === key);
  return owner ? '' : key;
}
export const keyOf = (action) => bound[action];
/** a key as people read it */
export function keyName(k) {
  if (k === ' ') return 'Space';
  if (k === 'shift') return 'Shift';
  return k.length === 1 ? k.toUpperCase() : k[0].toUpperCase() + k.slice(1);
}
/**
 * give an action a key. Returns { ok, text, swapped? }. A key that is fixed is refused; a key that
 * another action has is swapped with it (that action takes this one's old key), and said so.
 */
export function bind(action, key) {
  key = String(key || '').toLowerCase();
  if (DEFAULT[action] === undefined) return { ok: false, text: '' };
  if (!key || FIXED.has(key) || key.length > 12) return { ok: false, text: `Phím ${keyName(key || '?')} giữ việc cố định (đóng bảng, lật trang, chọn số), không gán được` };
  const other = byKey.get(key);
  if (other === action) return { ok: true, text: 'Không đổi gì' };
  const old = bound[action];
  bound[action] = key;
  let text = `${label(action)}: ${keyName(key)}`;
  if (other) { bound[other] = old; text += ` · phím này đang dùng cho "${label(other)}", nên "${label(other)}" chuyển sang ${keyName(old)}`; }
  save();
  return { ok: true, text, swapped: other || '' };
}
export function resetKeys() { bound = { ...DEFAULT }; save(); }
/**
 * The game's words name keys by their defaults ("bấm E", "(Space)", "· E", "W A S D"). Shown to
 * the visitor, they pass through here and name the keys in use now. Unchanged keys: unchanged text.
 */
const KEY_WORD = /(\(|· |\b(?:[Bb]ấm|[Gg]iữ|[Pp]hím|[Nn]út) )(E|Space|Shift|R|N|J|X|B|L|P|H|V|T|K|C|M|G|O|F)(?=[)\s.,;:·"”'’]|$)/g;
export function withKeys(text) {
  const t = String(text);
  if (!ACTIONS.some(([a, , k]) => bound[a] !== k)) return t;
  const byName = new Map(ACTIONS.map(([a, , k]) => [keyName(k), a]));
  return t
    .replace(/\bW A S D\b/g, ['forward', 'left', 'back', 'right'].map((a) => keyName(bound[a])).join(' '))
    .replace(KEY_WORD, (m, pre, name) => { const a = byName.get(name); return pre + (a ? keyName(bound[a]) : name); });
}
export const label = (action) => (ACTIONS.find(([a]) => a === action) || [, action])[1];

/* ---- looking round with the mouse or a finger ---- */
export const look = {
  get speed() { return store.get('settings.look', 1); },
  set speed(v) { store.set('settings.look', Math.min(2.5, Math.max(0.4, Number(v) || 1))); },
  get invert() { return store.get('settings.invertY', false); },
  set invert(v) { store.set('settings.invertY', !!v); },
};
