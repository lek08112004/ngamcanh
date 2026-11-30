// Music for the valley, made in the browser (no recordings, no files).
//
// The violin here is a synthesised one, and is called that in the interface ("violin tổng hợp"):
// a bowed string modelled roughly, not a recording. How it is built:
//  - the string: one oscillator with a fixed harmonic recipe (a sawtooth-like series, each
//    harmonic a little weaker than 1/n, a few odd ones lifted), as a bowed string's spectrum is;
//  - the body: three resonances (around 280 Hz, 480 Hz, 2.9 kHz) and a soft top roll-off, which is
//    what makes a sawtooth sound like wood and not like a synth;
//  - the bow: a little band-passed noise riding on the note, louder in the attack;
//  - vibrato: about 5.6 Hz, a few cents, coming in only after the note has spoken;
//  - legato: one voice; notes in a phrase glide into each other instead of starting over, and the
//    bow pressure dips at a change of note.
// Notes are scheduled on the AudioContext's own clock (a lookahead of about 1.2 s, woken every
// 250 ms by a timer that only decides what to write next); when the tab comes back after being
// hidden, the scheduler starts from "now" instead of playing what it missed.
//
// The tunes are written here, not taken from anyone: short phrases in D major / B minor that
// follow the chord the valley's pad is holding (see audio.js CHORDS), with rests between them.
const midi = (m) => 440 * Math.pow(2, (m - 69) / 12);

// chord tones above the pad's chords (D, Bm, G, A), for the melody to lean on (MIDI numbers)
const CHORD_TONES = [
  [62, 66, 69, 74, 78],     // D:  D F# A D F#
  [59, 62, 66, 71, 74],     // Bm: B D F# B D
  [62, 67, 71, 74, 79],     // G:  D G B D G
  [61, 64, 69, 73, 76],     // A:  C# E A C# E
];
const SCALE = [59, 61, 62, 64, 66, 67, 69, 71, 73, 74, 76, 78, 79];   // D major, B3..G5
// phrase shapes: steps in the scale from a chord tone, with lengths in beats (written for this valley)
const SHAPES = [
  [[0, 2], [1, 1], [2, 1], [1, 3]],
  [[0, 1.5], [-1, 0.5], [-2, 1], [0, 3]],
  [[2, 1], [1, 1], [0, 1], [-1, 1], [0, 4]],
  [[0, 3], [2, 1], [4, 2], [2, 2]],
  [[0, 1], [1, 1], [2, 2], [3, 1], [2, 1], [1, 2]],
  [[4, 2], [3, 1], [2, 1], [1, 2], [0, 2]],
];

/** the harmonic recipe of the string (real and imaginary parts for createPeriodicWave) */
function stringWave(ctx) {
  const N = 40, re = new Float32Array(N + 1), im = new Float32Array(N + 1);
  for (let n = 1; n <= N; n++) {
    let a = 1 / Math.pow(n, 1.08);
    if (n % 2 === 1 && n > 1 && n < 9) a *= 1.15;     // a little more of the low odd harmonics: reedy, not buzzy
    if (n > 12) a *= Math.exp(-(n - 12) * 0.09);       // the very top falls away
    im[n] = a;
  }
  return ctx.createPeriodicWave(re, im, { disableNormalization: false });
}

/**
 * One synthesised violin (a single voice: it plays one note at a time, like most melody lines).
 * play(m, when, dur, { slur, vel }) writes a note on the context's clock.
 */
