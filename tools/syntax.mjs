// Developer tool: parse every module, and catch two mistakes that are easy to make here:
//   - a storage call that bypasses js/core/store.js;
//   - an import that points at a file that is not there, or asks for a name the file does not export
//     (no build step: the browser would find out only when the page loads).
//   node tools/syntax.mjs
import { readdirSync, readFileSync, existsSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { join, dirname, resolve } from 'node:path';

// the names a module exports, read from its text (good enough for this code base's plain style)
const exportCache = new Map();
function exportsOf(path) {
  if (exportCache.has(path)) return exportCache.get(path);
  const t = readFileSync(path, 'utf8');
  const names = new Set();
  for (const m of t.matchAll(/export\s+(?:async\s+)?(?:function\*?|class|const|let|var)\s+([\w$]+)/g)) names.add(m[1]);
  // export const A = 1, B = f(2, 3);  (more than one name in one statement: split at top-level commas)
  for (const m of t.matchAll(/export\s+(?:const|let|var)\s+([^;]*)/g)) {
    let depth = 0, part = '';
    for (const ch of m[1] + ',') {
      if ('([{'.includes(ch)) depth++;
      else if (')]}'.includes(ch)) depth--;
      if (ch === ',' && depth === 0) { const k = /^\s*([\w$]+)\s*=/.exec(part); if (k) names.add(k[1]); part = ''; } else part += ch;
    }
  }
  for (const m of t.matchAll(/export\s+(?:const|let|var)\s*\{([^}]*)\}/g)) for (const n of m[1].split(',')) { const k = n.split(':').pop().trim(); if (k) names.add(k); }
  for (const m of t.matchAll(/export\s*\{([^}]*)\}/g)) for (const n of m[1].split(',')) { const k = n.split(/\s+as\s+/).pop().trim(); if (k) names.add(k); }
  if (/export\s+default\b/.test(t)) names.add('default');
  const star = [...t.matchAll(/export\s*\*\s*from\s*['"]([^'"]+)['"]/g)].map((m) => m[1]);
  exportCache.set(path, { names, star });
  return exportCache.get(path);
}

const files = [];
// every module under js/ (any depth), the tools and the tests
const walk = (dir) => {
  let list; try { list = readdirSync(dir, { withFileTypes: true }); } catch (e) { return; }
  for (const d of list) {
    if (d.isDirectory()) walk(join(dir, d.name));
    else if (/\.m?js$/.test(d.name)) files.push(join(dir, d.name));
  }
};
walk('js'); walk('tools'); walk('tests');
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
    console.log(`FAIL ${file}: talks to localStorage directly; go through js/core/store.js`);
  }
  // every relative import resolves, and asks only for names the target exports
  for (const m of text.matchAll(/import\s*(?:([\w$]+)\s*,?\s*)?(?:\{([^}]*)\}|\*\s+as\s+[\w$]+)?\s*from\s*['"](\.[^'"]+)['"]|import\(\s*['"](\.[^'"]+)['"]\s*\)/g)) {
    const spec = m[3] || m[4];
    if (/private\//.test(spec)) continue;                        // private books: optional, never in the repo
    const target = resolve(dirname(file), spec);
    if (!existsSync(target)) { bad++; console.log(`FAIL ${file}: imports ${spec}, which does not exist`); continue; }
    const ex = exportsOf(target);
    if (ex.star.length) continue;                                 // re-exports: not followed
    const want = (m[2] || '').split(',').map((s) => s.trim().split(/\s+as\s+/)[0].trim()).filter(Boolean);
    if (m[1]) want.push('default');
    for (const n of want) if (!ex.names.has(n)) { bad++; console.log(`FAIL ${file}: imports { ${n} } from ${spec}, which does not export it`); }
  }
}
console.log(bad ? `${bad} problem(s)` : `ok   ${files.length} modules parse; storage goes through the store; every import resolves`);
process.exit(bad ? 1 : 0);
