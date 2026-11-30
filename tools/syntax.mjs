// Developer tool: parse every module, and catch a mistake that is easy to make here:
// a storage call that bypasses js/store.js.
//   node tools/syntax.mjs
import { readdirSync, readFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { join } from 'node:path';

const files = [];
// every module under js/ (any depth) and the tools
const walk = (dir) => {
  let list; try { list = readdirSync(dir, { withFileTypes: true }); } catch (e) { return; }
  for (const d of list) {
    if (d.isDirectory()) walk(join(dir, d.name));
    else if (/\.m?js$/.test(d.name)) files.push(join(dir, d.name));
  }
};
walk('js'); walk('tools');
let bad = 0;
for (const file of files) {
  try {
    execFileSync(process.execPath, ['--check', file], { stdio: 'pipe' });
  } catch (e) {
    bad++;
    console.log(`FAIL ${file}`);
    console.log(String(e.stderr).split(/\r?\n/).slice(0, 6).join('\n'));
  }
  const text = readFileSync(file, 'utf8');
  const inSite = /^js[\\/]/.test(file) && !/[\\/]store\.js$/.test(file);
  if (inSite && /localStorage\.(get|set|remove)Item/.test(text)) {
    bad++;
    console.log(`FAIL ${file}: talks to localStorage directly; go through js/store.js`);
  }
}
console.log(bad ? `${bad} problem(s)` : `ok   ${files.length} modules parse; storage goes through the store`);
process.exit(bad ? 1 : 0);
