// The director: plays a film (films.js) with the valley as its stage. It owns the camera while a
// film runs, cuts and dissolves between shots, draws the frame (black bars to 2.39:1, the lines,
// the title), and can record what it shows into a video file, on this device only.
//
// It knows nothing of main.js: the stage it is given (js/app/screening.js) sets the hour, the
// weather and the rest, and puts everything back afterwards.
//
//   dissolve  the last picture of a shot is copied onto a 2D canvas over the scene in the same task
//             as it was drawn (later the WebGL buffer is blank), then fades while the next shot
//             already runs under it. It also hides the first frames, when the light settles.
//   recording the same picture is composed again on a hidden 2D canvas (scene, dissolve, lines),
//             whose stream goes to MediaRecorder with the valley's own sound.
import * as THREE from 'three';

const RATIO = 2.39, DISSOLVE = 1.3, HOLD = 0.12, FADE = 1.1, TITLE = 4.2, END = 4.6;
const lerp = (a, b, t) => a + (b - a) * t;
const at = (v, t) => (Array.isArray(v) ? lerp(v[0], v[1], t) : v);
const smooth = (t) => t * t * (3 - 2 * t);
// mostly an even glide, a little slower where it starts and ends (a dolly has weight)
const glide = (t) => lerp(t, smooth(t), 0.45);
const _look = new THREE.Vector3(), _pos = new THREE.Vector3(), _dir = new THREE.Vector3();

const curveOf = (pts, ground) => {
  const v = pts.map(([x, h, z]) => new THREE.Vector3(x, ground(x, z) + h, z));
  if (v.length === 1) return { at: (t, out) => out.copy(v[0]) };
  const c = new THREE.CatmullRomCurve3(v, false, 'centripetal');
  return { at: (t, out) => c.getPointAt(Math.min(1, Math.max(0, t)), out) };
};

/** can this browser record a canvas with sound? the type to use, or '' */
export function videoType() {
  if (typeof MediaRecorder === 'undefined' || !HTMLCanvasElement.prototype.captureStream) return '';
  return ['video/mp4;codecs=avc1.42E01E,mp4a.40.2', 'video/webm;codecs=vp9,opus', 'video/webm;codecs=vp8,opus', 'video/webm'].find((t) => MediaRecorder.isTypeSupported(t)) || '';
}

/**
 * stage: { canvas, camera, ground(x, z), clear(x, z, r) is nothing solid there, animal(id) → { x, y, z, heading }, mark(id, [x, z, heading, pose]),
 *          set(shot, t, cut) the hour and the sky for this moment, focus(metres, back), baseFov(), reduced,
 *          sound() → an audio MediaStream or null, onEnd(film, finished) }
 */