export function createViolin(ctx, out, noiseBuffer) {
  const wave = stringWave(ctx);
  const osc = ctx.createOscillator();
  osc.setPeriodicWave(wave);
  osc.frequency.value = midi(69);
  // vibrato: an LFO into detune, whose depth is opened per note
  const vib = ctx.createOscillator(); vib.frequency.value = 5.6;
  const vibDepth = ctx.createGain(); vibDepth.gain.value = 0;
  vib.connect(vibDepth).connect(osc.detune);
  // the body
  const body = [[280, 2.2, 5], [480, 1.6, 4], [2900, 1.2, 4]].map(([f, q, g]) => {
    const p = ctx.createBiquadFilter(); p.type = 'peaking'; p.frequency.value = f; p.Q.value = q; p.gain.value = g; return p;
  });
  const top = ctx.createBiquadFilter(); top.type = 'lowpass'; top.frequency.value = 5200; top.Q.value = 0.5;
  const low = ctx.createBiquadFilter(); low.type = 'highpass'; low.frequency.value = 180; low.Q.value = 0.7;
  const amp = ctx.createGain(); amp.gain.value = 0;
  osc.connect(low);
  let node = low;
  for (const p of body) { node.connect(p); node = p; }
  node.connect(top).connect(amp).connect(out);
  // the bow: noise near the note, a breath under it
  const bow = ctx.createBufferSource(); bow.buffer = noiseBuffer; bow.loop = true;
  const bowBand = ctx.createBiquadFilter(); bowBand.type = 'bandpass'; bowBand.Q.value = 1.4; bowBand.frequency.value = 1800;
  const bowAmp = ctx.createGain(); bowAmp.gain.value = 0;
  bow.connect(bowBand).connect(bowAmp).connect(out);
  osc.start(); vib.start(); bow.start();
  let lastEnd = 0;
  return {
    /** a note: m (MIDI), when (context seconds), dur (seconds); slur: glide from the last note */
    play(m, when, dur, { slur = false, vel = 1 } = {}) {
      const f = midi(m), g = amp.gain, bg = bowAmp.gain, peak = 0.16 * vel;
      if (slur && when - lastEnd < 0.05) {
        osc.frequency.setTargetAtTime(f, when, 0.035);          // a finger slides
        g.setTargetAtTime(peak * 0.78, when, 0.03);              // the bow eases at the change
        g.setTargetAtTime(peak, when + 0.08, 0.12);
      } else {
        osc.frequency.setValueAtTime(f, when);
        g.cancelScheduledValues(when);
        g.setValueAtTime(0.0001, when);
        g.linearRampToValueAtTime(peak * 0.55, when + 0.06);     // the bow catches the string
        g.setTargetAtTime(peak, when + 0.06, 0.16);              // then the note blooms
        bg.cancelScheduledValues(when);
        bg.setValueAtTime(0, when);
        bg.linearRampToValueAtTime(0.012 * vel, when + 0.04);
        bg.setTargetAtTime(0.0035 * vel, when + 0.1, 0.2);
      }
      bowBand.frequency.setTargetAtTime(Math.min(4000, f * 3), when, 0.05);
      // vibrato comes in after the note has spoken, and grows a little
      vibDepth.gain.setTargetAtTime(0, when, 0.03);
      vibDepth.gain.setTargetAtTime(dur > 0.7 ? 14 : 6, when + Math.min(0.35, dur * 0.4), 0.25);
      const end = when + dur;
      lastEnd = end;
      return end;
    },
    /** let the last note go (the bow lifts) */
    release(when, len = 0.45) {
      amp.gain.setTargetAtTime(0, when, len / 3);
      bowAmp.gain.setTargetAtTime(0, when, len / 4);
      vibDepth.gain.setTargetAtTime(0, when, 0.2);
    },
    /** silence at once (mute, a change of mode) */
    hush() {
      const t = ctx.currentTime;
      for (const p of [amp.gain, bowAmp.gain]) { p.cancelScheduledValues(t); p.setTargetAtTime(0, t, 0.05); }
      lastEnd = 0;
    },
    stop() { try { osc.stop(); vib.stop(); bow.stop(); } catch (e) { /* already stopped */ } },
  };
}

/**
 * Writes phrases for the violin ahead of time, on the context's clock. chordNow() says which of
 * the four chords the pad is on (it follows the pad when the pad plays; alone, it keeps its own).
 */
export function createDirector(ctx, violin, { chordNow, seed = 7 } = {}) {
  let s = seed;
  const rnd = () => { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; };
  const BEAT = 60 / 62;                // a slow walk
  let next = 0, playing = false, timer = 0, ownChord = 0, phrases = 0;
  const nearest = (m) => SCALE.reduce((a, b) => (Math.abs(b - m) < Math.abs(a - m) ? b : a), SCALE[0]);
  function phrase(start) {
    const c = chordNow ? chordNow() : null;       // the pad's chord, or none (then the violin keeps its own)
    const chord = c === null || c === undefined ? ownChord : c;
    const tones = CHORD_TONES[chord % 4];
    const shape = SHAPES[Math.floor(rnd() * SHAPES.length)];
    let base = SCALE.indexOf(nearest(tones[1 + Math.floor(rnd() * 3)]));
    let t = start, first = true;
    for (const [step, beats] of shape) {
      const idx = Math.max(0, Math.min(SCALE.length - 1, base + step));
      const dur = beats * BEAT * (0.92 + rnd() * 0.16);
      violin.play(SCALE[idx], t, dur, { slur: !first, vel: 0.85 + rnd() * 0.25 });
      t += dur; first = false;
    }
    violin.release(t);
    phrases++;
    if ((c === null || c === undefined) && phrases % 2 === 0) ownChord = (ownChord + 1 + (rnd() < 0.25 ? 1 : 0)) % 4;
    return t + BEAT * (3 + rnd() * 7);   // a rest between phrases
  }
  function tick() {
    timer = 0;
    if (!playing) return;
    if (ctx.state === 'running') {
      const now = ctx.currentTime;
      if (next < now) next = now + 0.25;                   // back from a hidden tab: start from now, no backlog
      while (next < now + 1.2) next = phrase(next);
    }
    timer = setTimeout(tick, 250);
  }
  return {
    start() { if (playing) return; playing = true; next = ctx.currentTime + 1.5; tick(); },
    stop() { playing = false; clearTimeout(timer); timer = 0; violin.hush(); next = 0; },
    get playing() { return playing; },
    get phrases() { return phrases; },
    /** (tests) write `n` phrases from `at`, return the end time */
    write(at, n) { let t = at; for (let i = 0; i < n; i++) t = phrase(t); return t; },
  };
}

/** what the music menu offers; the labels say what each really is */
export const MUSIC_MODES = [
  ['violin', 'Violin tổng hợp (mộc)', 'Một cây violin dựng bằng tổng hợp âm thanh, không phải bản thu. Có khoảng lặng giữa các câu.'],
  ['blend', 'Violin tổng hợp + nền dịu', 'Violin tổng hợp trên nền pad và chuông nhỏ của thung lũng.'],
  ['ambient', 'Nền dịu (synth và chuông)', 'Hợp âm pad tổng hợp và tiếng chuông lác đác, như trước đây.'],
  ['nature', 'Chỉ thiên nhiên (tắt nhạc)', 'Không nhạc: chỉ gió, suối, lửa, chim.'],
];
