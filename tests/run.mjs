// Runs one test suite. Serve the repo root first (npm run serve), then:
//
//   node tests/run.mjs <suite> [arg]       e.g. node tests/run.mjs weather
//   CDP_PORT=9334 node tests/run.mjs ui                  (when the default port is taken)
//   BASE=http://127.0.0.1:8767 node tests/run.mjs walk     (another copy of the tree)
//
// Browser suites live in tests/e2e/<suite>.mjs, one file each, and export a default async
// function. `net` and `rules` run in Node with no browser. `party` needs the internet; every other suite
// stays on this machine. The list with what each one checks: docs/development.md.
import { readdirSync } from 'node:fs';
import { failures } from './lib/harness.mjs';

const here = new URL('.', import.meta.url);
const suites = readdirSync(new URL('e2e/', here)).filter((f) => f.endsWith('.mjs')).map((f) => f.slice(0, -4)).sort();
const [name, arg] = process.argv.slice(2);

if (name === 'net') {
  await import('./net/protocol.mjs');
} else if (name === 'rules') {
  await import('./rules/voyage.mjs');
} else if (!suites.includes(name)) {
  console.log(`usage: node tests/run.mjs <suite> [arg]\nsuites: ${suites.join(' ')} net rules`);
  process.exit(2);
} else {
  try {
    const suite = await import(`./e2e/${name}.mjs`);
    await suite.default(arg);
  } catch (e) {
    console.error(String((e && e.stack) || e));
    process.exit(1);
  }
  if (failures.length) {
    console.log(`\n${failures.length} check(s) failed`);
    process.exit(1);
  }
}
