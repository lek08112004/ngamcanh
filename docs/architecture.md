# Aurora Vale: how the code is laid out

A static site: HTML, CSS and ES modules, no build step. Three outside libraries only (three.js,
PeerJS on demand, supabase-js on demand). Everything seen and heard is made in code.
For the long story of each part, see `docs/DEVELOPMENT.md`. This page is the map.

## Folders

| Folder | Holds | Rule |
|---|---|---|
| `js/` (top) | `boot.js` (entry), `main.js` (wires the rest, the frame loop) | nothing else goes here |
| `js/core/` | the save, the cloud copy, IndexedDB, coordinates, the clock, keys, rooms | draws nothing, touches no DOM outside what it owns |
| `js/world/` | terrain, plants, river, fishing places, weather state, moving shadows, the hill walk | the valley itself |
| `js/home/` | the cabin room, settling and resting, tea and decorations, the shelf's books, the story, memories | living at camp |
| `js/animals/` | Bơ, Choco (body, mind, things, name card), the snowmen | |
| `js/fishing/` | fish data, models, the rod, the catch card, the fish book | |
| `js/sky/` | the computed sky, targets, telescope, orrery, constellation figures, myths, the old star game | the astronomy engine; the two places below use it |
| `js/atlas/`, `js/observatory/` | Thiên đồ, Đài thiên văn | places of their own (see docs/SKY.md) |
| `js/ui/` | menu, journal tabs, shelf UI, account, album, writing, map | dialogs and panels |
| `js/audio/` | the synthesiser and the violin | |
| `js/app/` | parts moved out of `main.js`, each `createX(ctx)` | only `main.js` imports these |
| `js/shaders/` | GLSL as template strings | |
| `css/` | one stylesheet per area, loaded in number order | see `css/README.md` |

`node tools/syntax.mjs` fails if an import points at a missing file or asks for a name the file does
not export, so a move that misses an import is caught before the page is loaded.

## Who does what

| Concern | Modules |
|---|---|
| Start and lifecycle | `boot.js` (a short look at the cloud copy, then `main.js`), `main.js` (wires everything, the frame loop) |
| Parts split from main.js | `app/` — `party.js` (walking together), `compass.js`, `skylabels.js`, `collision.js`, `stroll.js`, `notes.js`, `skyplaces.js` (how the valley steps aside for Thiên đồ and Đài thiên văn), `quality.js` (tiers), `meteors.js`. Each is `createX(ctx)`: what it needs from the valley comes in through `ctx`, read lazily where it is defined later in main.js |
| World state and clock | `core/seasons.js` (WorldClock: the hour, the season, resting until an hour), `world/weather.js` (the weather state), `core/layout.js` (coordinates), `world/world.js` (terrain, stream, camp, tent) |
| Picture | `main.js` (renderer, quality tiers, post chain), `shaders/*`, `world/flora.js`, `world/world.js`, `home/cabinroom.js`, `world/movers.js` |
| Camera and moving | `main.js` (walking, seats, poses, autofocus), `core/controls.js` (keys, drag speed, inversion) |
| Things to do | `home/dwelling.js` (cabin and tent), `home/pastimes.js` (tea by the fire), `fishing/fishing.js` + `fishing/fishui.js` + `fishing/fishbook.js` + `world/fishcamp.js`, `sky/telescope.js`, `sky/orrery.js`, `sky/game.js` + `sky/myths.js`, `home/library.js` + `ui/shelfui.js` (the shelf), `world/trail.js` (the walk to the east hill) |
| Characters | `animals/corgi.js`, `animals/cat.js` + `animals/catmind.js` + `animals/catprops.js` + `animals/nametag.js`, `animals/snowman.js` |
| Interface | `ui/menu.js` + `ui/menucontent.js`, `ui/journalnav.js`, `sky/skybook.js`, `ui/map.js`, `ui/album.js`, `ui/writing.js`, `ui/account.js`, `home/memories.js` |
| Sound | `audio/audio.js` (the mix: master, nature bus, music bus), `audio/music.js` (synthesised violin, phrase scheduler) |
| Keeping things | `core/store.js` (the save), `core/idb.js` (IndexedDB: backups, photos, writing), `core/cloud.js` (copy on Supabase, accounts) |
| Together | `core/net.js` (rooms over WebRTC, protocol v1) |
| Places of their own | `atlas/` (Thiên đồ: the star game, its chart, chapters, workshop), `observatory/` (Đài thiên văn: planner, log, 3D constellations, lessons). While one is open the valley's frame returns early. See docs/SKY.md |
| Checking | `tools/check.mjs` (browser suites), `tools/netsim.mjs` (net in Node), `tools/cloudmock.js` (Supabase stand-in), `tools/perf.mjs`, `tools/hitch.mjs`, `tools/syntax.mjs`, `tools/guard.mjs` (nothing private, secret or media; actions pinned), `eslint.config.js`. CI/CD: `.github/workflows/` (ci, codeql, deploy) |

