// What every browser suite shares: where the site is served, a check that prints and counts,
// the console errors worth failing on, and the Chrome driver (tools/lib/browser.mjs).
export { launch, sleep } from '../../tools/lib/browser.mjs';

export const BASE = process.env.BASE || 'http://127.0.0.1:8765';

/** every check that failed in this run (tests/run.mjs exits 1 if any) */
export const failures = [];

export function check(ok, text) {
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${text}`);
  if (!ok) failures.push(text);
}

/** console lines that mean something broke (the AudioContext warning and a missing favicon do not) */
export const errorsOf = (b) => b.logs.filter((l) => /^(error|EXCEPTION)/.test(l) && !/AudioContext|favicon/.test(l));
