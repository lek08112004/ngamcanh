// Constellation name labels over the valley's sky (only with the overlay on, key C, at night).
// Each is a button that opens the journal at that constellation. Placed under the figure's lowest
// star, hidden when off screen. Split out of main.js.
import * as THREE from 'three';

export function createSkyLabels({ box, constellations, openJournal, camera }) {
  const labels = constellations.map((c) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'sky-label';
    b.textContent = c.name;
    b.title = `Đọc về ${c.name} (${c.latin})`;
    b.addEventListener('click', () => openJournal(true, c.id));
    box.appendChild(b);
    return b;
  });
  const _lab = new THREE.Vector3();
  /** each frame; on: whether the overlay should show now. cons: the game's figures (directions on the sky) */
  function update(on, cons) {
    box.classList.toggle('hidden', !on);
    if (!on) return;
    cons.forEach((c, i) => {
      _lab.set(0, 0, 0);
      let low = 1;
      for (const d of c.dirs) { _lab.add(d); low = Math.min(low, d.y); }
      _lab.normalize();
      _lab.y = low - 0.035;
      _lab.normalize().multiplyScalar(400).add(camera.position).project(camera);
      const vis = _lab.z < 1 && Math.abs(_lab.x) < 0.95 && Math.abs(_lab.y) < 0.92;
      labels[i].style.display = vis ? '' : 'none';
      if (vis) {
        labels[i].style.transform = `translate(${((_lab.x * 0.5 + 0.5) * innerWidth).toFixed(1)}px, ${((-_lab.y * 0.5 + 0.5) * innerHeight).toFixed(1)}px) translate(-50%, 0)`;
      }
    });
  }
  return { labels, update };
}
