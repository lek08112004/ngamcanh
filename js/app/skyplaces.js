// Thiên đồ (js/atlas/) and Đài thiên văn (js/observatory/) as places of their own, and how the
// valley steps aside for them. The rule that keeps them apart from the valley:
//   - opening one closes the other, the menu, the journal, the telescope and the model;
//   - while either is open main.js's frame returns early (nothing of the valley runs or is drawn);
//   - closing reads the frame clock again (frameClock.getDelta()), so the valley does not catch up;
//   - keys go only to the open place; the valley's music is ducked.
// Neither place may change the valley's clock, season, weather, fire or sky (tests/e2e/sky.mjs).
import { createAtlas } from '../atlas/atlas.js';
import { createObservatory } from '../observatory/observatory.js';

export function createSkyPlaces(ctx) {
  const { store, audio, reduced, scope, orrery, clock, toast, note, woven, keys, frameClock, menu, closeJournal } = ctx;
  let opener = null;                              // what was focused when one of them opened (focus goes back there)
  function enter() {
    opener = document.activeElement;
    const m = menu();
    if (m) m.closeMenu();
    closeJournal();
    keys.clear();                                 // a key held while opening must not walk you on afterwards
    if (scope.active) scope.exit();
    if (orrery.active) orrery.close();
    audio.setDuck(true);                          // the valley's music steps back; the game's sounds are its own
  }
  function leave(handOff) {
    keys.clear();
    audio.setDuck(false);
    if (!handOff && opener && opener.isConnected) { try { opener.focus({ preventScroll: true }); } catch (e) { /* ignore */ } }
    frameClock.getDelta();                        // no catching up: the time spent away is not the valley's
  }
  const atlas = createAtlas({
    store, audio, reduced,
    onOpen: () => { if (obsv.active) obsv.close(true); enter(); },
    onClose: () => leave(false),
    openTarget: (id) => { atlas.close(); obsv.open('sky', id, clock.seasonIndex); },
    note, onWoven: woven,
  });
  const obsv = createObservatory({
    store, scope, orrery, toast,
    onOpen: () => { if (atlas.active) atlas.close(); enter(); },
    onClose: (handOff) => leave(handOff),
    openStory: (line, ch) => { obsv.close(true); atlas.open(`line:${line}:${ch}`); },
  });
  return {
    atlas, obsv,
    /** true while either place is open: the valley's frame does nothing */
    get active() { return atlas.active || obsv.active; },
  };
}
