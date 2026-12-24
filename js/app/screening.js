// Showing a film (js/cinema/): what the valley has to do for it. The visitor is put down where they
// stand, the clock, the weather, the aurora and the fire are lent to the director, and all of it is
// given back exactly as it was. Nothing of a film reaches the save except "you have seen it".
// The director is fetched when it is first needed, not with the page.
import * as THREE from 'three';
import { FILMS, opening } from '../cinema/films.js';

export function createScreening(ctx) {
  const { canvas, camera, camBase, camTarget, view, walker, clock, weather, mood, fire, audio, store, terrainH, groundAt, blocks, corgi, cat, onCut, stepOut, toast, resetFrameClock, reduced } = ctx;
  let cinema = null, kept = null, coming = false, opener = null, focus = 0, back = 0;
  const _v = new THREE.Vector3();

  const stage = {
    canvas, camera, reduced,
    ground: groundAt,
    clear: (x, z, r) => blocks.every(([bx, bz, br]) => Math.hypot(x - bx, z - bz) > br + r),
    animal(id) {
      const a = id === 'cat' ? cat : corgi;
      a.headPos(_v);
      return { x: _v.x, y: _v.y, z: _v.z, heading: a.heading };
    },
    /** put an animal on its mark for a shot, before the camera chooses its side */
    mark(id, [x, z, heading, pose]) {
      const a = id === 'cat' ? cat : corgi;
      if (id === 'cat') cat.inside = false;
      a.place(x, z, heading, pose, 99); a.hold(pose);
    },
    baseFov: ctx.baseFov,
    set(shot, u, cut) {
      const hour = Array.isArray(shot.hour) ? shot.hour[0] + (shot.hour[1] - shot.hour[0]) * u : shot.hour;
      if (hour !== undefined) { clock.hour = hour; clock.read(); }
      if (cut) {
        const si = shot.season ?? kept.season;
        clock.seasonIndex = si; for (let i = 0; i < 4; i++) clock.weights[i] = i === si ? 1 : 0;
        if (shot.sky) { weather.set(shot.sky, si); weather.snap(); weather.left = 1e9; }
        if (shot.mood !== undefined) mood.index = shot.mood;
        onCut();
      }
      if (shot.fire !== undefined) fire.level = shot.fire;
      // the valley near the camera (moving shadows, the river's sound, the light on what stands there)
      camBase.copy(camera.position); camTarget.copy(camBase);
      view.yaw = view.yawT = -camera.rotation.y * 180 / Math.PI; view.pitch = view.pitchT = camera.rotation.x * 180 / Math.PI; view.fov = view.fovT = camera.fov;
    },
    focus(metres, soft) { focus = metres || 0; back = soft; },
    sound: () => audio.videoTap(),
    onEnd(film, finished) {
      audio.videoEnd();
      const k = kept; kept = null;
      Object.assign(clock, { hour: k.hour, auto: k.auto, seasonIndex: k.season, target: null });
      clock.weights.splice(0, 4, ...k.weights); clock.read();
      weather.onChange = k.onChange; Object.assign(weather, k.weather);
      Object.assign(mood, k.mood); fire.level = k.fire;
      camBase.copy(k.at); camTarget.copy(k.at); Object.assign(view, k.view); Object.assign(walker, k.walker);
      camera.rotation.z = 0;
      cat.inside = k.cat.inside;
      if (film.shots.some((s) => s.mark)) { cat.place(k.cat.x, k.cat.z, k.cat.heading, 'sit', 4, k.cat.perch); cat.free(); corgi.place(k.dog.x, k.dog.z, k.dog.heading); corgi.free(); }
      document.body.classList.remove('cinema');
      onCut(); resetFrameClock();
      if (opener && opener.isConnected) { try { opener.focus({ preventScroll: true }); } catch (e) { /* ignore */ } }
      if (finished && !film.quiet && !store.get('me.firsts', []).includes('film')) store.set('me.firsts', [...store.get('me.firsts', []), 'film']);
      if (k.then) k.then();
    },
  };

  const ready = async () => { if (!cinema) { const m = await import('../cinema/cinema.js'); cinema = cinema || m.createCinema(stage); } };

  async function run(pick, video, then) {
    if (coming || (cinema && cinema.active)) return;
    coming = true; opener = document.activeElement;
    try {
      await ready();
      const film = pick();
      stepOut();
      kept = { hour: clock.hour, auto: clock.auto, season: clock.seasonIndex, weights: [...clock.weights], onChange: weather.onChange,
        weather: { kind: weather.kind, left: weather.left, mode: weather.mode, follow: weather.follow, cloud: weather.cloud, fog: weather.fog, rain: weather.rain, snow: weather.snow, wind: weather.wind, wet: weather.wet },
        mood: { index: mood.index, auto: mood.auto, timer: mood.timer }, fire: fire.level, cat: { x: cat.x, z: cat.z, heading: cat.heading, inside: cat.inside, perch: cat.perch }, dog: { x: corgi.x, z: corgi.z, heading: corgi.heading },
        at: camTarget.clone(), view: { ...view }, walker: { ...walker }, then };
      clock.auto = false; clock.target = null;
      weather.onChange = () => {}; weather.mode = 'auto'; weather.follow = ''; weather.left = 1e9;
      mood.auto = false;
      document.body.classList.add('cinema');
      if (!cinema.open(film, { video })) toast('Trình duyệt này không quay được video; phim vẫn chiếu.');
    } catch (e) {
      console.error(e);
      toast('Không mở được phim. Kiểm tra kết nối mạng rồi thử lại.');
    }
    coming = false;
  }

  return {
    get active() { return !!cinema && cinema.active; },
    get home() { return kept.at; },
    get director() { return cinema; },
    /** fetch the director ahead of time, so the opening starts at once (no harm if it fails: run() tries again and says so) */
    ready: () => { ready().catch(() => {}); },
    /** a film by its id; `video` records it into a file while it plays */
    play: (id, video = false) => run(() => FILMS.find((f) => f.id === id), video),
    /** the first time someone enters: from above the camp down to where they stand */
    opening(then) {
      return run(() => {
        const yaw = view.yawT * Math.PI / 180, pitch = view.pitchT * Math.PI / 180, d = 60;
        const lx = camTarget.x + Math.sin(yaw) * d, lz = camTarget.z - Math.cos(yaw) * d;
        return opening({ x: camTarget.x, z: camTarget.z, h: camTarget.y - terrainH(camTarget.x, camTarget.z), lx, lz, lh: camTarget.y + Math.tan(pitch) * d - terrainH(lx, lz), fov: view.fovT });
      }, false, then);
    },
    direct: (dt) => cinema.direct(dt),
    after: () => cinema.after(),
    close: () => { if (cinema) cinema.close(); },
    key: (e) => cinema.key(e),
    /** the lens of the shot, over what the autofocus chose */
    lens(u) {
      if (!focus) return;
      u.uFocus.value = focus; u.uAperture.value = 0.12; u.uBack.value = back;
    },
  };
}
