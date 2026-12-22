// Developer and CI tool: what must never reach the repository or the public site.
//   node tools/guard.mjs            checks the files git tracks
//   node tools/guard.mjs <dir>      checks a folder (the deploy package, before it is uploaded)
// Fails on:
//   - the private books (private/), e-book and document files, local env files, key files
//   - secret keys: Supabase service_role / sb_secret_ keys, private keys, cloud provider tokens
//   - image, audio and video files (the site draws everything in code: a project rule)
//   - workflows that use an action not pinned to a full commit SHA
//   - (deploy package only) the developer tools, docs of the workflow, node_modules
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { join, relative, sep } from 'node:path';

const dir = process.argv[2];
let files;
if (dir) {
  files = [];
  const walk = (d) => { for (const n of readdirSync(d)) { const p = join(d, n); if (statSync(p).isDirectory()) walk(p); else files.push(relative(dir, p).split(sep).join('/')); } };
  walk(dir);
} else {
  files = execFileSync('git', ['ls-files', '-z'], { encoding: 'utf8' }).split('\0').filter(Boolean);
}
const read = (f) => readFileSync(dir ? join(dir, f) : f);
const problems = [];
const bad = (f, why) => problems.push(`${f}: ${why}`);

const FORBIDDEN_PATH = [
  [/^private\//, 'the private books must never be committed or deployed'],
  [/(^|\/)\.env(\..*)?$/, 'environment file'],
  [/\.(pem|key|p12|pfx|jks|keystore)$/i, 'key file'],
  [/\.(mobi|epub|azw3?|pdf|docx?)$/i, 'book or document file'],
  [/\.(png|jpe?g|gif|webp|avif|bmp|ico|tiff?|mp3|wav|ogg|flac|m4a|aac|mp4|webm|mov|glb|gltf|fbx|obj)$/i, 'media file (the site draws and plays everything from code)'],
];
const DEPLOY_ONLY = [
  [/^tools\//, 'developer tools are not part of the site'],
  [/^tests\//, 'tests are not part of the site'],
  [/^node_modules\//, 'node_modules'],
  [/^\.github\//, 'workflows are not part of the site'],
  [/^(package(-lock)?\.json|eslint\.config\.js)$/, 'developer files are not part of the site'],
];
const SECRET = [
  [/service_role/i, 'mentions a service_role key'],
  [/sb_secret_[A-Za-z0-9_-]{10,}/, 'Supabase secret key'],
  [/-----BEGIN [A-Z ]*PRIVATE KEY-----/, 'private key'],
  [/AKIA[0-9A-Z]{16}/, 'AWS access key'],
  [/ghp_[A-Za-z0-9]{36}|github_pat_[A-Za-z0-9_]{40,}/, 'GitHub token'],
  [/xox[baprs]-[A-Za-z0-9-]{10,}/, 'Slack token'],
  [/eyJhbGciOi[A-Za-z0-9_-]+\.eyJ[A-Za-z0-9_-]*cm9sZSI6InNlcnZpY2Vfcm9sZS/, 'JWT with role service_role'],
];
// files allowed to *talk about* service_role (docs and SQL that explain why it is never used)
const MAY_MENTION = /^(docs\/|supabase\/|SECURITY\.md|CONTRIBUTING\.md|README\.md|\.gitleaks\.toml|tools\/guard\.mjs|js\/core\/cloud\.js|js\/ui\/account\.js)/;

for (const f of files) {
  for (const [re, why] of FORBIDDEN_PATH) if (re.test(f)) bad(f, why);
  if (dir) for (const [re, why] of DEPLOY_ONLY) if (re.test(f)) bad(f, why);
  if (!/\.(js|mjs|json|html|css|md|sql|ya?ml|txt|sh|toml)$/i.test(f) && !/(^|\/)\.[a-z]+$/.test(f)) continue;
  let text;
  try { text = read(f).toString('utf8'); } catch (e) { continue; }
  for (const [re, why] of SECRET) {
    if (!re.test(text)) continue;
    if (why === 'mentions a service_role key' && MAY_MENTION.test(f)) continue;
    bad(f, why);
  }
  if (/^\.github\/workflows\/.*\.ya?ml$/.test(f)) {
    for (const m of text.matchAll(/^\s*-?\s*uses:\s*([^\s#]+)/gm)) {
      const ref = m[1];
      if (ref.startsWith('./')) continue;
      if (!/@[0-9a-f]{40}$/.test(ref)) bad(f, `action not pinned to a commit SHA: ${ref}`);
    }
  }
}
if (problems.length) {
  console.log(problems.map((p) => `FAIL ${p}`).join('\n'));
  console.log(`${problems.length} problem(s)`);
  process.exit(1);
}
console.log(`ok   ${files.length} files: no private books, secrets, media files or unpinned actions${dir ? ', nothing but the site' : ''}`);