export function createCinema(stage) {
  const root = document.createElement('div');
  root.className = 'cine hidden';
  root.tabIndex = -1;
  root.setAttribute('role', 'dialog');
  root.setAttribute('aria-label', 'Phim ngắn');
  root.innerHTML = `<canvas class="cine-still" aria-hidden="true"></canvas><i class="cine-black"></i><i class="cine-bar top"></i><i class="cine-bar low"></i>
    <div class="cine-title" aria-live="polite"><h2></h2><p></p></div><p class="cine-say" aria-live="polite"></p>
    <div class="cine-tools"><span class="cine-rec hidden">Đang quay</span><button type="button" data-do="pause" class="chip">Tạm dừng</button><button type="button" data-do="next" class="chip">Cảnh sau</button><button type="button" data-do="close" class="chip">Thoát</button></div>`;
  document.body.appendChild(root);
  const q = (s) => root.querySelector(s);
  const still = q('.cine-still'), black = q('.cine-black'), say = q('.cine-say'), title = q('.cine-title'), tools = q('.cine-tools');
  const s2d = still.getContext('2d');

  const c = { active: false, film: null, i: 0, t: 0, age: 0, paused: false };
  let shot = null, path = null, look = null, stillA = 0, blackA = 1, ending = false, endAt = 0, cutNow = true, toolsAt = 0, rec = null, orbit = null;

  /* ---------------------------------------------------------------- shots */
  /** an animal's portrait starts from the side with nothing in the way, near its face if it can */
  function frameAnimal(sh) {
    if (sh.mark) stage.mark(sh.animal, sh.mark);
    const a = stage.animal(sh.animal);
    if (sh.mark) [a.x, a.z] = sh.mark;
    let best = a.heading + 0.6, score = -1;
    for (let k = 0; k < 16; k++) {
      const off = ((k % 2 ? 1 : -1) * Math.ceil(k / 2) * Math.PI) / 8 + 0.5, ang = a.heading + off;
      let free = 0;
      for (const d of [0.45, 0.75, 1, 1.25]) if (stage.clear(a.x + Math.sin(ang) * sh.r * d, a.z + Math.cos(ang) * sh.r * d, 0.25)) free++;
      const v = free * 2 - Math.abs(off) * 0.8;
      if (v > score) { score = v; best = ang; }
    }
    orbit = { ang: best, x: a.x, y: a.y, z: a.z };
  }
  function load(i) {
    c.i = i; c.t = 0; shot = c.film.shots[i]; cutNow = true;
    if (shot.animal) frameAnimal(shot);
    else { path = curveOf(shot.path, stage.ground); look = curveOf(shot.look, stage.ground); }
    say.textContent = shot.say || '';
    say.classList.remove('on');
  }
  function pose(dt) {
    const cam = stage.camera, u = stage.reduced ? (shot.land ? 1 : 0.5) : shot.land ? smooth(Math.min(1, c.t / shot.dur)) : glide(Math.min(1, c.t / shot.dur));
    if (shot.animal) {
      const a = stage.animal(shot.animal), k = c.t < 0.15 ? 1 : 1 - Math.exp(-dt * 2.2);   // (its head is where it was put from the next frame on)
      orbit.x += (a.x - orbit.x) * k; orbit.y += (a.y - orbit.y) * k; orbit.z += (a.z - orbit.z) * k;
      const ang = orbit.ang + ((u - 0.5) * shot.arc * Math.PI) / 180;
      _look.set(orbit.x, orbit.y, orbit.z);
      _pos.set(orbit.x + Math.sin(ang) * shot.r, 0, orbit.z + Math.cos(ang) * shot.r);
      _pos.y = Math.max(stage.ground(_pos.x, _pos.z) + shot.h, _look.y - 0.15);
    } else {
      const [p0, p1] = shot.part || [0, 1];
      path.at(lerp(p0, p1, shot.part ? c.t / shot.dur : u), _pos);
      look.at(u, _look);
      _pos.y = Math.max(_pos.y, stage.ground(_pos.x, _pos.z) + 0.25);
    }
    cam.position.copy(_pos);
    _dir.copy(_look).sub(_pos);
    const flat = Math.hypot(_dir.x, _dir.z), hand = stage.reduced || shot.land ? 0 : 0.0016;
    cam.rotation.set(Math.atan2(_dir.y, flat) + Math.sin(c.age * 0.9) * hand, Math.atan2(-_dir.x, -_dir.z) + Math.sin(c.age * 0.67 + 1) * hand, Math.sin(c.age * 0.5) * hand * 0.6);
    // the lens is given for a wide screen; an upright one gets the same widening the valley's own view has
    const fov = shot.land ? at(shot.fov, u) : Math.min(100, at(shot.fov, u) * stage.baseFov() / 50);
    if (Math.abs(cam.fov - fov) > 0.002) { cam.fov = fov; cam.updateProjectionMatrix(); }
    cam.updateMatrixWorld();
    const near = shot.animal ? _look.distanceTo(_pos) - 0.12 : at(shot.focus, u);
    stage.focus(near, near ? shot.back || 0 : 0);
    stage.set(shot, u, cutNow);
    cutNow = false;
  }

  /* -------------------------------------------------------------- the frame */
  /** the bars' height for this window: to 2.39:1 on a wide screen, a thin mat on an upright one */
  const barOf = (w, h) => (w / h < 1.2 ? h * 0.07 : Math.max(h * 0.06, (h - w / RATIO) / 2));
  function layout() { root.style.setProperty('--bar', `${Math.round(barOf(innerWidth, innerHeight))}px`); }
  function grab() {
    const w = Math.min(1600, stage.canvas.width), h = Math.round(w * stage.canvas.height / stage.canvas.width);
    if (still.width !== w || still.height !== h) { still.width = w; still.height = h; }
    s2d.drawImage(stage.canvas, 0, 0, w, h);
    stillA = 1 + HOLD / DISSOLVE;
  }
  const titleOn = (big, small) => { q('.cine-title h2').textContent = big; q('.cine-title p').textContent = small || ''; title.classList.add('on'); };

  /* -------------------------------------------------------------- recording */
  function record() {
    const type = videoType();
    if (!type) return false;
    const w = innerWidth / innerHeight < 1.2 ? 720 : 1280, tall = innerWidth / innerHeight < 1.2;
    const cv = document.createElement('canvas');
    cv.width = w; cv.height = 2 * Math.round((tall ? w * (innerHeight / innerWidth) * 0.86 : w / RATIO) / 2);
    const stream = cv.captureStream(30), sound = stage.sound();
    if (sound) for (const tr of sound.getAudioTracks()) stream.addTrack(tr);
    const chunks = [];
    const mr = new MediaRecorder(stream, { mimeType: type, videoBitsPerSecond: 9e6 });
    mr.ondataavailable = (e) => { if (e.data.size) chunks.push(e.data); };
    rec = { cv, g: cv.getContext('2d'), mr, chunks, type, keep: false, name: c.film.id };
    mr.onstop = ((r) => () => {
      r.mr.stream.getTracks().forEach((tr) => tr.stop());
      if (!r.keep || !chunks.length) return;
      const a = document.createElement('a');
      a.href = URL.createObjectURL(new Blob(chunks, { type }));
      a.download = `aurora-vale-${r.name}.${type.includes('mp4') ? 'mp4' : 'webm'}`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 60000);
    })(rec);
    mr.start(1000);
    return true;
  }
  function compose() {
    const { cv, g } = rec, W = stage.canvas.width, H = stage.canvas.height;
    const sh = Math.min(H, W * cv.height / cv.width), sy = (H - sh) / 2;
    g.globalAlpha = 1;
    g.drawImage(stage.canvas, 0, sy, W, sh, 0, 0, cv.width, cv.height);
    if (stillA > 0) { g.globalAlpha = Math.min(1, stillA); g.drawImage(still, 0, sy * still.height / H, still.width, sh * still.height / H, 0, 0, cv.width, cv.height); }
    if (blackA > 0) { g.globalAlpha = Math.min(1, blackA); g.fillStyle = '#04060c'; g.fillRect(0, 0, cv.width, cv.height); }
    g.textAlign = 'center'; g.fillStyle = '#f6eedd'; g.shadowColor = 'rgba(8,8,18,0.9)'; g.shadowBlur = 10;
    const face = getComputedStyle(root).fontFamily, u = cv.width / 1280;
    const line = (el, size, y) => { const o = Number(getComputedStyle(el.closest('.cine-title') || el).opacity); if (o > 0.01 && el.textContent) { g.globalAlpha = o; g.font = `${Math.round(size * Math.max(1, u * 1.2))}px ${face}`; g.fillText(el.textContent, cv.width / 2, y, cv.width * 0.92); } };
    line(q('.cine-title h2'), 54, cv.height * 0.5);
    line(q('.cine-title p'), 24, cv.height * 0.5 + 44 * Math.max(1, u));
    const o = Number(getComputedStyle(say).opacity);
    if (o > 0.01) { const fall = g.createLinearGradient(0, cv.height - 110, 0, cv.height); fall.addColorStop(0, 'rgba(8,9,20,0)'); fall.addColorStop(1, 'rgba(8,9,20,0.62)'); g.globalAlpha = o; g.fillStyle = fall; g.fillRect(0, cv.height - 110, cv.width, 110); g.fillStyle = '#f6eedd'; }
    line(say, 23, cv.height - 30);
    g.shadowBlur = 0; g.globalAlpha = 1;
  }

  /* ---------------------------------------------------------------- running */
  c.open = (film, { video = false } = {}) => {
    Object.assign(c, { active: true, film, age: 0, paused: false });
    ending = false; blackA = 1; stillA = 0;
    root.classList.remove('hidden'); root.classList.toggle('quiet', !!film.quiet);
    q('[data-do="next"]').classList.toggle('hidden', film.shots.length < 2);
    q('[data-do="pause"]').textContent = 'Tạm dừng';
    layout(); load(0);
    titleOn(...film.card);
    showTools();
    root.focus({ preventScroll: true });                       // (not a button: Space is for holding the film)
    const recording = video && record();
    q('.cine-rec').classList.toggle('hidden', !recording);
    q('[data-do="pause"]').classList.toggle('hidden', !!recording);
    return recording || !video;
  };
  c.close = (finished = false) => {
    if (!c.active) return;
    c.active = false;
    if (rec) { rec.keep = finished; if (rec.mr.state !== 'inactive') rec.mr.stop(); rec = null; }
    root.classList.add('hidden'); title.classList.remove('on'); say.classList.remove('on');
    s2d.clearRect(0, 0, still.width, still.height);
    stage.onEnd(c.film, finished);
  };
  c.next = () => { if (c.active && !ending) c.t = Math.max(c.t, shot.dur); };
  /** before the valley's light is worked out: the camera and the hour of this frame */
  c.direct = (dt) => {
    const step = c.paused ? 0 : dt;
    c.t += step; c.age += step;
    pose(step);
    if (c.age > TITLE && !ending) title.classList.remove('on');
    say.classList.toggle('on', !ending && !!shot.say && c.t > (c.i ? 1.1 : TITLE) && c.t < shot.dur - 0.5);
    stillA = Math.max(0, stillA - step / DISSOLVE);
    blackA = ending ? Math.min(1, blackA + step / FADE) : Math.max(0, blackA - step / (FADE * 1.6));
    still.style.opacity = Math.min(1, smooth(Math.min(1, stillA))).toFixed(3);
    black.style.opacity = blackA.toFixed(3);
    if (performance.now() - toolsAt > 2600 && !c.paused) root.classList.remove('awake');
  };
  /** after the picture is drawn, in the same task: cut if the shot is over, and record */
  c.after = () => {
    if (rec) compose();
    if (c.paused) return;
    if (ending) { if (c.age - endAt > END) c.close(true); return; }
    if (c.t < shot.dur) return;
    if (c.i + 1 < c.film.shots.length) {
      if (c.film.shots[c.i + 1].cut !== 'hard') grab();
      load(c.i + 1);
    } else if (c.film.quiet) c.close(true);
    else { ending = true; endAt = c.age; titleOn(c.film.end); }
  };

  function showTools() { toolsAt = performance.now(); root.classList.add('awake'); }
  function pause() {
    if (rec || c.film.quiet) return;
    c.paused = !c.paused;
    q('[data-do="pause"]').textContent = c.paused ? 'Xem tiếp' : 'Tạm dừng';
    showTools();
  }
  const act = { pause, next: () => c.next(), close: () => c.close() };
  tools.addEventListener('click', (e) => { const b = e.target.closest('button'); if (b) act[b.dataset.do](); });
  root.addEventListener('pointermove', showTools);
  root.addEventListener('pointerdown', (e) => { if (c.film.quiet) c.close(); else if (!tools.contains(e.target)) showTools(); });
  addEventListener('resize', layout);
  /** every key belongs to the film while it runs */
  c.key = (e) => {
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    if (c.film.quiet) { c.close(); return; }                 // the opening gives way to any key
    if (e.key === 'Tab') { showTools(); const l = [...tools.querySelectorAll('button:not(.hidden)')], k = l.indexOf(document.activeElement); e.preventDefault(); l[(k + (e.shiftKey ? l.length - 1 : 1)) % l.length].focus(); return; }
    if (e.key === 'Escape') { c.close(); return; }
    if (e.key === 'ArrowRight') { c.next(); return; }
    if (e.key === ' ' && !tools.querySelector(':focus-visible')) { e.preventDefault(); root.focus({ preventScroll: true }); if (!e.repeat) pause(); }
    showTools();
  };
  c.recording = () => !!rec;
  return c;
}
