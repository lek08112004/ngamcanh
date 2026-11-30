// The fishing places, fitted out (the owner asked for "a proper place to fish, with the gear"):
// at each of the three spots (fishdata.js SPOTS, worked out from the stream in fishing.js) a small
// plank landing from the bank to the water's edge where you stand, a folding stool behind it, an
// open tackle box with its lures, a tin bucket, a forked stick with a spare rod resting over the
// water and a landing net. The pond's ("Bến câu Ao lặng") is the full one: a painted sign and a
// storm lantern on a post that glows from dusk (emissive only, no light: it costs nothing).
// All of it is still; it stands outside the sun's fitted shadow map, so it casts no sun shadow.
// Each piece is placed in the spot's own frame: u toward the water, v along the bank.
import * as THREE from 'three';

/** canvas-drawn weathered planks (grain along u) */
function plankTexture() {
  const c = document.createElement('canvas'); c.width = 256; c.height = 128;
  const g = c.getContext('2d');
  for (let i = 0; i < 8; i++) {
    const y = i * 16, tone = 92 + ((i * 37) % 23);
    g.fillStyle = `rgb(${tone + 18},${tone},${tone - 22})`; g.fillRect(0, y, 256, 16);
    for (let k = 0; k < 14; k++) {                                      // grain
      g.strokeStyle = `rgba(60,44,28,${0.10 + 0.08 * ((k * 13 + i) % 3)})`;
      g.beginPath(); const yy = y + 2 + ((k * 7 + i * 5) % 12); g.moveTo(0, yy);
      g.bezierCurveTo(80, yy + 1.5, 170, yy - 1.5, 256, yy + 0.5); g.stroke();
    }
    g.fillStyle = 'rgba(30,20,12,0.65)'; g.fillRect(0, y + 15, 256, 1.5);    // the gap between boards
    g.fillStyle = 'rgba(40,40,44,0.8)';                                       // nail heads
    for (const x of [18, 238]) { g.beginPath(); g.arc(x, y + 8, 1.6, 0, 7); g.fill(); }
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  return t;
}
function signTexture(text, sub) {
  const c = document.createElement('canvas'); c.width = 512; c.height = 192;
  const g = c.getContext('2d');
  g.fillStyle = '#6b4c2e'; g.fillRect(0, 0, 512, 192);
  for (let i = 0; i < 40; i++) { g.fillStyle = `rgba(40,26,14,${0.05 + (i % 4) * 0.03})`; g.fillRect(0, i * 4.8, 512, 1.4); }
  g.strokeStyle = '#3d2a17'; g.lineWidth = 8; g.strokeRect(6, 6, 500, 180);
  g.fillStyle = '#f1e4c8'; g.textAlign = 'center';
  g.font = '600 58px "Times New Roman", "Noto Serif", serif'; g.fillText(text.normalize('NFC'), 256, 92);   // (Georgia has no Vietnamese marks)
  g.font = 'italic 34px "Times New Roman", "Noto Serif", serif'; g.fillStyle = '#e0cfa8'; g.fillText(sub.normalize('NFC'), 256, 148);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  return t;
}

/**
 * spots: fishing.spots ({ id, name, x, z, side, waterY }); returns { group, blocks, catBlocks,
 * snowable, update(dusk01) }
 */
export function createFishCamps({ spots, terrainH, streamX, streamW, rich = true }) {
  const group = new THREE.Group();
  group.name = 'fishcamps';
  const planks = plankTexture();
  const deckMat = new THREE.MeshStandardMaterial({ map: planks, roughness: 0.85 });
  const post = new THREE.MeshStandardMaterial({ color: 0x4a3622, roughness: 0.9 });
  const canvas = new THREE.MeshStandardMaterial({ color: 0x3f5a46, roughness: 0.9, side: THREE.DoubleSide });
  const alu = new THREE.MeshStandardMaterial({ color: 0x9da3a6, roughness: 0.35, metalness: 0.8 });
  const tin = new THREE.MeshStandardMaterial({ color: 0x8c9396, roughness: 0.45, metalness: 0.7, side: THREE.DoubleSide });
  const boxMat = new THREE.MeshStandardMaterial({ color: 0x2e5b3a, roughness: 0.5 });
  const trayMat = new THREE.MeshStandardMaterial({ color: 0x1f2b22, roughness: 0.6 });
  const stick = new THREE.MeshStandardMaterial({ color: 0x5c4630, roughness: 0.95 });
  const blank = new THREE.MeshStandardMaterial({ color: 0x2d3324, roughness: 0.35, metalness: 0.1 });
  const cork = new THREE.MeshStandardMaterial({ color: 0xb08a5a, roughness: 0.8 });
  const net = new THREE.MeshStandardMaterial({ color: 0x2a2a24, roughness: 1, transparent: true, opacity: 0.55, side: THREE.DoubleSide, depthWrite: false });
  const LURES = [0xd8462e, 0xe8c23a, 0x3a7fd0, 0xf2f2ea, 0x58a04a, 0xe07a2a, 0xb04ab0, 0x222222];
  const lureMats = LURES.map((c) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.3, metalness: 0.4 }));
  const glass = new THREE.MeshStandardMaterial({ color: 0xffe3b0, emissive: 0xffa040, emissiveIntensity: 0, roughness: 0.2, transparent: true, opacity: 0.85 });
  const blocks = [], catBlocks = [];
  const lanterns = [], stations = [];

  for (const s of spots) {
    const full = s.id === 'pond';
    const ux = -s.side, uz = 0, vx = 0, vz = 1;                              // u toward the water, v along the bank
    const at = (u, v) => [s.x + ux * u + vx * v, s.z + uz * u + vz * v];
    const ground = (u, v) => { const [x, z] = at(u, v); return terrainH(x, z); };
    // the small things are drawn only within 30 m, the whole place within 90 m (from the camp the
    // landings are in view, and some forty small meshes each are nothing at that distance)
    const far = new THREE.Group(), near = new THREE.Group();
    group.add(far, near);
    stations.push({ x: s.x, z: s.z, far, near });
    const place = (m, u, y, v, yaw = 0, small = false) => {
      const [x, z] = at(u, v);
      m.position.set(x, y, z);
      m.rotation.y = yaw;
      (small ? near : far).add(m);
      return m;
    };
    const spotYaw = Math.atan2(ux, uz);                                    // a mesh's +z turned to face the water

    // --- the landing: boards from 0.7 m behind where you stand to just over the water's edge
    const edge = Math.abs(s.x - streamX(s.z)) - streamW(s.z);              // where the water starts, along u
    const back = -0.7, front = edge + 0.25, wide = 1.7;
    const deckY = Math.max(ground(back, 0), ground(0, 0)) + 0.06;
    const len = front - back;
    const deck = new THREE.Mesh(new THREE.BoxGeometry(wide, 0.05, len), deckMat);
    place(deck, (back + front) / 2, deckY, 0, spotYaw);
    deck.material.map.repeat.set(1, 1);
    for (const pu of [back + 0.1, front - 0.1]) for (const pv of [-wide / 2 + 0.08, wide / 2 - 0.08]) {
      const gy = Math.min(ground(pu, pv), s.waterY - 0.15);
      const h = deckY - gy + 0.05;
      if (h < 0.04) continue;
      place(new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.05, h, 7), post), pu, gy + h / 2 - 0.05, pv);
    }

    // --- a folding stool behind you: two X frames, a canvas seat
    {
      const st = new THREE.Group();
      for (const side of [-1, 1]) for (const lean of [-1, 1]) {
        const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.009, 0.5, 6), alu);
        leg.position.set(side * 0.16, 0.22, 0); leg.rotation.x = lean * 0.55; st.add(leg);
      }
      const seat = new THREE.Mesh(new THREE.PlaneGeometry(0.34, 0.3, 4, 1), canvas);
      seat.rotation.x = -Math.PI / 2; seat.position.y = 0.43;
      const sp = seat.geometry.attributes.position;
      for (let i = 0; i < sp.count; i++) sp.setZ(i, -0.025 * Math.cos(sp.getX(i) / 0.17 * Math.PI / 2));   // the canvas sags
      seat.geometry.computeVertexNormals();
      st.add(seat);
      place(st, -1.0, ground(-1.0, 0.55), 0.55, spotYaw + 0.3, true);
      blocks.push([...at(-1.0, 0.55), 0.3]);
    }

    // --- the tackle box, open: green shell, the lid tipped back, a tray of lures
    {
      const bx = new THREE.Group();
      const shell = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.16, 0.24), boxMat); shell.position.y = 0.08; bx.add(shell);
      const tray = new THREE.Mesh(new THREE.BoxGeometry(0.39, 0.01, 0.21), trayMat); tray.position.y = 0.162; bx.add(tray);
      const lid = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.03, 0.24), boxMat);
      lid.geometry.translate(0, 0, -0.12); lid.position.set(0, 0.165, -0.12); lid.rotation.x = -1.95; bx.add(lid);
      const handle = new THREE.Mesh(new THREE.TorusGeometry(0.05, 0.008, 6, 12, Math.PI), trayMat);
      handle.position.set(0, 0.17, -0.12); handle.rotation.y = Math.PI / 2; bx.add(handle);
      if (rich) {
        for (let i = 0; i < 12; i++) {
          const m = lureMats[(i * 5 + Math.abs(Math.round(s.z))) % lureMats.length];
          const l = new THREE.Mesh(new THREE.CapsuleGeometry(0.008, 0.035, 3, 6), m);
          l.position.set(-0.16 + (i % 6) * 0.064, 0.172, -0.05 + Math.floor(i / 6) * 0.09);
          l.rotation.set(Math.PI / 2, 0, 0.3 * ((i % 3) - 1)); bx.add(l);
        }
      }
      place(bx, -0.55, ground(-0.55, -0.75), -0.75, spotYaw + 0.15, true);
      blocks.push([...at(-0.55, -0.75), 0.28]);
    }

    // --- a tin bucket with a wire handle, by the edge of the boards
    {
      const bk = new THREE.Group();
      const body = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.12, 0.26, 18, 1, true), tin); body.position.y = 0.13; bk.add(body);
      const bottom = new THREE.Mesh(new THREE.CircleGeometry(0.12, 18), tin); bottom.rotation.x = -Math.PI / 2; bottom.position.y = 0.005; bk.add(bottom);
      const water = new THREE.Mesh(new THREE.CircleGeometry(0.135, 18), new THREE.MeshStandardMaterial({ color: 0x2a3a38, roughness: 0.1, metalness: 0.2 }));
      water.rotation.x = -Math.PI / 2; water.position.y = 0.17; bk.add(water);
      const bail = new THREE.Mesh(new THREE.TorusGeometry(0.15, 0.004, 4, 16, Math.PI), alu); bail.position.y = 0.26; bail.rotation.y = 0.4; bk.add(bail);
      place(bk, 0.3, deckY + 0.025, 0.62, 0, true);
      blocks.push([...at(0.3, 0.62), 0.22]);
    }

    // --- a forked stick pushed into the bank, a spare rod resting on it out over the water
    {
      const su = Math.max(0.6, edge - 0.15), sv = -0.62;
      const gy = ground(su, sv);
      const fork = new THREE.Group();
      const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.013, 0.017, 0.62, 6), stick); shaft.position.y = 0.26; fork.add(shaft);
      for (const a of [-0.45, 0.45]) { const p = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.011, 0.14, 5), stick); p.position.set(Math.sin(a) * 0.05, 0.6, 0); p.rotation.z = -a; fork.add(p); }
      place(fork, su, Math.min(gy, deckY) - 0.05, sv, 0, true);
      const rod = new THREE.Group();
      const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.013, 0.011, 0.3, 8), cork); grip.position.y = 0.15; rod.add(grip);
      const b = new THREE.Mesh(new THREE.CylinderGeometry(0.002, 0.008, 2.4, 6), blank); b.position.y = 1.5; rod.add(b);
      const reel = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, 0.03, 12), alu); reel.position.set(0, 0.36, -0.04); reel.rotation.x = Math.PI / 2; rod.add(reel);
      const [rx, rz] = at(su - 0.55, sv);
      rod.position.set(rx, deckY + 0.04, rz);
      // from its butt on the boards, up through the fork and out over the water
      const [fx, fz] = at(su, sv);
      const dir = new THREE.Vector3(fx - rx, Math.min(gy, deckY) + 0.55 - (deckY + 0.04), fz - rz).normalize();
      rod.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir);
      near.add(rod);
    }

    // --- the landing net, lying on the boards
    {
      const nt = new THREE.Group();
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 1.1, 6), alu); pole.rotation.z = Math.PI / 2; pole.position.x = -0.55; nt.add(pole);
      const hoop = new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.007, 5, 22), alu); hoop.rotation.x = Math.PI / 2; hoop.position.x = 0.2; nt.add(hoop);
      const bag = new THREE.Mesh(new THREE.ConeGeometry(0.2, 0.3, 14, 1, true), net); bag.rotation.z = Math.PI / 2; bag.position.set(0.2, -0.004, 0); bag.scale.set(1, 1, 0.12); nt.add(bag);
      place(nt, -0.2, deckY + 0.04, -0.55, spotYaw + Math.PI / 2 + 0.2, true);
    }

    // --- the pond's: a sign on two posts and a storm lantern on a hooked post
    if (full) {
      const sg = new THREE.Group();
      const board = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.34, 0.03), [post, post, post, post, new THREE.MeshStandardMaterial({ map: signTexture('Bến câu', s.name), roughness: 0.8 }), post]);
      board.position.y = 0.95; sg.add(board);
      for (const px of [-0.38, 0.38]) { const p = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.035, 1.1, 7), post); p.position.set(px, 0.55, -0.02); sg.add(p); }
      place(sg, -1.7, ground(-1.7, -1.1) - 0.02, -1.1, spotYaw + Math.PI);      // its face toward the path, away from the water
      blocks.push([...at(-1.7, -1.1), 0.45]);
      const lp = new THREE.Group();
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.035, 1.6, 7), post); pole.position.y = 0.8; lp.add(pole);
      const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.32, 5), post); arm.rotation.z = Math.PI / 2; arm.position.set(0.15, 1.55, 0); lp.add(arm);
      const lamp = new THREE.Group(); lamp.position.set(0.28, 1.36, 0); lp.add(lamp);
      const cap = new THREE.Mesh(new THREE.ConeGeometry(0.07, 0.06, 10), trayMat); cap.position.y = 0.12; lamp.add(cap);
      const gl = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.05, 0.14, 12), glass); gl.position.y = 0.03; lamp.add(gl);
      const base = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.03, 12), trayMat); base.position.y = -0.055; lamp.add(base);
      place(lp, -0.8, ground(-0.8, 1.15) - 0.02, 1.15, spotYaw + 0.6);
      blocks.push([...at(-0.8, 1.15), 0.2]);
      lanterns.push(glass);
    }
  }
  catBlocks.push(...blocks);
  group.traverse((o) => { if (o.isMesh) { o.castShadow = false; o.receiveShadow = false; } });
  const snowable = [deckMat, post, boxMat, stick];
  return {
    group, blocks, catBlocks, snowable,
    /** dark 0 (day) .. 1 (night): the pond's lantern glows; x, z: the viewer (what is drawn) */
    update(dark, x, z) {
      for (const g of lanterns) g.emissiveIntensity = 2.4 * dark;
      for (const st of stations) { const d = Math.hypot(st.x - x, st.z - z); st.far.visible = d < 90; st.near.visible = d < 30; }
    },
  };
}
