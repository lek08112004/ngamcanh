// Loudness and spectrum of every sound layer, rendered offline (tools/labs/audio-probe.html).
import { BASE, launch } from '../lib/harness.mjs';

export default async function audio() {
  const b = await launch();
  try {
    await b.goto(`${BASE}/tools/labs/audio-probe.html`);
    await b.waitFor('document.title === "probe done"', 120000, 'audio probe to finish');
    console.log(await b.eval('document.getElementById("out").textContent'));
  } finally { await b.close(); }
}
