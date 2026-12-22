// The sounds of the cloud sea, made on the spot: the wind by speed, the hull's hiss in a carve, bells
// for lamps and rings, and music that grows with the region: each has its own scale, and the more of
// its lamps burn, the more voices join (a drone, a plucked string, a second string, a high bell).
// Its own bus, so its level never moves the valley's.
const hz = (m) => 440 * Math.pow(2, (m - 69) / 12);
const MODES = { mist: [50, [0, 2, 4, 7, 9]], bells: [55, [0, 2, 5, 7, 9]], pillars: [45, [0, 3, 5, 7, 10]],
  mirror: [52, [0, 2, 3, 7, 8]], whirl: [43, [0, 2, 3, 7, 10]], aurora: [48, [0, 2, 4, 7, 11]],
  last: [50, [0, 2, 4, 7, 9]] };

export function createSound(audio) {
  let bus = null, wind = null, hiss = null, drone = null, timer = 0, beat = 0, walk = 5, mode = MODES.mist, share = 0, vol = 0.8, on = true;
  const level = () => (on ? vol * vol : 0);
  function start() {
    audio.init();
    const c = audio.ctx;
    if (!c || bus) return;
    bus = c.createGain();
    bus.gain.value = 0;
    bus.connect(audio.master);
    bus.gain.setTargetAtTime(level(), c.currentTime, 0.8);
    const n = c.createBufferSource();
    n.buffer = audio.noise || audio._pinkNoise(4);
    n.loop = true;
    const band = (type, f, q) => {
      const b = c.createBiquadFilter(), g = c.createGain();
      b.type = type;
      b.frequency.value = f;
      b.Q.value = q;
      g.gain.value = 0;
      n.connect(b).connect(g).connect(bus);
      return { f: b.frequency, g: g.gain };
    };
    wind = band('bandpass', 420, 0.7);
    hiss = band('highpass', 2600, 0.4);
    n.start();
    const g = c.createGain(), lp = c.createBiquadFilter();
    g.gain.value = 0;
    lp.type = 'lowpass';
    lp.frequency.value = 520;
    lp.connect(g).connect(bus);
    const voices = [0, 7, 12.06].map((iv, i) => {
      const o = c.createOscillator(), v = c.createGain();
      o.type = i === 1 ? 'triangle' : 'sawtooth';
      v.gain.value = [0.5, 0.35, 0.16][i];
      o.connect(v).connect(lp);
      o.start();
      return [o, iv];
    });
    drone = { g: g.gain, voices };
    tune();
    timer = setInterval(play, 200);
    drone.next = c.currentTime + 0.6;
    drone.all = [n, ...voices.map((v) => v[0])];
  }
  function tune() { if (drone) for (const [o, iv] of drone.voices) o.frequency.setTargetAtTime(hz(mode[0] - 12 + iv), audio.ctx.currentTime, 1.2); }
  function pluck(m, t, v, dur = 2.6) {                // a plucked string: a bright start that turns round
    const c = audio.ctx, o = c.createOscillator(), o2 = c.createOscillator(), f = c.createBiquadFilter(), g = c.createGain();
    o.type = 'triangle';
    o2.type = 'sawtooth';
    o.frequency.value = hz(m);
    o2.frequency.value = hz(m) * 1.002;
    f.type = 'lowpass';
    f.frequency.setValueAtTime(hz(m) * 7, t);
    f.frequency.exponentialRampToValueAtTime(hz(m) * 1.6, t + 0.5);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(v, t + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(f);
    o2.connect(f);
    f.connect(g).connect(bus);
    if (audio.reverb)
      g.connect(audio.reverb);
    o.start(t);
    o2.start(t);
    o.stop(t + dur + 0.1);
    o2.stop(t + dur + 0.1);
  }
  const note = (i) => mode[0] + 12 + mode[1][((i % 5) + 5) % 5] + 12 * Math.floor(i / 5);
  function play() {
    const c = audio.ctx;
    if (!bus || c.state !== 'running') return;
    if (drone.next < c.currentTime) drone.next = c.currentTime + 0.1;
    while (drone.next < c.currentTime + 0.5) {
      const t = drone.next, b = beat++ % 16, sing = (Math.floor(beat / 32) % 4) !== 3;                   // now and then the tune rests
      if (sing && (b % 2 === 0 ? Math.random() < 0.72 : Math.random() < 0.16 + 0.35 * share)) {
        walk = Math.min(11, Math.max(0, walk + [-2, -1, -1, 1, 1, 2][Math.random() * 6 | 0]));
        pluck(note(walk), t + Math.random() * 0.012, 0.045 + (b % 8 === 0 ? 0.02 : 0));
      }
      if (share > 0.3 && b % 8 === 0) pluck(note(b === 0 ? 0 : 3) - 12, t, 0.06, 3.6);
      if (share > 0.6 && b % 16 === 6) audio._bell(hz(note(walk + 5)), t, 0.03, 3.4, bus);
      drone.next += 0.46;
    }
  }
  return {
    start,
    region(id, k) {
      mode = MODES[id] || MODES.mist;
      share = k;
      tune();
    }, share(k) { share = k; },
    volume(v, o = on) {
      vol = v;
      on = o;
      if (bus) bus.gain.setTargetAtTime(level(), audio.ctx.currentTime, 0.1);
    },
    /** every frame: speed 0..1, carving 0..1, in the air */
    move(speed, carve, air) {
      if (!bus)
        return;
      const t = audio.ctx.currentTime;
      wind.g.setTargetAtTime(0.10 + 0.34 * speed * speed + (air ? 0.12 : 0), t, 0.25);
      wind.f.setTargetAtTime(300 + 700 * speed + (air ? 240 : 0), t, 0.25);
      hiss.g.setTargetAtTime((air ? 0 : 0.014 * speed) + 0.07 * carve, t, 0.12);
      drone.g.setTargetAtTime(0.022 + 0.030 * share, t, 1.5);
    },
    cue(kind, i = 0) {
      if (!bus) return;
      const t = audio.ctx.currentTime + 0.01, B = (m, d, v, l) => audio._bell(hz(m), t + d, v, l, bus);
      if (kind === 'lamp') {
        B(note(i % 8), 0, 0.15, 3.6);
        B(note(i % 8) + 12, 0.07, 0.05, 2.6);
      } else if (kind === 'link') B(note(5 + i), 0.18 + i * 0.12, 0.08, 2.4);
      else if (kind === 'ring') [0, 2, 4, 5, 7].forEach((k, j) => B(note(k + 2), j * 0.1, 0.10, 3.6)); else if (kind === 'great') [0, 2, 3, 5, 7, 8, 10].forEach((k, j) => B(note(k), j * 0.16, 0.14, 5.5));
      else if (kind === 'bell') {
        B(note(1), 0, 0.17, 5);
        B(note(1) + 7.02, 0.01, 0.06, 3.4);
      } else if (kind === 'take') {
        B(note(6), 0, 0.09, 1.8);
        B(note(8), 0.09, 0.08, 2.0);
      } else if (kind === 'mote') B(note(7 + i % 4), 0, 0.03, 1.0);
      else if (kind === 'out') B(note(0) - 12, 0, 0.07, 1.4); else if (kind === 'page') {
        pluck(note(4), t, 0.08);
        pluck(note(7), t + 0.16, 0.07);
      }
    },
    stop() {
      if (!bus)
        return;
      clearInterval(timer);
      const b = bus, all = drone.all, c = audio.ctx;
      b.gain.setTargetAtTime(0, c.currentTime, 0.25);
      setTimeout(() => {
        for (const n of all)
          n.stop();
        b.disconnect();
      }, 1500);
      bus = wind = hiss = drone = null;
    },
  };
}
