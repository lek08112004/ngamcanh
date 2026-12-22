// Playing without a network: registers sw.js (at the site's root, so its scope is the whole site)
// once the valley is on screen, then hands it the list of everything this visit loaded (the CDN's
// three.js files included), so the next visit opens even with no connection.
// Not on localhost unless ?sw=1, so a developer never runs yesterday's code from a cache;
// ?sw=0 switches it off anywhere.

const LOCAL = /^(localhost|127\.0\.0\.1|\[::1\])$/.test(location.hostname);

/** registers the worker; resolves to 'off' | 'ready' | 'error' */
export async function registerOffline(query = new URLSearchParams(location.search)) {
  const wanted = 'serviceWorker' in navigator && window.isSecureContext && query.get('sw') !== '0' && (!LOCAL || query.get('sw') === '1');
  if (!wanted) return 'off';
  try {
    await navigator.serviceWorker.register('sw.js', { scope: './' });
    const reg = await navigator.serviceWorker.ready;
    const urls = performance.getEntriesByType('resource').map((e) => e.name);
    if (reg.active) reg.active.postMessage({ type: 'keep', urls });
    return 'ready';
  } catch (e) {
    console.warn('offline copy not available:', e && e.message);
    return 'error';
  }
}