`main.js` is still the largest file (about 4250 lines). New features since the cabin round live in
their own modules and are wired from `main.js` with a small context object; moving the older parts
out (camera, walking, seats, the party UI) is planned but not done: each move needs its own round
of checks, and it was not mixed with the feature work.

## Where data lives

| What | Where | Leaves the device? |
|---|---|---|
| Progress (flowers, fish, sky, Choco's bond, notes at the table, diary) | `core/store.js` → localStorage, one JSON document, schema-cleaned | the cloud copy (Supabase, own row, RLS) if online; backup files |
| This device's settings (quality, keys, look speed, music, volumes, text size, weather mode) | `core/store.js`, the `DISPLAY` fields | never |
| Login session | `core/store.js` `cloud.*` | never exported, never uploaded |
| Copies of a save kept before it was replaced | IndexedDB `backups` (five) | only if you download one |
| Photos | IndexedDB `photos` | only if you download one, or export them all (a JSON file) |
| Your writing | IndexedDB `writings` | only if you download it, or export them all (a JSON file) |

The private books in `private/` are never committed or deployed and have no protected reader yet.

## Conventions

- One source of truth per state: the clock (`WorldClock`), the save (`store`), keys (`controls`),
  where you are settled (`pastime.kind`), the cloud's revision (`cloud.rev`).
- Plain text from people (names, captions, notes, writing) is only ever set with `textContent` or
  into form fields. Nothing a person typed is read as HTML.
- Everything from the network is checked: version, size, shape, finite numbers, ranges, rate.
- Errors are reported in plain Vietnamese where the visitor can act on them; nothing is swallowed
  silently where it would lose data (a failed save says so and keeps the text on screen).
- Dialogs (`map`, `album`, `writing`, the save conflict) keep Tab inside, close on Esc, give the
  focus back; while one is open the world takes no keys.
- New things inside the cabin go on `ROOM_LAYER`; new casters must be inside `SHADOW_BOXES`; new
  materials should exist at load so the shader warm-up reaches them.
- Comments say what and why, in English; the interface is Vietnamese.

## Adding a thing to do

1. A module for its state and its objects (`createX(ctx)`), no DOM queries outside its own nodes.
2. If you sit or lie for it: a pose in `home/dwelling.js` (eye, look, limits, stand point) and a case in
   `homeDo`; the action button and `#poseBar` pick it up.
3. If it is saved: a field in `core/store.js`'s schema (or IndexedDB if it is large or private to the device).
4. A menu entry (`ui/menucontent.js`: a card and a search item) and a line in the guide.
5. A suite in `tools/check.mjs` that does it the way a visitor would, cancels it at each step, and
   checks the console.

## Decisions worth knowing

- **Accounts by emailed code, not link** (`signInWithOtp` + `verifyOtp({ type: 'email' })`): the
  visitor stays on the page, no redirect URL to get wrong. Guests stay anonymous Supabase users.
  The guest's progress carries over because it is on the device; linking the anonymous user to the
  email was not used because the docs do not state its verification type.
- **Server revisions, not clocks**: `put_save(doc, rev)` writes only on the revision last seen; a
  conflict is shown to the visitor with both copies' contents; the copy not kept goes to backups.
- **The violin is synthesised** and labelled so. It is not on by default; nobody has listened to it.
- **Rooms are a star around the host**, at most eight people; the host decides the time and the
  sky; there is no host migration (when the host leaves, the room ends and says so).
- **Weather** is one state (`world/weather.js`) read by the light, fog, sky, rain, snow and sound; only the
  kind travels in a room (the host's). It never harms anything and "Luôn quang đãng" switches it off.

## Running and checking

```
python -m http.server 8765 --bind 127.0.0.1
node tools/syntax.mjs
node tools/check.mjs <suite>     # walk story cat world acts menu home account music map album controls writing net
node tools/perf.mjs 2            # before/after, with a copy of the old tree on :8766
```
