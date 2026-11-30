// The weather: one state for the whole valley, read by the light (main.js applyDay), the sky
// (uOvercast), the rain and the snow (round the walker), the sound (rain on audio.js's nature bus,
// muffled indoors and in the tent by the shelter filter) and the interface. No renderer code here.
//
// Kinds: clear, cloudy, fog, rain, snow. Each lasts at least MIN seconds (four to nine minutes of
// play), then the next is drawn by the season's odds; the change itself eases over about forty
// seconds. In winter rain falls as snow, outside winter snow becomes rain. "Luôn quang đãng"
// (settings.weather = 'clear') keeps the sky clear. In a shared room the host's kind is followed.
// Nothing here can harm anything: no cold, no wet clothes, nowhere you must shelter.
export const KINDS = {
  clear: { name: 'Quang đãng', cloud: 0, fog: 0, rain: 0, snow: 0 },
  cloudy: { name: 'Nhiều mây', cloud: 0.85, fog: 0.08, rain: 0, snow: 0 },
  fog: { name: 'Sương mù', cloud: 0.45, fog: 1, rain: 0, snow: 0 },
  rain: { name: 'Mưa nhẹ', cloud: 1, fog: 0.3, rain: 1, snow: 0 },
  snow: { name: 'Tuyết rơi', cloud: 0.9, fog: 0.25, rain: 0, snow: 1 },
};
// the odds by season (spring, summer, autumn, winter)
const ODDS = [
  { clear: 0.45, cloudy: 0.25, fog: 0.1, rain: 0.2 },
  { clear: 0.6, cloudy: 0.2, fog: 0.05, rain: 0.15 },
  { clear: 0.35, cloudy: 0.25, fog: 0.2, rain: 0.2 },
  { clear: 0.35, cloudy: 0.25, fog: 0.1, snow: 0.3 },
];
const MIN = 240, SPREAD = 300, BLEND = 40;

export class Weather {
  constructor({ seed = Date.now() } = {}) {
    this.kind = 'clear';
    this.left = MIN;                    // seconds before the next draw
    this.mode = 'auto';                 // 'auto' | 'clear'
    this.follow = '';                   // a room's host says the kind ('' = our own)
    this.cloud = 0; this.fog = 0; this.rain = 0; this.snow = 0;
    this._s = (seed >>> 0) || 1;
    this.onChange = () => {};
  }
  _rnd() { this._s = (this._s * 16807) % 2147483647; return (this._s - 1) / 2147483646; }
  /** which kind fits a season (rain and snow swap with it) */
  static fit(kind, season) { return season === 3 && kind === 'rain' ? 'snow' : season !== 3 && kind === 'snow' ? 'rain' : kind; }
  /** what the sky is doing now, for the interface */
  get name() { return KINDS[this.kind].name; }
  /** choose a kind now (tests, the host's word); its own timer starts again */
  set(kind, season) {
    const k = Weather.fit(KINDS[kind] ? kind : 'clear', season);
    if (k !== this.kind) { this.kind = k; this.onChange(k); }
    this.left = MIN + this._rnd() * SPREAD;
  }
  /** jump to the kind's values at once, no blend (a pinned test weather, a screenshot) */
  snap() { Object.assign(this, { cloud: KINDS[this.kind].cloud, fog: KINDS[this.kind].fog, rain: KINDS[this.kind].rain, snow: KINDS[this.kind].snow }); }
  /**
   * dt in seconds of play; season 0..3. `still`: time is not passing for the valley (the clock
   * held), so the weather holds as well. Values ease toward the kind's at a rate of 1/BLEND a second.
   */
  update(dt, season, still = false) {
    let kind = this.mode === 'clear' ? 'clear' : this.follow ? Weather.fit(this.follow, season) : Weather.fit(this.kind, season);
    if (this.mode !== 'clear' && !this.follow && !still) {
      this.left -= dt;
      if (this.left <= 0) {
        const odds = ODDS[season] || ODDS[0];
        let r = this._rnd(), pick = 'clear';
        for (const [k, p] of Object.entries(odds)) { if (r < p) { pick = k; break; } r -= p; }
        this.set(pick, season);
        kind = this.kind;
      }
    }
    if (kind !== this.kind && (this.mode === 'clear' || this.follow)) { this.kind = kind; this.onChange(kind); }
    const T = KINDS[kind], step = Math.min(1, dt / BLEND);
    for (const f of ['cloud', 'fog', 'rain', 'snow']) this[f] += Math.max(-step, Math.min(step, T[f] - this[f]));
  }
}
