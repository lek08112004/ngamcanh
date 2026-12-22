// Thuyền Mây (js/voyage/) and Đài thiên văn (js/observatory/) as places of their own, and how the
// valley steps aside for them. The rule that keeps them apart from the valley:
//   - opening one closes the other, the menu, the journal, the telescope and the model;
//   - while either is open main.js's frame returns early (nothing of the valley runs or is drawn);
//   - closing reads the frame clock again (frameClock.getDelta()), so the valley does not catch up;
//   - keys go only to the open place; the valley's sounds step back.
// Neither place may change the valley's clock, season, weather, fire or sky (tests/e2e/voyage.mjs,
// tests/e2e/sky.mjs). The game's code is fetched the first time it is opened, not with the page.
import { createObservatory } from '../observatory/observatory.js';

export function createSkyPlaces(ctx) {
  const { store, audio, reduced, scope, orrery, toast, renderer, tier, translate, keys, frameClock, menu, openJournal, leaveFishing, onNote, onLamp, onWoven, onPhoto } = ctx;
  let opener = null;                              // what was focused when one of them opened (focus goes back there)
  function enter() {
    opener = document.activeElement;
    const m = menu();
    if (m) m.closeMenu();
    openJournal(false);
    keys.clear();                                 // a key held while opening must not walk you on afterwards
    leaveFishing();
    if (scope.active) scope.exit();
    if (orrery.active) orrery.close();
  }
  function leave(handOff) {
    keys.clear();
    audio.setDuck(false); audio.setAway(false);
    if (!handOff && opener && opener.isConnected) { try { opener.focus({ preventScroll: true }); } catch (e) { /* ignore */ } }
    frameClock.getDelta();                        // no catching up: the time spent away is not the valley's
  }
  let game = null, coming = false;
  const voyage = {
    get active() { return coming || (game !== null && game.active); },
    get debug() { return game && game.debug; },
    async open(where) {
      if (voyage.active) return;
      if (obsv.active) obsv.close(true);
      enter(); coming = true;
      try {
        if (!game) {
          const { createVoyage } = await import('../voyage/voyage.js');
          game = createVoyage({ renderer, tier, store, audio, reduced, translate, note: onNote, onLamp, onWoven, onDone: () => onNote('v:last'), onPhoto, onClose: () => leave(false) });
        }
        audio.setAway(true);
        const opening = game.open(where); coming = false; await opening;
      } catch (e) {
        coming = false; leave(false); console.error(e);
        toast('Không mở được Thuyền Mây. Kiểm tra kết nối mạng rồi thử lại.');
      }
    },
    close() { if (game) game.close(); },
    update(dt) { if (game) game.update(dt); },
    key(e, down) { if (game) game.key(e, down); },
    letGo() { if (game) game.letGo(); },
  };
  const obsv = createObservatory({
    store, scope, orrery, toast,
    onOpen: () => { voyage.close(); enter(); audio.setDuck(true); },
    onClose: (handOff) => leave(handOff),
    openStory: (line, ch) => { obsv.close(true); openJournal(true, `myth:${line}:${ch}`); },
  });
  return { voyage, obsv };
}
