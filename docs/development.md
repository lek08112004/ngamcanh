# Aurora Vale — developer notes

How the valley is built, the rules it keeps, what bites, how it is tested and measured.
Read `CONTRIBUTING.md` first (branches, pull requests, checks). `docs/ARCHITECTURE.md` is the short
map; this file is the long one. `docs/SKY.md` is the astronomy and myth part in detail, and
`docs/THIEN-VAN.md` is the Vietnamese guide for working on it.

The site is deployed by CI (`.github/workflows/deploy.yml`): `main` to production, `develop`,
`release/*`, `sprint/*` to previews. `private/` (the owner's own books, git-ignored) never reaches
the repository or the site; `tools/guard.mjs` checks every package before it is uploaded.

"The owner" below is the project's maintainer; "this round" / "latest" mark when a part was built.

## Hard constraints

- 100% static: plain HTML/CSS/ES modules, **no build step**, deployable as-is. The only server is
  the owner's Supabase project, and the site must work fully without it (offline-first, below).
- No image or audio files: everything is procedural (GLSL + geometry + Web Audio). Textures
  are drawn on a canvas or baked into a `DataTexture` when the page loads.
  The owner has been told that true photo-realism would need scanned models/textures and
  that this would mean dropping this rule. They have not asked for that.
- Only external code: three.js 0.160.0 (minified build via import map from unpkg), PeerJS from
  esm.sh, loaded **only** when the visitor opts into "Đi cùng bạn", and supabase-js 2.45.4 from
  esm.sh (import map), loaded by `cloud.js` only when a sync or a telemetry line is due. The owner
  approved these three and nothing else: ask before adding any library (they named
  InstancedMesh2 as one not to add).
- Must stay usable on weak machines. Anything new has to fit the quality tiers below and
  have a fallback on `low`.

## What the owner cares about (in their words, roughly)

- It was publicly criticised as "looks like Minecraft apart from the sky". Realism of
  flowers, mountains, cabin, tent and lighting is the priority. Faceted low-poly shapes,
  flat colour and visible noise/grain ("vỡ ảnh") are the things they object to.
- **Flowers are the sore point.** After the rework they still said the flowers looked fake
  and blurry up close; that led to the goblet tulips, spiral roses and the autofocus lens.
  Expect them to look hard at flowers first. They asked for flowers "like the real ones on
  the web": work from how the real plant is built, and check close-ups, not wide shots.
- Camping + stargazing is the main experience. The constellation-weaving game is secondary.
- They want a story and things to do ("kịch bản", "tính năng"), and a handsome interface.
- Constellations must come with real background ("lý thuyết"): see `js/sky/lore.js`.
- They want changes implemented, not just proposed — but publishing still needs a yes.

## Layout

```
index.html            page shell, import map, HUD, story card, quick bar, dock, journal, party dialog
css/style.css         glassmorphism UI; body classes: play | view, zen, day, dock-min, idle
js/main.js            renderer, quality tiers, camera/walking, day-night, moods, meteors, campfire,
                      compass/trek log, story hooks, companions, autofocus, post chain, frame loop
js/world/world.js           terrainH(), terrain, mountain ring + baked light map, cabin, fence, boulders,
                      grass layers, camp and tent, canvas-drawn textures
js/world/flora.js           flower geometry builder (Geo), species (far + close-up models), garden, trees
js/home/story.js           "Một ngày ở trại" (fifteen pages), the flower book (twelve kinds, with their stories), saved progress
js/core/seasons.js         the calendar and clock: SEASONS, GROW, BED_PLAN, skyAt/sunAt/partAt, WorldClock (no renderer code)
js/home/library.js         the seven books on the garden bench shelf (classics, a reading-notes book, the valley's own books)
js/home/cabinroom.js       the room inside the cabin (its own render layer), its lights, and what you can walk through in it
js/home/dwelling.js        living in the cabin and the tent: places to settle (poses), the stove, tea indoors, the tent's inside
js/core/controls.js        the keys (one table, changeable, swaps), drag speed, inverted look; translate(key) for main.js
js/audio/music.js           the synthesised violin (string + body + bow + vibrato) and the phrase scheduler; MUSIC_MODES
js/ui/map.js             the map (SVG in world coordinates): marks, filters, two views, you; choosing a place sets the compass
js/ui/album.js           the photo album in IndexedDB: capture (3D view only), thumbnails, captions, stars, delete, limit
js/ui/writing.js         "Sổ viết": your own writing in IndexedDB, autosave, plain text, rename, delete, .txt, export/import
js/world/weather.js         the weather state (kinds, durations, season odds, blend, "always clear", the room host's word)
js/world/trail.js           "Lối lên đồi đông": the short walk's stops, the compass, the card on the hill
js/home/memories.js        the journal's memories, built from what the save already holds once
js/world/fishcamp.js        the fishing places fitted out: plank landing, stool, tackle box, bucket, spare rod, net; the pond's sign and lantern
js/world/river.js           the footbridge over the river (a deck you stand on, rails that are walls) and the boulders with foam in the riffle
js/sky/constellations.js  the constellation figures (J2000 stars and lines), data only: shared by the valley overlay, Thiên đồ, the telescope
js/atlas/            Thiên đồ, the star game as a place of its own: data.js (lines, chapters, dossiers), atlas.js (screens, the three
                      mechanics, hints, undo, resume), art.js (black-figure plates), workshop.js (your own figures, import/export)
js/observatory/      Đài thiên văn: observatory.js (place/time bar, planner, all-sky chart, charts, log, scope and model launch),
                      space3d.js (constellations at their measured distances), lessons.js (six interactive lessons)
js/app/              parts moved out of main.js, each a factory taking what it needs (ctx): party.js (walking
                      together), compass.js, skylabels.js, collision.js (blocks and walls), stroll.js (Dạo vườn),
                      notes.js, skyplaces.js (Thiên đồ / Đài thiên văn and the valley stepping aside), quality.js
                      (tiers and detection), meteors.js
js/ui/shelfui.js         the bench shelf and the page (moved out of main.js): spines, page, contents, turning
js/ui/account.js         "Tài khoản và sao lưu" in the menu, and the dialog that asks which copy of the save to keep
js/core/idb.js             IndexedDB (backups, photos, writings), storage use, error words; keepBackup/listBackups
js/animals/corgi.js           Bơ the camp corgi: capsule model, vertex-colour coat, four-beat gait, a small mind of its own
js/animals/cat.js             Choco the camp cat's body: one skinned mesh, a tabby coat in vertex colours, fur shells up close, poses, steering
js/animals/catmind.js         Choco's mind: drives, behaviours as generators at a fixed 8 Hz, seeded, what you offer it, bond and memories
js/animals/catprops.js        Choco's shelter, scratching post and water bowl by the cabin; the ball of wool
js/home/pastimes.js        tea by the fire (stool, tray, kettle, steam, its little state machine) and the decorations you may choose
js/fishing/fishdata.js        the 18 fish of the valley + 8 reference pages (data only, sources), the fishing spots, drawFish()
js/fishing/fishmodel.js       procedural fish: lofted body per family, ribbed fins, painted coat (canvas), cached per species
js/fishing/fishing.js         rod, line, float, ripples; the fishing state machine (aim, cast, wait, hooked, landed, release)
js/fishing/fishui.js          the fishing card, the tension meter, the catch card; writes the catch into the save (once)
js/fishing/fishbook.js        "Bách thư cá" in the journal: list, filters, search, species pages with a turning model
js/ui/journalnav.js      the journal's tabs (ARIA tabs, keyboard)
js/sky/astro.js           the computed sky: observer, the season's nights, GMST, Sun, Moon, planets (Standish), targets
js/sky/skyinfo.js         what the observing log says about each telescope target, with sources; the Pleiades' nine
js/sky/telescope.js       the telescope on the south hill (3D) and the eyepiece view (Canvas2D), finder, eyepieces, focus
js/sky/orrery.js          "Đài mô phỏng": Sun, planets, Earth (tilted axis), Moon; its own scene, drawn instead of the valley
js/sky/myths.js           two Greek myth lines (Perseus/Andromeda, Orion/Scorpius): chapters, tale vs sky, sources
js/sky/skybook.js         the journal's sky tab (observing log, myth chapters) and the chapter cards in the star game
js/ui/menu.js            the one menu (dialog, six groups, search, settings hosts, icons) and the HUD popovers
js/ui/menucontent.js     what each menu group shows, built from the real state; the search index
js/animals/nametag.js         the "Choco" name card over its head (HTML overlay)
js/animals/snowman.js         Bấc the winter snowman (an original character), his snow bank and the straw bed the animals sleep on
js/world/movers.js          the per-frame shadow map for things that move (the corgi, companions)
js/core/store.js           the save: one versioned JSON document in localStorage, schema-cleaned, export/import
js/core/cloud.js           a copy of the save on Supabase (anonymous user, RLS), and the opt-in telemetry line
js/boot.js            the page's entry: a short look at the cloud copy, then imports main.js
js/core/layout.js          world coordinates (CABIN, CAMP, GARDEN, BOUNDS) — imports nothing
js/sky/game.js            constellation game (firefly, stardust, storms, wishes, save)
js/sky/lore.js            astronomy journal text per constellation
js/core/net.js             opt-in WebRTC rooms (PeerJS), all inbound data validated
js/audio/audio.js           synthesised wind, fire, pad, chimes, birdsong, footsteps, stream
js/shaders/*.js       GLSL as JS template strings (see below)
tools/shot.sh         screenshot through headless Chrome (virtual time)
tools/drive.mjs       drive headless Chrome over the DevTools protocol (real time, real keys)
tools/check.mjs       one suite per part (walk, story, cat, home, world, menu, weather, trail...) — see Testing
tools/cloud-live.mjs  RLS on the real Supabase project with two anonymous identities (fetch, publishable key)
tools/perf.mjs        nine scenes, A/B interleaved, display cap lifted: mean/median/p95/p99, JS and draw time, calls, tris, passes
tools/hitch.mjs       long frames after things done for the first time (cabin door, winter...), and programs built
tools/costs.mjs       what each part of the picture costs: the frame time with one part switched off at a time
tools/audio-probe.html renders every sound layer offline and prints level and spectrum
tools/syntax.mjs      parses every module; fails if anything but store.js touches localStorage
tools/guard.mjs       no private books, secrets, media files or unpinned actions (the repo, or a deploy package)
eslint.config.js      lint (dev only): undefined names, unreachable code, eval
tools/fish-lab.html   every fish model side by side (?only=id,id&yaw=&pitch=&w=&ch=)
supabase/schema.sql   the tables and RLS policies, as run on the owner's project
package.json          dev scripts only (npm run serve | syntax | check | fps); the site has no dependencies
```

Shaders: `common` (noise), `sky`, `milkyway`, `aurora`, `terrain` (+ `curvesGLSL`: `terrainH`
mirrored from JS, and the shared meadow helpers), `water`, `grass`, `tulip` (all flowers +
blossom/leaf cards), `mountains`, `light` (static sun shadow map + cloud shadows), `fire`,
`post` (final grade, lens blur, glow sprites).

## Seasons, time of day, and the save

- **Time is one number**: `WorldClock.hour` (0..24) in `seasons.js`. `skyAt(hour)` gives `day`
  and `dusk` from the `SKY_KEYS` table, `sunAt(hour)` gives the sun direction (up in the east,
  over the south, down in the north-west), `partAt(hour)` the named part of the day (Bình minh,
  Buổi sáng, Buổi trưa, Buổi chiều, Hoàng hôn, Ban đêm). By default the clock **runs by itself**
  from the visitor's own time of day: a day and night take `DAY_SECONDS` (16 minutes) and each
  dawn is the next season. The owner asked for this instead of buttons: the dock has one
  slider (`#timeSlider`), a run/stop chip (`#autoDay`, saved as `settings.flow`), and the
  clock chip in the quick bar (`#qTime`, also the N key) runs time forward to the next of
  morning / sunset / night (`PHASES`, `clock.setPhase`). `?time=`, `?hour=` or `?season=` in
  the address pin the clock (it does not run). The star game holds the clock (`clock.hold`).
  `applyDay()` in `main.js` turns the clock into every light, fog and sky value each frame,
  then calls `applySeason()`. `clock.weights` is the season blend (sums to 1).
- **The shade line** (`sunReachAt` in `light.js`, used inside `sunShadow`/`sunShadowSoft`): when
  the sun is low, each place sees it or not past the crest toward the sun. `ridgeFor()` in
  `main.js` walks out from the camp along the sun's bearing over `terrainH + mountainRise` and
  keeps the crest seen highest (`uRidge`: its height and distance; cached per third of a degree);
  the shader compares the sun's elevation with that crest seen from the spot, so the shade
  creeps across the valley from the sun's side instead of switching off everywhere at once.
  `uSunFlat.w` turns it on (medium/high); on `low` the old single factor `uSunReach` is used.
  The three.js sun lamp gets the value at the viewer. The crest is the one seen from the camp:
  far east/west of it the line is an approximation.
- **Sunrise is not sunset**: `uMorn` (in `shared.aurora`, 1 before noon) switches the low-sun
  colours: `DAWN_SUN/AMB/FOG` in `main.js`, the dawn palette in the sky (`daySky`) and in the
  water's reflection; the mountains read their own sunrise visibility map (`uMtnDusk.g`, baked
  for the 6:24 sun) instead of the sunset one (`.r`).
- Shaders see the season as `uniform vec4 uSeason` (declared in `curvesGLSL`, so terrain and
  grass get it together; mountains and the grass fragment declare it themselves) and sunset
  as `uDusk` (declared in `auroraGLSL`, part of the `shared.aurora` group). A material that
  includes `curvesGLSL` **must** be given `uSeason` or its meadow goes black.
- **Several flowers per season** (the owner asked for many kinds, and for the beds not to look
  like ruled stripes): `GROW` in `seasons.js` says how far up each planting is in each season.
  The beds in front of the camp are ribbons that wind (`bedWarp`, mirrored in GLSL in
  `terrain.js`), planted in drifts: `BED_PLAN` + `bedFlowerAt(season, x, z)` give a low edging
  kind in broken runs and taller kinds in patches chosen by damp (`bedWet`: down toward the
  stream) or dry ground (up by the camp). Spring tulip/daffodil/muscari, summer
  lavender/poppy/cosmos, autumn mum/daisy/cosmos, winter heather/snowdrop. `patchTone` gives one
  colour to a drift. Clipped evergreens (leaf cards) and small stones sit among the beds.
  `flowerHere()` in `main.js` uses the same functions, so the flower book agrees with what is planted.
- **The flower walk** (`walkBed`/`walkFlowerAt` in `flora.js`): deep borders both sides of the
  walk from the camp to the rose arch, a crescent in front of the arch and a carpet round each
  cherry tree, planted with a flower for **every** season at every place (plantings `g*` in
  `GROW`). The owner asked for that corner to overflow with flowers all year. Later they found
  the garden itself too bare, so `walkBed` now also covers low kinds under the rose ring and
  every bit of the garden's open ground outside it (not the walks, the lavender block, the
  sunflower field, the arch or the trunks), sown with the same mix (`want = 16000 * scale`, about
  nine plants a square metre on high). The rose ring is planted closer (50/62/75 bushes).
  Cost (780M): garden view high 36.3 → 31.8 fps, bench 34.0 → 31.8, day view high 42.6 → 39.0,
  medium 63.7 → 58.9. A first try with half as much again cost a quarter of the frame rate.
- Off-season plantings are switched off whole (`mesh.visible`, in `applySeason`); that is what
  pays for the extra flowers. `group.userData.meshes[name]` lists each planting's meshes. The garden has sunflowers
  in summer only, and the rose ring is tinted into red camellias in winter (`uTint`).
  Each planting is made by `plant()` in `flora.js` and exposes `{uGrow, uTint}` through
  `group.userData.grow[name]`; names must match the keys of `GROW`.
- The sun moves all day. The shadow map is redrawn when the sun has moved a twentieth of a
  degree or the season is changing (`shadowSettle` in `applyDay`, at most every other frame):
  about eight times a second while time runs, in steps too small to see. It used to be a third
  of a degree twice a second, and the owner saw every shadow judder; on the 780M a redraw does
  not lengthen its frame (measured with `renderer.shadowMap.render` wrapped). The casters'
  depth materials hold the wind still (`uTime` frozen at 0), or a crown or a flower would be
  caught in a different gust at each redraw and its shadow would flicker. The shade-line crest
  (`uRidge`) eases toward each new value instead of jumping. Indoors the stove's shadow is
  redrawn every frame.
  The mountains carry three baked visibility maps (`uMtnMap.a` for the 9:00 sun, `uMtnDusk.r` for
  the 17:36 sun, `uMtnDusk.g` for the 6:24 sun) blended by `uDusk` and `uMorn`.
- **Winter**: snow lies on the tops of built things (`snowy()` in `main.js` adds a few lines to
  every outdoor `MeshStandardMaterial`: white where the surface faces the sky, ragged by noise,
  driven by `uSnowCover` = the winter weight; chained after any `onBeforeCompile` the material
  already had, with its own `customProgramCacheKey`). The stream freezes (ice in the terrain
  shader's water branch: grey-blue, cracks, snow toward the banks, a steady dull sheen; the
  moving water is not even computed in full winter), goes silent, and can be walked on
  (`wetAt` is false in winter).
- **Underfoot from above** (terrain shader, `under`): near you and looking down, the ground is
  painted as an undercoat of short shoots (one per cell, three cell sizes, random angle and
  length), so the eye finds grass between the blades, not bare earth. Every tier (low most
  needs it); only near, downward-looking pixels pay for it.
- Cherry trees: `growCherry()` builds real forking limbs; blossom cards hang along the twigs
  and slide from blossom to leaf with `uLeaf`; colours per season come from `CROWN` in `main.js`.
- **The save** (`store.js`): `store.get('table.field')` / `store.set(...)`; the schema at the top
  of the file is the single list of what persists. Adding a field means adding it there.
  Old separate keys are migrated once. `tools/syntax.mjs` fails if any other module uses
  `localStorage` directly. `doc.t` is when the progress last changed (not `cloud.*`, not the
  quality tier); `store.onChange`, `syncDoc()` and `adopt()` exist for cloud.js.
- **The cloud copy** (`cloud.js`, offline-first): the first change after the game starts signs
  in anonymously (`signInAnonymously`) and uploads `store.syncDoc()` (no session, no quality tier)
  to `saves`, a few seconds after the *first* change of a burst (walking changes the trek log all
  the time, so a restarting debounce would never fire), with retries backing off to 5 minutes.
  supabase-js keeps its session through a storage adapter into `store` (`cloud.auth`, never
  exported). The newer copy wins by `doc.t`, the edit time inside the save, not by Postgres'
  `updated_at` (an old offline session uploads late). `boot.js` gives a visitor who has synced
  before up to 1.5 s, online only, to take a newer cloud copy **before** main.js reads the save;
  if it arrives later, uploads stop and the dock says "tải lại trang". The dock row "Dữ liệu" shows
  the state in one small line. Honest limit: an anonymous identity lives in the browser, so
  clearing site data loses access to the copy and another device is another user; real
  cross-device sync needs the login the owner plans.
  `?debug=1` (all the test tools) switches the cloud off unless `&cloud=1`; `?cloud=0` always does.
- **Telemetry** (`settings.telemetry`, **off by default**, a switch in the dock): after 60 s of
  measured play, one row: `tier`, `avg_fps` (the windows `adaptQuality()` already measures, after
  two warm-up windows, hidden-tab gaps skipped), `gpu` (WEBGL_debug_renderer_info), `day_night`,
  `season`. Sent through a second supabase client with no session, as `anon` (the only role the
  table lets insert; a signed-in client would be refused by RLS). Once per visit, three tries.

## How the picture is put together

- **Mountains** (`createMountains`, `bakeMountainMap`): a ring mesh plus a map baked once at
  load — rg: smooth normal, b: hollows (occlusion), a: sun visibility found by marching
  toward the sun across the height field. The shader never uses vertex normals. Rock detail
  is derivative bump mapping whose octaves fade once they are smaller than a pixel.
- **Meadow**: `meadowColor()`, `rockMask()` and `tulipBed()` live in `curvesGLSL` and are used
  by **both** the ground shader and the grass vertex shader, so blades and ground agree.
  Grass is three nested wrap-around tiles (fine near, main, coarse far) built by
  `createGrass(shared, rng, layers, cabin, roofCount, msaa)`; `shared.uGrassFar` tells the ground
  how far out real blades reach. Each instance is a **card four blade-widths wide**, and the
  fragment shader cuts three slender blades (or two and a seed stalk) out of it per pixel, with
  alpha-to-coverage when there is MSAA (`A2C`) and a hard cut otherwise. Three times the blades
  for the same vertices; frame rate did not move.
- **Built things** (cabin, tent, boulders, fence, companions) are `MeshStandardMaterial`, lit
  by three.js lights. `applyDay` matches those lights to the shader uniforms by day
  (three divides by π: `sunLight.intensity = 9.1`, `hemi.intensity = π`). If you change
  `SUN`, `DAY_AMB` or the lights, change both or the cabin and the grass will disagree.
- **Flowers**: tulips, roses and sunflowers have a far model and, on `medium`/`high`, a close-up
  model swapped in within `LOD_NEAR` (7 m). Both share instance buffers; `LOD_NEAR`/`LOD_FAR` defines make
  each vertex shader drop the other's flowers. `aInfo.x` kinds: 0 leaf/stem, 1 tulip petal,
  2 seed disc, 3 rose petal, 4 ray petal (sunflower, daisy), 5 yellow disc. Seed discs carry
  radial UVs and the shader draws the florets as 21 + 34 crossing spirals. Roses are planted
  as bushes (several canes per root). Butterflies are points drawn in `butterflyFragment`.
- **Stems curve** (the owner called the flowers stiff and "straight from the centre"): `Geo.tube`
  has several rings, the vertex shader bends every plant by `bend * y²` (wind + its own lean)
  and tilts whatever grows on the stem by the slope at that height, so a bloom on a leaning stem
  faces the way it leans. `Geo.petal` also sets every petal and leaf slightly off its ideal
  angle and size. New species (`daffodilGeo`, `poppyGeo`, `cosmosGeo`, `mumGeo`, `snowdropGeo`)
  have one model each, no close-up model.
- **Things to do at camp** (all saved through `store.js`):
  the fire burns down in about three minutes and goes out (`fire.level`); feeding it takes wood
  (`fire.wood`, up to 4, filled by walking past the woodpile beside the tent) and being within
  12 m. Flowers met by day go into a satchel (`story.satchel`) and are pressed into the book
  only back at the tent. The cabin porch offers "Vào nhà nghỉ" (E): a fade, a page of text and a
  reading from the book, the clock moves to the next part of the day (overnight = next
  season if the clock runs), and the veil lifts **inside the room** (`enterRoom`): you walk
  about in it (slower, `room.confine` keeps you off the walls and furniture) and "Rời nhà · E"
  by the door (or Esc) fades you back out onto the porch (`leaveCabin` → `leaveRoom`). The garden bench (`GARDEN_BENCH`: back to the cherry trunk, looking
  west through the arch) offers "Ngồi đọc sách" (E): a little shelf of seven books (below).
  Everything leaves a line in the camp diary (`story.log`, short ids rendered by `logText`).
- **Sky and ground are tied**: `THREADS` in `lore.js` link each constellation to a flower (same
  season or a shared name); the thread shows once the flower is pressed and the constellation
  picked out or woven. At night the compass and the story card suggest a constellation
  (`starHint`). `LORE[id].deep` opens only when the figure is woven.
- **Star game difficulty** (`weaveRules(stage)` in `game.js`): `game.stage` is saved; guide lines
  go at 2, the gold hint at 4, wrong strokes unravel the weave from 3, a dawn bonus clock from 5,
  hidden stars from 7. `WEAVE_ORDER` runs simplest first. Each woven figure leaves a keepsake
  star above it for good. `?debug=1&stage=N` starts N figures in.
- **The shelf and the page, as drawn** (`renderShelf`, `spineArt`, `renderPage`, `jumpPage` in `main.js`;
  CSS under "the shelf" in `style.css`): two boards, the books in four groups by `kind` with a
  brass plate each (`SHELF_GROUPS`, `SHELF_TIERS`); the shelf scrolls if it outgrows the panel. Each
  spine's cloth and device is painted once on a canvas (`spineArt`: lozenge for classics, stitches and
  a label for the notebook, a picture per valley book, a plain block for `licensed`); the caption
  under the shelf names the book under the pointer; a ribbon marks the one last read. The page:
  running head, centred chapter heading with an ornament (a quiet one on "(tiếp)" pages, class
  `cont`), a drop cap, `licensed` books set like print (first-line indents), the others in spaced
  blocks (`p.gap`); quotations (`#bookQuote`, `[[q]]`) in a tinted panel with a rule in the book's
  colour; a folio and a thin progress line; a contents list (`#bookToc`, books with 4+ headings).
  `--lamp` on `#book` is the bench lantern's level (`benchLamp`, set in `applyDay`, pushed from
  `updateActions`): a warm light on the shelf and the page at night. Keys, `audio.page()`, the save
  (`read.at`, `read.book`) and the ids `check.mjs` reads (`#shelf .spine[data-book]`, `.spine-mark`)
  are unchanged.
- **The bench shelf** (`js/home/library.js`, UI in `main.js` around `renderShelf`/`openVolume`/`turnPage`):
  seven books, three kinds, and the owner's copyright rules decide what each may contain:
  - `classic` (Walden; Meditations in George Long's 1862 English): authors long dead, public
    domain. Each quotation is **verbatim**, copied from the Project Gutenberg plain text named
    in `src` (Walden #205, Long #15877) and checked word for word when added; chapter or
    book.section in `ref`. The Vietnamese under it is our own free rendering, labelled
    "chuyển ý", never presented as a published translation. Add a quotation only after
    checking it against the source text.
  - `notes` ("Ghi chú bên lửa trại"): books still in copyright (Kahneman, Sagan, Hawking,
    Carson). Only the real title and author, plus a reading note in the voice of a fictional
    guest. **Never** copy, translate or closely summarise such a book.
  - `vale`: the valley's own books, written for the site (Bà Vân's flower book, Ông Khải's sky
    book, the visitor's camp diary). They are built from what has been done (`build(ctx)`), so
    they grow; locked pages say how to unlock them, so no book is ever empty.
    "Sự tích thung lũng Aurora" (`legend`, `taleBook`) is the valley's own legend, told by "the
    fire-keepers": **an original tale**, the owner's rule is that it must not borrow, retell or
    closely echo any real myth (Greek, Vietnamese, Norse...). Nine pages: the mountains that sat
    round the earth's fire (the fjell ring, the bowl), the stream and the winding beds (`bedWet`),
    bà Hạt the seed-seller who planted a kind for every season and the three cherries (the
    `THREADS.uma` line), the aurora as the ground's breath, ông Kim the tailor who stitched the
    frayed figures back with a lavender needle (the `THREADS.lyr` line; a woven figure's keepsake
    star is "the knot"), the cabin, bench lantern and fire ring, the threads, and a last page
    that hands the tale to the visitor's diary. Pages open on: 1 flower pressed, 3 pressed, a
    constellation met, one woven, a cabin rest (`story.done` or an `r:` diary line), one thread
    found; the last when all are open. Keep it consistent with the world if the land changes.
  Where each book was left is saved (`read.at` = `['id:page', ...]`, `read.book`); arrow keys
  and A/D turn pages while reading (they do not walk). The paper grain is drawn on a canvas
  once (`paintPaper`); a page turn has a sound (`audio.page()`).
- **The bench corner**: `benchNook()` in `flora.js` plants the four-season walk mix right round
  the bench (seat, feet and a narrow way in kept clear), two-plus clipped box balls (`gShrub`),
  cherry petals lying on the ground and the seat in spring (`gFallen`, an InstancedMesh with a
  canvas-drawn petal), and a lantern on a post (`garden.userData.lantern`: a real
  `PointLight` for the built things, plus `uLampLight` so the ground, grass and flowers get the
  same warm pool; lit from dusk in `applyDay`).
- **The cabin room** (`cabinroom.js`): a log liner (one inward-facing extrusion), plank floor,
  tie beams and rafters, a cast-iron stove with its door open on a shader fire, bed and quilt,
  the table with the notebook, a candle and a mug, a shelf, a rag rug, a rocking chair and the
  dog's cushion. Textures are canvas-drawn (floorboards, quilt, rug, the notebook's pages). Every
  mesh **and light** in it is on `ROOM_LAYER` (1); `enterRoom` switches `camera.layers` to it, so
  outside the room costs nothing and inside nothing of the valley is drawn, not even the sun's
  shadow pass. The windows are a painted view (sky, ridge, meadow coloured from the hour), not
  the real valley. Light: the stove's `PointLight` (the only shadow caster, a cube map redrawn
  every third frame while you are in, its position jittered with the flame so the shadows of
  the chairs and the dog move), a non-shadow bounce light, the candle at night, a spot light
  per window by day, a hemisphere fill. `room.update` runs from `applyDay` only while inside.
- **Bơ, the corgi** (`corgi.js`, wired in `main.js` near `BLOCKS`): capsules and spheres on
  pivots like the companions; coat colours are baked into vertex colours from where each vertex
  sits on the dog (`coat()`), with a `sheen` on medium/high. Gait: each leg has a stance/swing
  cycle; a four-beat walk (LH, LF, RH, RF) blends into a diagonal trot with speed; the body bobs
  twice a stride, the head counters it, the knee bends in the swing. States: idle (looks round,
  sniffs), walk, come (trots over when you arrive within 9 m, or now and then), sit, follow (a
  little way, if you walk off while it sits with you), lie, sleep, happy (petted). Home is between
  the fire and the cabin (radius 7). At night it lies by the fire (or on the porch if the fire is
  out); if you go into the cabin it comes in, asleep on its cushion by night. "Vuốt ve corgi · E"
  within 2 m: hops, wags, a synthesised bark and pant (`audio.bark`), a diary line `c:<season>`.
  On low its pose is worked out at half the frame rate and the coat has no sheen. Test hooks:
  `?room=1` starts inside, `?dog=run` keeps it trotting to and fro; `__av.corgi.walkTo/hold/free`.
- **Bấc, the snowman** (`snowman.js`, wired in `main.js` after the cat): the owner asked for Olaf
  from Frozen; that is someone else's character, so this is **an original one** and must stay so (no
  name, look or lines borrowed from a film). Three lumpy snowballs (vertex colours, a canvas-drawn
  bump map on medium/high), pebble eyes and smile, a carrot, twig arms, a knitted scarf (canvas),
  an upturned terracotta pot of bà Vân's for a hat. Named after the north wind he stands against
  (gió bấc); cheerful, proud of the job, loses count of snowflakes, "goes to work as the stream" in
  spring. He stands behind the fire at (2.2, -6.6) with a low crescent of packed snow and a straw
  bed (`SNOW_REST`), inside the 3.6 m ring round the fire where no bed is planted. `setWinter(w)`
  (from `applySeason`) shows him when the winter weight is over 0.5, grows him as it settles, and
  switches his entries in `BLOCKS` on and off (radius -9 = off; `CAT_BLOCKS` shares the same arrays).
  He does not move: he is in the sun's static shadow map, **not** in `movers.roots` (if he is ever
  animated, move him there). On winter nights `petRest(animal)` hands the dog and the cat his straw
  as `rest` instead of the fire: nothing in `corgi.js`/`cat.js` changed for it. `snowman.entry(x, z)`
  first sends an animal that is behind the bank round the end of it (their walking is straight-line
  and they stuck on the bank before). "Chào Bấc · E" within 2 m: one of six lines, a chime, diary line
  `s:<season>`. There is no weather system: "wind or snow" in the request became "winter weight > 0.6".
  Test hook `__av.snowman`; `check.mjs story` covers summer/winter, the greeting, the block, the bed.
- **Mầm, the little snowman by the garden bench** (`benchSnow` in `main.js`): the owner then asked for one at the reading place too. The same builder at 0.68 size with `bank: false` (no snow bank, no straw), his own name and five lines (he keeps the bench and likes being read to), winter only, in `BLOCKS`, 2.8 m in front of the seat and a little left so the reader sees his face. "Chào Mầm · E" (`snow2`), diary line `n:<season>`. Also original; the request named Olaf again and the answer was the same. He stands among the winter camellias: stems poke round his base. Looked at on high only.
- **Choco, the cat** (`cat.js`, wired in `main.js` next to the corgi): the owner asked for a cat
  with Bơ, "thực tế 100%". Built the most realistic way this project allows (code only, no image
  or model files, no new library): **one `SkinnedMesh`** merged from pieces hung on 34 bones
  (two spine bones, chest and loin, so the back rounds when it sits; 3-joint legs; nine tail
  bones); at each joint the skin is shared half and half between the bones, so it bends as one.
  The coat was repainted after a photo of the owner's real cat: a plump grey-brown mackerel tabby
  (taupe ground `BASE`, brown-black stripes down the flanks, a line along the spine, ringed legs and
  tail, mask lines on crown and cheeks, pale bib, belly, muzzle and feet; amber eyes greenish at
  the rim, pink nose), all in `coat()` as vertex colours. Vertex colours only show a stripe where
  there are vertices, so the trunk's profile is resampled (61 rings) and limbs are lathed capsules
  with rings every 8 mm (`capsule`); the colours are darker than they look in a picker because
  the sun lifts them. Plumper: wider trunk, fuller cheeks, ruff and haunches, legs set wider,
  loaf/sleep 5 mm higher; same 34 bones. on medium/high a faint
  sheen and **fur shells** (6 on high, 3 on medium, 2.7 mm, strands hashed from the rest position)
  shown only within 2.6 m / 1.8 m. Eyes: painted iris, a pupil that is a slit by day and round at
  night (`ctx.light`), an additive cornea and a glint, lids that blink, slow-blink at you, close
  asleep. Nose, mouth line, whiskers (lines, lit by `ctx.light`), ears that twitch on their own and
  flatten when the dog bustles past. Poses: stand, sit (tail round the feet), loaf, sleep, stretch
  (after a nap), groom (licks the right forepaw, wipes its face), and (the Choco round, below)
  crouch (drink, sniff), stalk, pounce, scratch (up on the post), knead, curl (turning round before
  lying down), rub (leaning into you as it walks round you), a yawn (`jaw` bone + `maw` lining), a
  head tilt. It keeps off `CAT_BLOCKS` (BLOCKS plus the two sitting logs, `CAMP_SEATS` from
  world.js, plus its post and bowl). Shell fragments discard NaN (a zero normal once blacked out
  the post chain); a per-vertex `furK` gives each part its fur length (none on the ears, which
  used to grow a spiky fringe). Test hooks: `__av.cat.walkTo/hold/free/place` (hold/walkTo stop
  the mind deciding; it still senses), `?debug=1&eye=0.36` sets the walker's eye height. Honest
  limit: it is a careful procedural model, not a scanned cat; up close the legs read as smooth
  tubes, the fur as a short velvet, and there is no foot IK on slopes.
- **Choco's life** (the owner asked for a cat that is "cực kỳ dễ thương", with its own day,
  character, memory and a natural bond with the player; nothing to tend, nothing to lose):
  - **The mind** is `catmind.js` (`createMind(cat, env)`; `cat.js` is only the body and calls
    `cat.brain`). It thinks at a fixed 8 beats a second with its own seeded random numbers
    (`?debug=1&seed=N` fixes the seed), so behaviour does not depend on the frame rate. Each
    behaviour is a generator (walk there, curl, sleep until...); `mind.lock` marks stretches
    nothing spontaneous may cut (a leap, lying down, a stroke it accepted). Drives (energy, play,
    company, a little thirst, `tol` = how much touch it welcomes now) only weight choices.
    Priority in `urgent()`: unsafe spot (the unfrozen stream) > the dog bustling up (`yield`) >
    accepted interactions > you reading at the bench > a quiet night beside you > night / indoor
    night > far from home > (only after the current behaviour's `min`) your return (greet),
    following you, the wool. Otherwise `choose()` scores the behaviours of `B` (nap, loaf,
    sunbathe, groom, watch, wander, drink, scratch, shelter, dog, come; indoors inBed, inRug,
    inWindow, inWander, perched), damps the two last chosen, and picks by weight; `mind.reason`
    says why (debug only, `__av.catMind.debug()`). A day: wakes with a yawn and a stretch, scratches
    the post, suns itself in the morning and late afternoon (fixed open spots, not computed
    sunlight), naps in its shelter at a summer noon or any winter day, roams in the afternoon,
    looks for Bơ at dusk, sleeps beside Bơ by the fire at night (in winter on Bấc's straw, walking
    each leg round the snow bank; fire out: mostly its own shelter, re-chosen only if the fire has
    stayed changed for 20 s).
  - **Steering** (`cat.js` `steer`/`move`): round any circle across the way (always the same side
    of the same obstacle), a detour when it stops getting closer, `cat.blocked` after two failed
    detours (the mind then cools that behaviour and picks another). `ctx.safe` keeps it out of
    the unfrozen stream (a cat already in the water may step anywhere, to get out). Routes are
    waypoint lists (`cat.follow`): the way to the bench is the gravel walk under the rose arch
    (`benchRoute` in main.js). It does not jump: the rocking chair is reached only by being put
    there under the door's fade.
  - **Its things** (`catprops.js`): a shelter with straw, a rope scratching post and a water bowl
    beside the cabin by the porch (cabin frame x 3.1-3.7, z 4.6-6.0: in the unplanted strip and
    outside the cabin's blocking circle, which once pushed the cat out of its own shelter); the
    bowl turns to ice in deep winter and it does not drink there then. A wicker basket under the
    shelf in the cabin (`room.catBed`; `room.confine(x, z, r, pet)` lets only the cat step in) and a
    spot under the end window (`room.catWindow`; the window is painted, so it looks out at nothing
    real). The ball of wool (`createToy`) is one reused mesh: rolled from your feet toward the cat,
    friction, bounces, a 3.2 m leash, put away 7 s after a game or 45 s untouched.
  - **You and it**: beside it "Choco · E" opens `#catMenu` (1-6: vuốt ve, chìa tay làm quen, gọi,
    chớp mắt chậm, lăn cuộn len, ngồi cùng); 2.4-14 m away, in view and nothing between, "Gọi Choco
    · E". `mind.can(kind)` greys a button with the reason (range, cooldown, asleep, through a wall,
    not in the same place); `mind.offer(kind)` returns the line shown. It may refuse: strokes use
    up `tol`; low, it turns its head and flicks its tail; twice in 40 s, it walks off (`avoid`).
    Asleep it is not woken by strokes or calls. The door: the cat comes in with you only if it was
    within 16 m of the porch (`cat.inside` is its own place; out of your place it is hidden and
    offers nothing); put down asleep it sleeps on (`mind.moved`). The door wins over the cat for E.
    "Ngồi cùng" lowers your eye to about 1 m; any step stands you up.
  - **Bond and memory** (`store`: `cat.bond` 0-100, `cat.marks`, `cat.habits`, `settings.tags`):
    each kind of thing counts less when repeated (halves every 4 min), no more than 6 points per
    10 min, and nothing decays. Levels at 12 and 45 change distance, greeting, following, the slow
    blink and the night beside you; never whether you may stroke it. Seven moments (`MARKS`: hello,
    sun, play, buddy, place, reading, night) are recorded once each with a diary line `q:<id>`;
    habits (`HABITS`) only when you could see it. The journal's "Choco" section is words only.
  - **Name card** (`nametag.js`, `#catTag`): an HTML overlay (sharp text, no draw call, not in a
    photo, hidden in zen / star game / book / journal / when "Tên bạn nhỏ" is off). Anchored above
    the head bone, eased (slower vertically), faded by distance (7-13 m), screen edge and
    occlusion; occlusion is tested 4 times a second against the ground, the cabin walls, the tent
    and the boulders (`catHiddenFromYou`). A second line (`mind.status()`: Đang ngủ, Lim dim, Tò mò,
    Muốn chơi, Đang chơi, Muốn yên) only within 3.2 m or with the menu open.
  - **Sound**: one purr at a time (`audio.purrStop`, also at the door), a greeting trill at most
    every 30 s, a soft `audio.tap` when a pounce hits the wool; only within 9 m and in your place.
    Measured nowhere and listened to by nobody.
  - Tests: `node tools/check.mjs cat` (28 checks: the card shown/hidden near, far, behind you,
    behind the cabin, in zen, switched off; strokes accepted then refused then it walks off; the
    bond cap; the greeting written once; asleep it is not woken; you walking off mid-greeting; the
    wool game; out of the stream; the door both ways and from the garden; the walk to the bench;
    an old save without its fields). A ten-minute unattended run (clock from 6:00 to 19:00, seed 5,
    script only, not watched on screen): 24 changes of mind in the day's order, never standing still
    more than 2 s while meaning to walk, no console error.
  - Cost (780M, 1902x984, high, `tools/perf.mjs`, A = the tree before Choco's round on :8766):
    three full interleaved runs of three rounds each, and four rounds of garden and cabin after the
    basket was taken out of the stove's shadow map. Medians identical in every scene. Means, all
    runs together: Choco up close -1.0 %, Choco by Bơ -1.0 %, winter night -0.4 %, garden +0.7 %
    (last run), cabin +2.2 % (last run). The same code measured against itself moves the mean by up
    to 6 % run to run (frame times land on 6.94 ms steps at 144 Hz), so "within noise, under 5 %"
    is all this shows. Medium and low were not timed (looked at once each).
  - Not done, on purpose: jumping (no landing spots worth the risk; the chair is reached only under
    the door's fade); the window spot looks at a painted window; "sunny" spots are fixed places, not
    computed sunlight; the outdoor props are not in `SHADOW_BOXES` checks beyond one look; the
    sounds were not listened to; nobody has played it on a real phone (a 500 px wide headless
    window only). The kneading, stalking, scratching, drinking, yawning poses and the props were
    looked at in still pictures from two or three sides, the curl and the pounce only through the
    state log, not frame by frame.
  The dog's place by the fire (`DOG_FIRE`) was moved: it used to be inside the west sitting log.
- **Shadows of things that move** (`movers.js`): the corgi and companions cast into their own
  small orthographic depth map (22 m, 1024 on high / 768 on medium) around the viewer, redrawn
  every frame with only those meshes; `moverShadow()` in `light.js` multiplies it into
  `sunShadow`/`sunShadowSoft`, so ground, grass and flowers get it. They are **not** in the
  static sun map (it would freeze them where they stood). Built things (bench, rocks) do not
  receive these shadows. None of this exists on `low`.
- **Grass shade** (medium/high): the ground under the sward is shaded from the clump field a
  little way toward the sun, broken into short streaks along the sun's direction (terrain,
  `TERRAIN_Q > 0`), and each blade's lower part is shaded by the clumps sunward of it
  (`GRASS_SELF` in the grass vertex shader). Blades are still not in the shadow map.
- **Crowns and box balls cast**: `cards()` in `flora.js` gives every card mesh a depth material
  (`cardFragment` with `DEPTH_ONLY`, same cut-outs, a fuller cut), so cherry crowns throw dappled
  shade, not only the solid `shades` proxies.
- **Stories**: every flower in `FLOWERS` (`story.js`) has `tales`, shown in the journal once the
  flower has been pressed; every constellation has `tale` (`TALES` at the end of `lore.js`). The owner
  wants these true and gripping. They were written from general knowledge and not checked
  against sources: check before adding to them, and say so if asked.
- **Shadows and shade**: `sunShadowSoft` first looks for a caster (5 taps; in open sun it stops
  there), then filters with eight bilinear lookups over a radius that grows with how far the
  caster is above the point (1.1 to 5 texels): crisp at a stem's foot, soft under a crown.
  Built things use `PCFSoftShadowMap`. Where the sun
  is blocked, the sky light is tinted a little bluer (`shadeSky` in terrain, the same in grass
  and flowers) so shade is not flat grey.
- **Flower surfaces**: `gloss` in the flower fragment varies per pixel (mottle, vein grooves,
  dull thin rim, matte discs, mostly-matte leaves) and sets both the width and strength of the
  sun glint; a weak fresnel sky reflection at grazing angles; light coming through a petal is
  more saturated than light bounced off it and strongest when looking toward the sun.
- **Mountain relief at a slant**: the bump in `mountains.js` comes from screen derivatives of
  a height `h`. On foothills seen edge-on, ridged noise and tree crowns in that height
  stepped like contour terraces and square scales; they now fade with `px` sooner than the
  rest, and the baked map is read with a cubic B-spline (`mapSmooth`, MTN_Q > 0).
- **Flower plots** (`plots()` in flora.js): each planting is cut into 12 m plots (close-up
  models: 5 m), one mesh each with a bounding sphere, `frustumCulled` on, so plots off screen or
  outside the sun's shadow camera are never sent to the GPU, and close-up plots are shown only
  within reach of the viewer (`userData.near`, checked in `applySeason`). Measured first: the
  flowers' cost was nearly all **vertex** work (~10 ms of the garden frame on the 780M, barely
  less at half resolution; ~23 million flower vertices a frame in spring, half of them close-up
  models discarded one vertex at a time beyond 7 m). `THREE.BatchedMesh` (in r160) was tried on
  two plantings in the live scene (gTulip far, gMuscari) with `perObjectFrustumCulled`: it drew
  a fifth of the plants and was no faster than the instanced mesh (31.9 vs 31.9/31.1 fps for
  gMuscari; unculled 29.0), and it needs one copy of the model per plant in memory. Not used.
  Grass and flower vertex shaders use `sunShadowLite` (one tap into the movers' map, not four).
- **Flower shadows**: each planting's far mesh has `castShadow` and its own depth material
  (`flowerDepthFragment`, same cut-outs, same `uGrow`), so blooms are in the sun shadow map. Flowers sample it at their own vertices, offset toward the sun. `low` has
  no shadow map and keeps the painted row shade instead.
- **Lens blur** focuses where the view ray meets the ground or the flowers (`focusHit`) and
  stops down for near subjects. It only ever blurs what is nearer than the focus.

## The world as yours, quiet things to do, and the picture's plumbing (this round)

- **Shader warm-up** (`warmShaders` in `main.js`): three.js builds a program the first time a
  material is drawn. Measured (`tools/hitch.mjs`, 780M, high): the first step into the cabin
  stalled 3.3 s (15 programs), the first step out 0.5 s. 600 ms after the first frame the page
  now builds them in the background with `renderer.compileAsync` (KHR_parallel_shader_compile)
  for both layers, with the same lights, fog and **a render target bound** (the scene is drawn
  into the composer's buffer: no tone mapping, linear output; compiled without one they would be
  built again). The cube-shadow depth programs of the stove light and the movers' depth programs
  cannot be reached that way: one off-screen draw of the room and one forced `movers.render(...,
  force)` build them. That draw is a single 0.2-0.9 s stall about 2 s after load, while the intro
  card is normally on screen (with `?auto=` it shows). After: into the cabin 70 ms, out 0 ms.
  `__av.warm()` says how long it took. Anything new with its own material should be in the scene
  graph at load (visible or not) so the warm-up reaches it.
- **One pass fewer**: tone mapping (ACES, three's own constants) and the sRGB encode are done by
  `FinalShader` itself (`TONE_AND_OUTPUT`), three's `OutputPass` stays in the chain switched off.
  Checked pixel for pixel against the two-pass chain in three scenes: at most 1/255 apart
  (`__av.mergeOutput(false)` restores the old chain). The exposure uniform is copied from
  `renderer.toneMappingExposure` every frame; if you change tone mapping, change `post.js` too.
- **Lens pass skipped when shut**: when the aperture is ~0 (looking at something near) the lens
  pass is taken out of the chain (it cost 1.6-2.2 ms on the 780M just to copy the picture).
  Autofocus no longer hunts: a new focus distance is taken only after it has held 0.3 s (or is
  within ~25 % of the current one), and the focus moves in log distance, at most ~e^1.6 a second.
- **Shadow edges at low sun**: a texel of the sun map lies stretched along the sun by
  1/sin(elevation) on the ground; the narrowest filter radius in `sunShadowSoftMap` now grows with
  it (1.1 texels at noon, up to 3.4 near sunset), and the movers' map uses four bilinear lookups
  (it drew the cat's and dog's shadows as visible 2 cm squares, and long evening shadows as
  staircases). The sun shadow camera's size moves in 4 m steps with hysteresis and its centre
  sits on the texel grid (`fitSize` in `fitSunShadow`), so the texel size stays put for long
  stretches instead of changing whenever an edge crossed a whole metre.
- **The fire by day** is half as bright (`uDay` in the flame shader): at noon the bloom made it a
  pillar of light.
- **Adaptive quality** (`adaptQuality`, `applyShed`, `PRIORITY`): one number `adapt.shed`, steps
  aurora → lens → grass → flowers → resolution (1/8 at a time). Median of three 2 s windows, 6 s
  after any change before the next, steps back up with headroom, and a step up that has to be
  undone within 20 s sets a ceiling for the visit. Not saved. `settings.priority` (Mượt /
  Cân bằng / Đẹp) sets the target (52 / 42 / 26 fps down thresholds) and how deep it may go
  ("Đẹp": aurora and lens only). Only in automatic quality. Hidden-tab time is not counted.
  `watchDensity()` follows a change of devicePixelRatio (moving the window to another screen).
- **Display settings** `settings.priority|lens|bloom|sway` (dock row "Ưu tiên"): per device
  (`DISPLAY` in `store.js`): they do not move `doc.t`, are not taken from the cloud copy or an
  imported file, and survive a full reset. "Máy quay trôi nhẹ" switches off the camera's slow
  decorative drift; it is always off under prefers-reduced-motion.
- **Lost WebGL context**: the page shows `#glLost` and reloads when the context comes back (or on
  the button). three.js cannot rebuild this scene by itself (baked maps, render targets).
- **Indoors** the outdoor sounds (wind, stream, birds) go through one low-pass (`audio.setIndoor`).
- **Tea by the fire** (`pastimes.js`, wired in `main.js` as `pastime`): a stool 2.8 m south of
  the fire between the two sitting logs (the logs point at the fire; they are no seat to face it
  from), a tray with a clay teapot and two cups, a kettle on a flat stone by the ring. "Ngồi pha
  trà · E": you sit (camera set down, `walker.on = false`), the kettle heats only on a lit fire
  (7 s, a rising hiss), pours (2.4 s, `audio.pour`), the cup steams ~90 s and cools. E: another pot
  or get up; any step, Esc, the door, the star game end it. Diary `h:<season>` once a season,
  `me.firsts` 'tea' once. Steam is a pool of 18 sprites, reused. Choco counts it as sitting.
- **Seeing what you are doing it with** (`aimAt`, `followCat`, `CROUCH_EYE` in `main.js`): the cat
  menu opens within 2.4 m, where a cat is far below a level gaze (its head projected at y -1.9, off
  the bottom of the screen; the owner reported it as a bug: "tương tác với Choco mà không thấy").
  Opening the menu, each offer, sitting with it and petting Bơ set `view.yawT/pitchT` toward the
  animal (aimed from the eye height you are going to, a little above the middle so the menu does not
  cover it), with a slower camera follow while `aim.soft` runs; the menu crouches you to 1.3 m; while
  the menu is open or you sit with it the view follows it outside a dead zone. Any drag sets
  `aim.userAt` and the view is left alone for 2.5 s. A drag may start below `LIMIT.pitchMin`
  (it is not snapped back up). `check.mjs cat` projects the head before and after.
- **Sitting and getting up**: `#upBtn` ("Đứng dậy · Esc") shows whenever `seat.on` or a pastime runs
  (not over a book). Esc order: cat menu, then the chair's book, then the pastime, then `seat`, then the
  cabin. `setSeat(on, quiet)` says a line when you stand (quiet for doors and other seats).
- **Tea, finished**: after the pour the button is "Nhấp một ngụm · E" (`pastimes.sip(at, eye)`): your
  cup (a group with its tea, 40-sided) lifts to 42 cm in front of the eye, tips toward you about the
  level line, a quarter goes each sip; four sips empty it (`'empty'` → state `cool`, fill 0), then
  "Pha một ấm nữa". While the kettle heats the button reads "Đang đun nước…" (`wait`). The cup's
  shadow in the static sun map stays on the tray during a sip.
- **The guide** (`#guideSec`, `.howto` in the journal; `.guide` is the compass line, a different
  thing): six collapsible groups (walking, sitting and getting up, Choco, tea, the others, all keys),
  static HTML. `?` opens the journal at it (`openJournal(true, 'guide')`). Keep it in step with keys
  and button labels when they change.
- **The rocking chair** (`room.rock(a)`, `startChair`): sit beside it with E (refused if Choco is
  asleep on it), it rocks about the centre of its runners' arc, creaks at the ends of a swing;
  "Đọc sách bên lò · E" opens the shelf where you sit (`openBook(true, true)`: no walk to the
  bench, no bench diary line; the page is lit by the stove). Esc closes the book first, then
  gets you up. Diary `x:<season>` after 20 s seated, `me.firsts` 'fireside'.
- **The valley as yours** (`me` table; journal section "Thung lũng của bạn"): `me.valley` (32
  chars, `<`/`>` and control characters removed; shown in the tab title and the journal),
  `me.views` up to six 'x,z,yaw,pitch,eye' (key K or the button; outdoors only; going there is a
  short fade, `#hop`), `me.decor` 'slot:variant' for the two fixed places in `DECOR` (porch:
  pennants or red paper lanterns that glow from dusk; tent: a woven rug or two pots of flowers),
  `me.firsts`. "Đặt lại phần riêng" (`store.resetTable('me')`) clears only that table.
  Decorations cast into the sun's map (they are inside `SHADOW_BOXES`), the pots sit inside the
  tent's blocking circle, the stool and the tray are in `BLOCKS` and `CAT_BLOCKS`. They get no
  winter snow (`snowy()` is not applied to them).
- **Measured this round** (780M, 1902x984, `tools/perf.mjs`, display cap lifted, A = the tree at
  the start of this round served from a copy on :8766, B = this tree):

```
scene          copy   mean median    p95    p99  cpu50  js50  js95 draw50 run-sd  calls  Mtris
camp-day       A    28.18  27.90  38.00  45.90  37.00      -      -      -   0.69    789   6.25
               B    28.18  26.90  47.30  62.10  34.90   0.50   1.10  25.20   1.13    849   6.29
camp-night     A    38.94  38.00  58.00  62.50  47.50      -      -      -   0.84    793   7.16
               B    35.07  32.30  62.70  76.10  46.50   0.50   1.00  32.80   1.70    813   7.17
garden-walk    A    33.51  31.30  65.60  92.00  41.00      -      -      -   1.24    182   9.40
               B    32.91  31.00  75.30  92.60  38.70   0.60   1.40  27.70   0.47    188   9.64
cat-near       A    28.48  29.60  49.20  66.50  40.50      -      -      -   1.02    164   3.82
               B    23.93  22.60  45.70  55.10  33.90   0.50   1.10  20.90   0.87    163   3.82
cat+dog        A    26.05  26.50  46.80  58.00  37.50      -      -      -   1.11    103   3.27
               B    20.49  23.00  46.30  52.20  29.60   0.60   1.10  21.90   2.69    102   3.27
winter-day     A    35.52  34.30  51.80  53.20  43.50      -      -      -   0.73    710  12.02
               B    34.68  31.50  47.60  61.90  43.90   0.40   0.70  33.20   1.07    709  12.02
winter-night   A    43.17  42.40  63.40  77.00  52.70      -      -      -   2.03    594  11.30
               B    37.33  37.40  60.00  75.80  46.00   0.40   0.60  37.10   1.09    593  11.30
cabin-day      A    16.92  16.30  34.40  40.80  30.60      -      -      -   1.24    137   0.19
               B    10.00   9.70  13.90  17.00  18.30   0.60   1.00   8.20   0.48    135   0.19
cabin-night    A    16.16  15.80  33.20  35.70  30.30      -      -      -   0.60    162   0.04
               B     9.98   9.70  14.40  24.80  18.30   0.70   1.00   8.10   0.87    160   0.04

medium (same GPU and size, 3 rounds):
scene          copy   mean median    p95    p99  cpu50  js50  js95 draw50 run-sd  calls  Mtris
camp-day       A    19.93  19.00  40.30  44.00  35.50      -      -      -   0.73    825   3.57
               B    19.28  16.50  40.50  45.90  31.60   0.60   1.30  15.60   0.94    806   3.53
camp-night     A    26.29  29.30  47.30  55.00  39.10      -      -      -   0.35    795   4.04
               B    24.55  23.70  46.50  61.60  36.90   0.70   1.50  21.80   0.35    815   4.04
garden-walk    A    23.19  20.20  45.50  60.70  33.80      -      -      -   0.27    179   5.48
               B    20.01  18.00  45.30  69.60  31.20   0.70   1.50  16.10   0.82    180   5.50
cat-near       A    18.27  15.40  40.80  45.60  27.20      -      -      -   0.89    154   2.03
               B    16.13  14.80  38.00  43.60  28.00   0.50   1.10  13.50   0.43    153   2.03
cabin-night    A    12.69  12.20  18.10  22.60  23.30      -      -      -   0.83    162   0.04
               B     9.75   9.60  12.30  13.70  17.90   0.50   0.90   8.20   0.24    160   0.04

(js50/js95: the page's own logic per frame, B only (the diagnostics are new); calls, Mtris: per
frame. Hitches on first use, tools/hitch.mjs, high: into the cabin 3264 -> 69 ms, out 500 -> 0 ms,
to winter 111 -> 63 ms. p95 got worse on high in camp-day (+24 %), garden-walk (+15 %) and
camp-night (+8 %); not explained: B's runs include the start-up warm-up stall in the first
seconds and the 780M's clock moves under load; medium p95 did not get worse.)
```

  The 780M is an integrated GPU sharing a power budget with the CPU: removing work often lowers
  its clock instead of the frame time, so single-part savings measured by `tools/costs.mjs` do not
  add up and small differences (a few %) are within noise. What the removal runs did show (high,
  cumulative): by day grass ~8 ms and flowers ~7 ms of a ~31 ms frame; at night the aurora sky
  ~8 ms; lens + bloom + final grade + the empty post chain ~9 ms; in the garden view the flowers
  ~27 ms of ~31 ms. Thinning far flower plots by 10 % changed nothing measurable, so it was not
  done. Medium is what this GPU gets by default (auto-detect); see the table for it.

## Fishing, the fish book, the myths, the telescope and the model (this round)

- **The menu**: the quick bar is five chips (time, Sổ tay, Khám phá, Đi cùng bạn, Tuỳ chỉnh). "Khám phá"
  (`#explore`, key X) groups what there is to do: Quanh trại (Dạo vườn `#qStroll`, Tự lia máy, Tới bờ
  câu cá, Tới kính thiên văn: these set the compass on the place with `setGuide`, they do not
  teleport), Bầu trời (Hình chòm sao, Trò dệt sao, Chuyện thần thoại, Đài mô phỏng), Ghi lại (Chụp ảnh
  `#qPhoto`, Lưu góc, Sổ tay). The old ids are kept (main.js finds them). The dock ("Tuỳ chỉnh") is
  unchanged. The journal is tabs (`journalnav.js`): Hành trình, Bách thư cá, Bầu trời, Thung lũng của
  bạn, Hướng dẫn, Dữ liệu; `openJournal(true, 'guide' | 'sky' | 'fish:<id>' | <constellation id>)`
  picks the tab; closing returns focus to whatever opened it. Esc closes, in order: Khám phá, the cat
  menu, the journal, fishing, the chair's book, a pastime, a seat, the cabin. The telescope and the
  model take the keys while they are open. Paper-card style (cream #f3ead6, forest #2f4a3a, wood
  brown, lamp gold) for Khám phá, the catch card, the myth page; the journal itself stays dark glass
  with a cream active tab. Not done: the dock was not restyled.
- **Where the fish list comes from**: the University of Oulu's Northern-nature page lists 18 fish of
  Enontekiö (68.4°N, citing Järvinen & Lahti 2004). Those are the valley's 18 catchable species
  (`FISH`); 8 more (`EXTRA`: two North American chars stocked in Lapland, zander, bream, tench,
  crucian, eel, smelt) are reference pages only, each saying why it is not here. Sizes, weights,
  environment, IUCN line: read from each FishBase summary page (Nov 2026). The texts are ours.
  FishBase now files the alpine bullhead as *Alpinocottus poecilopus* (its URL still says Cottus).
  Bite tables, hours, seasons and the size range drawn are **game rules**, shown as "Trong Aurora Vale".
- **Spots** (`SPOTS`, worked out from `streamX/streamW` in fishing.js): riffle z -60, pool z -80, pond
  z -97, standing 1.25 m from the water on the east bank. Casts land only where `isWater` (inside
  streamW - 0.35, z < -36), 1.6 m to `reach`. The float sits at `terrainH` (the water is painted on the
  ground). Winter: the water is frozen and there is no ice fishing (the button says so).
- **The state machine** (`fishing.js`): off → aim → cast → wait (0-3 nibbles, then a bite with a
  strike window: 2.6 s relaxed / 1.5 s manual) → hooked (runs and rests; tension; relaxed eases the
  reel during runs and caps tension at 0.86; manual loses the fish past 1.0 for 1.1 s or slack 6 s) →
  landed (held in front of the camera, closer the smaller) → release (back to the water, swims off,
  removed) → aim. `leave()` from any state: the line comes in, then off. Walking off calls `end()` at
  once. The fish is drawn (`drawFish`) at the bite and **written only on 'landed'** (fishui.js
  `record`): `fish.seen`, `fish.first` ('id|spot|season|part|cm', once), `fish.best`, `fish.count`,
  diary `a:<id>` once. Reeling is holding E or the button (`reel(true/false)`), never tapping.
- **Fish models** (`fishmodel.js`): ten body families with their own profiles and fin layouts, eyes,
  barbels, stickleback spines; the coat is a 512x256 canvas per species wrapped by uv (u along the
  body, v round it). Pattern names in `look.pat`. Cached per species (geometry + textures). Not
  animated except as a whole (no body wave). Look at them in `tools/fish-lab.html`.
- **The fish book** (`fishbook.js`): thumbnails and the species model are drawn by the game's own
  renderer into one offscreen render target and read back (`readRenderTargetPixels`) into canvases;
  no second WebGL context. The species model redraws at most ~30 times a second, only while shown,
  and stops when the tab or page changes. Unseen valley fish are a sepia sketch (CSS filter); all
  text is open from the start.
- **The computed sky** (`astro.js`): the valley's own sky stays scenery (random stars, arranged
  constellations). The telescope, the observing log and the model use: observer 68.4°N 23.6°E;
  one night per season (`SKY_NIGHTS`: 20/3/2026, 24/8/2026, 25/10/2026, 16/1/2027) at the valley
  clock's hour as local civil time; GMST (IAU 1982), Almanac low-precision Sun and Moon, Standish
  planets, Meeus for Jupiter's moons (x only) and Saturn's ring tilt; J2000 positions, no precession.
  Checked: full/new Moon 3 and 18 Jan 2026, Jupiter at opposition 10 Jan 2026, Saturn edge-on
  23 Mar 2025, Antares never rising at 68.4°N (`check.mjs acts`). The summer night is twilight.
- **The telescope** (`telescope.js`, `SCOPE` at (-2, 104) on the south hill): a 90 mm f/10 refractor
  on an alt-az mount, 6×30 finder (7°), eyepieces 25/10/6 mm (36/90/150×). Full-screen Canvas2D view
  (`.scope`); while it is open main.js does **not** draw the valley (`composer.render` skipped) and the
  clock is held. Field stars: real constellation stars and the Pleiades' nine, plus faint stars from a
  hash per 0.5° patch (illustration). Moon: maria and named craters by selenographic position, lit by
  the phase angle and the Sun's direction in the field, cached per phase/orientation; planets sized by
  distance, softened by 2″ seeing; doubles at their real separations; nebulae as grey smudges, colour
  only with "Minh hoạ tăng cường" (labelled). Image upright, not mirrored. Assist mode slews and
  focuses; manual keeps a focus offset per eyepiece (Q/E, wheel, buttons). An observation is recorded
  (`sky.obs`, `sky.first`, diary `o:<id>`, once) after 2 s centred, sharp, above 2°, dark enough
  (Sun < -6°, or < -0.8° for Moon/planets). There is no way to point at the Sun.
- **The myth chapters** (`myths.js`, game.js `startMyth/endMyth`, `MYTH_CONS`): Cepheus, Andromeda,
  Perseus, Cetus are in `MYTH_CONS`, **not** in `CONSTELLATIONS` (labels, journal stories, keepsakes
  and `WEAVE_ORDER` unchanged). A chapter lays its line out on one tangent plane (real relative
  positions), scaled by the figure being woven and its neighbours within 40°. Relaxed: guides, gold
  hint, no slips, no dawn clock; challenge: `weaveRules(stage)`. A chapter never moves `game.stage`;
  `woven` gets the id. Done: `sky.myth` 'line:n' once, diary `y:<line><n>`, a card with the drawn
  figure, Chuyện kể and Bầu trời thật. Leaving play mode ends the chapter. Tales and their variants
  name their classical sources (theoi.com translations); sky facts name Wikipedia pages.
- **The model** (`orrery.js`): own scene and camera, drawn with the game's renderer instead of the
  valley while open; its own date (starts at the season's night, runs 1 day/s by default, ±1 year/s),
  the WorldClock is held; the camera's view is saved on open and restored on close. "Dễ quan sát"
  (sizes enlarged, distances compressed, both said) and "Tỷ lệ thực" (1 AU = 100 units, labels mark
  invisible planets). The Earth's axis is fixed toward the celestial pole; the info line gives the
  subsolar latitude and whether the Sun sets at 68.4°N. The Earth's surface is an illustration, said so.
- **Save** (`store.js`): `fish` {seen, first, best, count, mode} and `sky` {obs, first, myth, scope,
  weave}. Old saves load with them empty (checked).
- **Debug**: `__av.fishing`, `fishUI`, `startFishing`, `stopFishing`, `scope`, `orrery()`,
  `openOrrery`, `startMythChapter`; `?debug=1&acts=0` hides the telescope model and the tackle (to
  measure their cost when idle); `tools/perf.mjs` takes `XA=` / `XB=` extra address parameters.

## The menu, and the polish round (latest)

- **One menu** (`menu.js` + `menucontent.js`, wired at "the menu" in main.js): a dialog on the right
  (a near-full sheet under 720 px) with groups Tổng quan, Quanh trại, Câu cá, Bầu trời, Sổ tay,
  Tuỳ chỉnh (sub-groups Thế giới, Hình ảnh, Âm thanh, Điều khiển, Hỗ trợ, Dữ liệu), a search over
  `items()` (names, groups, keywords, accents optional; never the books' text), and a footer (Chụp
  ảnh, Đi cùng bạn, where the progress is saved). The quick bar is five `.q-btn`: `#qTime` (opens the
  "Giờ & mùa" popover; N still steps the time), `#qJournal`, `#qExplore` (X), `#qFriends`, `#qMore`
  (B, opens Tuỳ chỉnh). `#soundBtn` opens the volume popover (O still mutes). The seg (Ngắm sao /
  Trò dệt sao) only shows in play mode. The old `#dock` stays in the HTML as the place its rows wait:
  `createMenu` **moves** them (same elements, ids, listeners) into the settings groups; the two
  popovers move the time/season rows and the volume row into themselves while open. Content groups
  are rebuilt when shown and dropped when left (no per-frame work, nothing while closed). While the
  menu is open: `body.menu-open` hides the in-scene prompts, the keydown handler swallows keys except
  Esc/X/B, `updateWalk` ignores input, the scrim takes pointer input. Esc closes the top layer first;
  focus returns to the opener; Tab is kept inside. `settings.uiScale` (1 / 1.12 / 1.25, display
  setting) zooms the panels (`--ui-zoom`), never the 3D canvas.
- **Polish round**: fish bend as they swim (`fishmodel.js` `SWIM`, a travelling wave in the vertex
  shader per family; held fish wriggle then calm; book preview can pause; reduced motion holds them
  still); the reel button keeps its hold when the finger slides off (pointer capture); a new fight
  starts at the float (lateral reset); telescope exit returns focus, no arrow into the ground; myth
  chapters keep a half-woven figure for the visit (`mythKept`), "đã dệt" vs "đã đọc" (`sky.read`),
  "Tiếp tục" per line, two tabs (Chuyện kể / Bầu trời thật) on the chapter card, silhouettes per
  chapter (`drawEmblem`); the orrery declutters labels, pinch-zooms, marks the followed body; the
  fish book has a reset view, a clear-filters empty state, keeps its scroll, says the IUCN scope.
  The star game's first draw was 31-41 ms (ANGLE finishing programs on first use): the warm-up now
  shows the empty game group for 300 ms. Measured with vsync off, "73 ms hitches" were mostly frame
  queueing, not stalls; with vsync on the first play entry still drops 1-3 frames (35-63 ms), not
  explained (not shaders, shadows, CSS or the camera move). Network tests (blocked Supabase, offline
  mid-catch, storage refused, CDN down) pass: progress is local first, no false "synced".

## The cabin and the tent, lived in (dwelling.js)

- **The door does not move the clock any more.** The porch offers "Vào nhà · E" (a short fade,
  `enterCabin` → `enterRoom`); the old "Vào nhà nghỉ" that jumped to the next part of the day is gone.
  Resting is chosen: "Nghỉ tới…" (R, or the small button) from the bed or the sleeping bag opens
  `#restBox` (a nap of 1.5 h, dawn 06:00, evening 17:30, night 21:30; each says the hour you wake,
  "hôm sau", and the season). `WorldClock.restPlan(to)` / `restTo(plan)` in `seasons.js` are the one
  place that decides it: always forward, at most 24 h, and the season moves on **only if the clock
  runs by itself and a dawn is crossed, once** (if it already turned by itself while the choice was
  on screen, not again). Then the page of the day (`#veil`, `REST_PAGES`), the camp fire and the
  stove burn down by the hours, the animals in the room are put to their places for the hour
  (`animalsIndoors(sleepy, true)`, under the veil, never next to you), diary `r:n` (cabin) or `u:n`
  (tent), story step 'rest'. You wake where you lay. Lying, sitting and reading never change the
  clock's pace (the clock keeps running or standing still as it was).
- **Poses** (`life.poses`, world coordinates built from the room's and the tent's own frames):
  `bed` (lying back), `bedup` (propped on the pillow), `table`, `chair` (the rocking chair, the old
  id kept), `tsit`, `tlie`, `tread` (the tent). Each: eye point, first look, limits (yaw ± about the
  first look, pitch min/max: `poseLim`, clamped each frame in `frame()`), and where you stand up to
  (cabin: through `room.confine`; tent: outside the doorway). While settled `pastime.kind` is the
  pose id (one state, no separate booleans); `settle(id)` / `getUp(was, quiet)` (`endPastime` calls
  it; `quiet === 'now'` leaves the tent without the fade, for jumps elsewhere). Shifting on the same
  spot (bed ↔ bedup, tsit ↔ tlie ↔ tread) keeps your gaze. No camera drift while settled; reduced
  motion snaps instead of easing; the rocking chair does not rock then.
- **What is offered** (`life.pick(place, x, z, yaw)`): in reach **and** faced (within ~75°; the
  hanging lamp only needs you under it), the nearest after weighing how squarely you face it. In
  the cabin: the door (within 1.3 m of `room.entry`) first, then Choco right at your feet, then the
  bed, the table, the rocking chair, the stove ("Thêm củi vào lò"), the lamp ("Thắp/Tắt đèn dầu"),
  then Bơ, else the door. Outside: the porch, then the tent's door ("Vào lều"). Settled, the main
  thing is on `#actBtn` (E) and the others on `#poseBar` (`poseExtras`, rebuilt only when they
  change, `poseSig`). `homeDo(act)` runs any of them.
- **Reading**: the same shelf, contents and bookmark (`read.at`, `read.book`) wherever you read.
  `openBook(true, true)` from the bed props you up (`bedup`), from the bag puts you on an elbow
  (`tread`); closing the book keeps you there (from `tread` you lie back down, `tlie`). The shelf's
  heading says where you are. "Nhìn quanh" (`body.book-peek`) puts the page aside to look round,
  "Đọc tiếp" / E / Esc bring it back; "Đọc tập trung" (`body.read-focus`) dims the scene round the page.
- **The cabin's new things** (`cabinroom.js`, `dwelling.js`): an oil lantern hung from the middle
  tie beam (one `PointLight`, no shadow, `home.lamp`), the table's candle now lit or not as you
  leave it (`home.candle`, by day too), the stove's burn `life.stove.level` 0.18..1 (a log: +0.42,
  never out, down to embers in about seven minutes; it sets the flame, the fire light, the bounce
  light and the crackle), a small round tea table beside the rocking chair (in `SOLID` via
  `room.addSolid`) with a clay pot, a tea tin, a saucer and **one** cup.
- **Tea indoors** (from the rocking chair): Pha trà → choose (`TEAS`: chè xanh, trà hoa cúc, trà gừng
  mật ong; `home.tea`) → the kettle on the stove heats (`heat`, quicker on a fed stove, steam from its
  spout) → `ready`: "Rót trà" → `pour` (the pot tips in place over the cup) → `drink`: "Nhấp một
  ngụm" (the cup comes up from your hands and goes back to them) → "Đặt cốc xuống" (back on the saucer,
  the tea is over). "Thôi pha trà", getting up or walking off at any step: `tea.stop()` puts the pot
  upright and the cup back, empty. Steam: a pool of 12 sprites (6 on low) on the room's layer. One
  kettle sound for both kettles (`teaK`: the louder of the camp's and the stove's).
- **Notes** (`home.notes`, at the table, `#notesBox`): plain text only (`textContent`, never HTML;
  control characters removed), 280 characters, twelve at most (it says so when full), newest first,
  each 'base36 time|text'; "Sửa" in place, "Xoá" asks once more. They are part of the save: in the
  backup file, and in the cloud copy when that is on (the box says which, and that they are not
  encrypted). `store.js` lists now take an item length (`list(max, len)`); `me.firsts` holds 16.
- **The tent** (on the valley's own layer, so the open doorway shows the real valley at the real
  hour): the front end wall now has a real doorway (a hole in its shape); from outside the painted
  doorway (`camp.tent.door`, `uOpen` for the flap down) still covers it, and it is hidden while you
  are in. Inside: a mat, a mummy sleeping bag (quilted, canvas-drawn), a pillow, a rucksack, a book, a
  mug, a lantern under the ridge (the tent's existing light, `camp.tentLight`, is moved there while you
  are in: no new light in the valley), the flap let down (one piece of the cloth, sagging only in its
  middle) or tied back (two rolls with ties) (`home.flap`). The lantern is the "Đèn lều" switch
  (`lanternOn`, `lampBtn`). By day the cloth glows with the daylight through it (an `emissiveMap` of
  its own weave on `camp.canvasMat`, set in `applyDay` while you are in). Sound: `audio.setShelter`
  ('out' | 'cabin' | 'tent' a touch nearer | 'tentShut' muffled). Nothing grows inside it any more:
  `underTent()` (world.js) filters the bed plantings **after** they are laid out (so every other plant
  stays where it was) and the grass shader skips the tent's rectangle.
- **First time**: a card (`#homeTip`) says how settling goes (look round, E, the small buttons, the
  book, R, Esc), once (`me.firsts` 'homehelp'); the same is in the guide ("Trong nhà gỗ và trong lều").
  Firsts kept: 'bed', 'tent', 'cabintea', 'note', 'bedrest', 'tentrest'.
- **Esc**, layer by layer: the menu and popovers, the cat menu, the journal, fishing, the rest choice,
  the notes, the first-time card, the page of the day, the tea choice, "Nhìn quanh", the book, then
  getting up (or out of the tent), then the cabin. E lifts the page of the day; R opens the rest choice.
- **Not saved on purpose**: where you lie or sit, the tea in progress, the camera. A reload starts you
  outside as always (checked). Kept: the lamp, the candle, the flap, the last tea, the notes.
- **The windows stay painted.** A true view out would mean drawing the valley as well while you are
  in (the room layer exists so that it is not: inside costs a third of outside on the 780M), or an
  extra render of the valley into a texture from each window, refreshed now and then, which would
  still be a still picture without parallax. Neither was done; the tent's doorway is real because
  the tent never left the valley's layer.
- **Choco and Bơ** were not changed. The new tea table is solid for them; you lying or sitting counts
  as sitting for the cat (as the chairs did); nothing places them on the bed or next to you.
  The tent's circle in `BLOCKS` keeps them out of it.

## Accounts, music, map, album, writing, controls, rooms (the "professional" round, latest)

The owner asked for a long programme (accounts and multi-device saves, rooms with clear rights,
violin music, a map, weather, memories and an album, controls, writing, docs, checks). What was
done, and what was not, is below. `docs/ARCHITECTURE.md` is the short map of the code.

- **Save and accounts** (`cloud.js`, `account.js`, `idb.js`, `supabase/migrations/002`): guests stay
  anonymous Supabase users; an optional email account by 6-digit code (`signInWithOtp` +
  `verifyOtp({ type: 'email' })`, the only calls the docs state plainly). The guest's progress is
  on the device, so signing in carries it: an account with no copy gets it; an account with a copy
  and a device with progress of its own → the visitor chooses. Writes go through `put_save(doc,
  rev)`: the server's revision decides, never a device clock; a conflict stops uploads and opens
  `#syncConflict` (both copies' counts and times); the copy not kept goes to IndexedDB backups first
  (five kept, download or use from Tuỳ chỉnh → Dữ liệu). `cloud.owner` says whose progress is on the
  device: an account's session that ends stops uploads (never into a new guest); another account
  signing in afterwards puts the earlier one's progress aside as a backup (A never reaches B).
  Sign out asks: keep the progress here as a guest's, or remove it from this device. "Xoá bản trên
  mây" deletes the user's row (needs 002's delete policy). No account deletion (needs a server
  function with the service key; said so in the UI). Statuses: local, busy, ok, offline, error (backs
  off, stops after 8 tries), conflict, signedout, paused, and "newer" for a server without 002 (the
  older doc.t rule still works there and says the server is not upgraded). Email is shown masked,
  never put in telemetry or room names. **Checked only against `tools/cloudmock.js`** (`?cloud=mock`,
  localhost only); migration 002 and `supabase/tests/rls_two_users.sql` have **not** been run on
  the real project, and the email template/SMTP steps in `supabase/README.md` are the owner's to do.
- **Music** (`music.js`, `audio.js`): two levels the visitor sets, music (pad, chimes, violin:
  `musicBus`) and the valley (wind, stream, birds, fire: `ambBus`); game cues, steps and fishing go
  to the master. Modes (`settings.music`, per device): violin alone, violin + pad, pad + chimes (the
  old sound, still the default), nature only. The violin: a periodic wave (≈1/n^1.08 harmonics, low
  odd ones lifted, top rolled off), three body peaks (280 / 480 / 2900 Hz), band-passed bow noise,
  vibrato 5.6 Hz coming in after the attack, legato glides in a phrase. Phrases are written here
  (six shapes over the pad's chords), scheduled on the AudioContext clock 1.2 s ahead, rests of
  3–10 beats; after a hidden tab it starts from now (no backlog). The music steps back to 35 %
  while a line is out (`setDuck`). Measured offline (`tools/music-preview.html?measure`): peak
  −8.6 dBFS, no clipping or NaN, silent after the last phrase. **Nobody has listened to it**; it is
  labelled "violin tổng hợp" and is not the default. The preview page is for listening.
- **Map** (`map.js`, key L, menu, search "ban do"): SVG in world metres (north up), water from
  `streamX/streamW`, cabin and tent turned as they stand, garden and walk, fire, the 8 landmarks
  (found or "?"), fishing spots, telescope, tea stool, bench, tent door; filters, two views, labels
  that would collide are hidden (shown on hover/focus), you as an arrow. Choosing a mark only calls
  `setGuide`. A dialog (Tab inside, Esc, focus back); nothing runs while it is closed.
- **Album** (`album.js`, P): the WebGL canvas only (no HUD), JPEG + a 320 px thumbnail taken in the
  same task as the frame (later the buffer is blank), with date, season, part of day, place; caption
  (plain text, 140), star, star filter, download, delete asked twice; 60 photos, refused near the
  browser's quota (then downloaded instead). IndexedDB only, never uploaded, not in backups of the
  progress (said so in the album).
- **Writing** (`writing.js`, the cabin table's "Sổ viết", menu): title + text, autosave 0.8 s after
  typing and on close/hide, "Đã lưu lúc …", a failed save keeps the text on screen and says so, rename,
  delete asked twice, .txt download, 50 pieces × 20 000 characters. IndexedDB only.
- **Controls** (`controls.js`, Tuỳ chỉnh → Điều khiển): every action's key can be changed; a key in
  use swaps (and says which action moved where); Esc, arrows, digits, ?, Enter, Tab, Backspace are
  fixed; drag speed 40–250 % and inverted look; per device; "Khôi phục". main.js reads keys through
  `translate()` (the default key of the bound action; a given-away default does nothing). The guide's
  key list (`#guideKeys`) and the action button's "· E" follow the real keys; the guide's prose still
  names the default keys (said so above the list). No gamepad (not started rather than half done).
- **Rooms** (`net.js`, protocol v1): hello/welcome handshake (5 s or closed), lock, full (8), kick,
  roster with the host first, version/size/shape/finite/range checks, token buckets (≈15 positions
  and 1 event a second each), two reconnect tries then "phòng đã đóng" (no host migration). The host
  alone sends the time of day and the mood. Nothing of the save, notes, writing, photos or account is
  in the protocol. Checked in Node with a stand-in (`tools/netsim.mjs`: 8 peers, 20 % loss, 80 ms):
  a position is ~57 bytes, 10 a second per person. **Real WebRTC across different networks has
  never been tried**; there is no TURN server (some networks will not connect at all).
- **CI** (`.github/workflows/checks.yml`): syntax and the Node net checks only; deploys nothing.

## The checkpoint round: weather, the walk, memories, data scope, the real server (latest)

- **Weather** (`js/world/weather.js`, the `Weather` class; no renderer code): kinds clear / cloudy / fog /
  rain / snow; each lasts 240-540 s of play, then the next is drawn by the season's odds; a change
  eases over 40 s; rain becomes snow in winter and snow rain outside it; it holds while the clock is
  held. `settings.weather` 'auto' | 'clear' ("Luôn quang đãng", per device, in `DISPLAY`). In a room
  the host's kind is followed (the `w` message carries `wx`, checked against `KINDS`). Readers:
  `applyDay` (direct sun x(1-0.78 cloud), ambient greyed, fog colour greyed and dimmed under cloud,
  fog density `base * (1 + 0.6 cloud + 3.5 fog)`), `shared.uMist` (the same extra density on the
  mountains, so the range and the valley fade together; before that the valley went white with the
  range standing sharp behind it), the sky (`uOvercast`: lower cloud threshold, grey undersides, a
  grey veil, stars and aurora hidden at night; `uMistSky`: the low sky goes the fog colour so the hills
  do not cut out against blue), stars x(1-0.9 cloud), aurora x(1-0.85 cloud), rain streaks
  (`createRain` in world.js, LineSegments, 700/1500/2600 drops by tier, wrapped round the walker,
  `renderOrder` 6) and the snowfall (`uAmount = winter weight * weather.snow`), both skipping the
  tent's box (`SHELTER` GLSL in `shaders/weather.js`, `uShelter`/`uShelterY`; a streak is hidden if
  either end is inside, or its tail came through the roof), the cabin (its own layer, nothing of the
  valley drawn), and `audio.setRain` (filtered noise and a patter, through the outdoor shelter
  filter, so the cabin and the closed tent muffle it). `?debug=1&weather=<kind>` pins it and snaps.
  **Not done**: wet ground, puddles, wet flowers, cloud shadows tied to the weather, lightning, wind
  gusts in the grass. Looked at in stills (high: rain, fog, cloudy, snow, cloudy night; low: rain;
  inside the tent in rain); the rain sound was measured as a level above zero, never listened to;
  its frame cost was not timed on its own.
- **The short walk** (`js/world/trail.js`, "Lối lên đồi đông" in Quanh trại and the search; dashed on the
  map): stops at the head of the path (-2, -22), the ford (the narrowest water between z -34 and -46,
  from `streamW`; ice in winter), the slope (62, -52) and the top (118, -58). The compass leads
  (`setGuide`), you walk. Each stop says a line; the top shows `#trailCard` with what is seen, worked
  out from where things stand (camp, cabin, garden, pond: direction and distance), the sun's side by
  day or tonight's constellation (`starHint`) by night, and winter. Diary `e:<season>` once a season,
  `me.firsts` 'trail'. `check.mjs trail` walks it for real with W and Shift (about 27 s at a run).
- **Memories** (`js/home/memories.js`, journal "Thung lũng của bạn", `#memoryList`): read-only, built
  from what is already recorded once (`me.firsts`, `cat.marks`, `fish.first`, `sky.first`,
  `trek.found`). Nothing new is stored for them.
- **Cabin decorations** (`HOME_DECOR` in dwelling.js: quilt pattern, lamp glass, cup glaze, a pot on
  the window sill), saved in `me.decor` with the porch and tent ones (list of 8). "Đặt lại trang trí"
  (`#decorReset`) clears decorations only, not the valley's name, views or firsts.
- **The shelf UI** moved out of main.js into `js/ui/shelfui.js` (`createShelfUI`), same ids and save.
  Nothing else was moved this round.
- **Where data lives** (Tuỳ chỉnh, Dữ liệu, "Dữ liệu của bạn nằm ở đâu"): progress in localStorage
  and, if on, the cloud copy; device settings never leave the device; Sổ viết, the album and the
  backups are IndexedDB only, never uploaded, each with its own export/import file
  (`aurora-vale-writing` v1, and the album's JSON with data-URL images; imports skip duplicates,
  keep to the limits and the quota, and count what was refused). An account carries progress only.
- **Guide and keys**: every `<kbd data-act>` in the guide and the home card follows the bindings,
  and the guide's sentences ("bấm E", "(E)", "· E", "W A S D") are rewritten from their originals
  (`withKeys` in controls.js, `syncKbd` in main.js); toasts, the story card, the action button and
  the menu's cards and search go through the same function.
- **Cloud uploads** are at least 60 s apart (`GAP` in cloud.js) and pushed at once on pagehide or a
  hidden tab; the dock says "gửi lên mây sau khoảng N giây".
- **The real Supabase project** (still schema 001, migration 002 not run): checked with two real
  anonymous identities (`tools/cloud-live.mjs`, 13/13): each sees and writes only its own row, anon
  sees nothing, `put_save` is missing (PGRST202), so the site uses the older newest-`doc.t` rule and
  says so. The browser against the real server: upload, session kept over a reload, offline then
  online. Left on the project by those checks: a few anonymous users and rows marked `rls-check`
  (no delete policy before 002). Email codes, 002 and `supabase/tests/rls_two_users.sql` need the
  owner (inbox, SMTP, SQL editor).
- **Rooms**: `docs/MULTIPLAYER.md` (what was tested: the Node stand-in, real WebRTC between browsers
  on one machine; bandwidth with overhead; what 500 people at once would need: many rooms of up to 8,
  an own PeerServer and TURN; a staging load plan; the cross-network test to do by hand).

- **Measured this round** (780M, 1902x984, medium, vsync on, `tools/perf.mjs 2`, A = 8a80189 on
  :8766, B = this tree, clear weather): medians equal in all four scenes (camp-day 14.0/14.0 ms,
  camp-night 20.8/20.7, garden 16.9/16.9, cabin night 7.0/7.0), p95 equal or lower; means within
  -5.5..+5 %, which is this machine's run-to-run spread. Cabin night draws 18 more calls (the tea table
  and the sill pot). First use (`hitch.mjs`): the same in both (the close-up flowers' first frame
  ~310 ms in both, everything else 0 ms). Opening the page: cold 2.1 / 2.2 s to the first frame (the
  very first cold load of each was ~17 s: three.js fetched from the CDN), warm 1.8 / 1.8 s.
- **The Choco wool test that timed out**: the game is not stuck. With seed 11 it ends at 40.5 s in nine
  runs of ten (13.9 s once, when Bơ came by and Choco gave way). Its length is by the cat's own clock
  (8 beats a second, no catching up after a slow frame); the test used to allow 44 s of wall time, so a
  loaded machine could overrun it. The test now waits on the cat's clock (bound 80 s, the most its
  steps allow) and prints both clocks. Nothing in Choco was changed.

## The audit after the owner's report (latest)

The owner reported: the door fade black over half the screen, the tent's buttons still on screen
after leaving it, a screen of "water" while lying in the tent, many black patches while playing,
the game less smooth than at first; and asked for a proper fishing place with gear. Found and fixed:

- **Half-black fade**: `#veil` used the class `quick` for its short fade, and `.quick` is also the
  quick bar's class (`left: 50%; transform: translateX(-50%)`): the veil slid half off screen. Now
  `veil-quick`. Check for such clashes before giving a toggled class a generic name.
- **Buttons left after leaving**: `getUp` and others set `poseSig = ''` to force a rebuild, but `''` is
  also the signature of "no buttons", so `syncPoseBar` saw nothing new and never hid the bar. The
  "rebuild" value is now `null`.
- **The screen of water while lying**: it was the teal sleeping bag, the eye 5-8 cm above it. The
  lying eye is now 0.46 m up (head on the pillow) and may look down at most 12 degrees.
- **The tent floor**: the ground sheet was near black (0x2c2a26) and the camp's slope (0.8 m across
  the tent: -0.37 to +0.40 against its level base) came up through it. `tent.ground(x, z)` (world.js)
  is the ground in the tent's frame; the hems, the end walls' feet, the painted door (its painting
  kept in its own flat coordinates, `aP`), the pegs, the sheet (khaki, canvas-drawn, 8x10 segments
  on the ground) and in dwelling.js everything on the floor (`onFloor`, tilted along the slope) and
  the poses (`tentPt`) follow it. The ridge stays level.
- **Black patches**: measured on 48 views (three places, four hours, four weathers, high, real GPU).
  The big one was not new (8a80189 the same): at a low sun the camp is in the mountains' shade and got
  only sky light, about a sixteenth of the sun, so the near meadow went black (76 % of the lower half
  of the view near black at 6:30 and 18:12). Now the sky light grows at a low sun (`amb *= 1 + 1.3 k d`,
  noon unchanged) and the eye adapts (`eyeAdapt`: exposure up to +45 % in the shade or under heavy
  cloud by day, eased over ~1.6 s; night, cabin and tent left alone): 24-30 % near black, and the
  blades read. No NaN blocks were found.
- **The time panel**: `#autoDay[aria-pressed="true"]` had its own gold fill that beat the menu's
  pressed style and left dark text on dark (removed); the weather row is now in the panel too.
- **Smoothness**: a few minutes of real play on the 780M (auto quality, walking, tent, cabin, garden,
  three weathers): frame median 7 ms, p95 14 ms, no growth in heap, geometries or programs. The only
  long frames are first-time ones. One at the first key press in tests that skip the intro is the
  AudioContext starting (in real use it starts at the intro's button). A 200-400 ms stall the first
  time the garden is reached by teleport (seen 2 times in 4, and the same in 8a80189) is in the
  driver, not in JS, programs or uploads: a warm-up of every flower plot with the shadow pass
  (`warmUploads`) did not remove it, and was kept because it costs nothing later. Not explained.
- **The fishing places** (`fishcamp.js`): at each spot a plank landing from 0.7 m behind where you
  stand to just over the water, posts where it stands above the bank, a folding stool, an open tackle
  box with lures, a tin bucket, a forked stick with a spare rod over the water, a landing net; the
  pond's ("Bến câu Ao lặng") adds a sign (canvas-drawn; Georgia has no Vietnamese marks, so the
  sign uses Times New Roman) and a storm lantern that glows from dusk (emissive, no light). The grass
  keeps off the landings (grass.js, from `SPOTS`). In `BLOCKS` and `CAT_BLOCKS`, snow on top in winter,
  no sun shadow (outside the fitted map). Fishing itself is unchanged.
- `check.mjs ui` covers all of the above.

## The river, walls, the fish (after the owner's second report)

- **The river** is wider: `streamW` (world.js and shaders/terrain.js, mirrored) is now 4.5-7.5 m each
  side from a dozen metres below its source at z -26, and the pond some 15 m each side
  (`8 * exp(-((z + 95) / 18)^2)` on top). `terrainH` gives it a flat floor as wide as the river
  (`max(2, 0.75 * streamW)`, both copies). Everything that read the old stream follows by itself
  (fishing spots and their landings, grass, flowers, the map, the cat's safety, wading); the two
  landmarks by the water now stand on the east bank ("Bờ sông", "Ao lặng"). The river still begins as
  a pool below the tulip beds (it did before, narrower); taking it on round behind the garden was not done.
- **The footbridge** (`river.js`) at z -44: an arch 0.85 m over its ends, instanced planks with their
  own weathering, tube stringers and handrails, posts, log piles in the water. `groundAt(x, z)` in
  main.js (the higher of the ground and `river.heightAt`) is what the walker stands on; `wetAt` is false
  on it; its rails are walls. The walk to the east hill crosses it (stops `bridge`, `across`; the
  ford is gone). Boulders with turning foam rings in the riffle (foam hidden in winter).
- **Walls** (`WALLS` in main.js, segments `[ax, az, bx, bz, r]`, `offWalls` after the circle
  `BLOCKS`): the split-rail fences post to post (`FENCE_RUNS`, world.js), the two sitting logs, the
  garden bench, the bridge rails; and as circles the bench lantern, the woodpile, the signposts. Before,
  only circles stopped you and you walked through fences, logs and the bench. The walker only: the
  animals keep their own lists (`CAT_BLOCKS`), so their routes are unchanged.
- **The fish** (`fishmodel.js`): coats painted at 1024x512 with real scales (an overlapping scallop
  lattice sized per family, `SCALE`, drawn tail first into a bump map so each scale lies over the one
  behind it; only their margins on the colour), none on the head, a raised gill-cover edge with the red
  of the gills at it, a nostril, countershading, a flank sheen on the silvery fish, a fine mottle;
  naked fish (burbot, eel, sculpins, sticklebacks) get a soft wrinkled bump instead. Body material is
  `MeshPhysicalMaterial`: a clear coat (the slime), the scales in relief, thin-film iridescence on the
  silvery fish (stronger on whitefish/vendace/smelt). Fins: translucent membrane thinning to the edge
  between darker rays that fork near it, colours a fifth less loud, a frayed edge. Eyes: rim, fibred
  iris, pupil, a wet glint, a clear coat. Shapes and swimming are unchanged. Looked at in
  `tools/fish-lab.html` on the 780M; not in every lighting of the game.
- **Smaller fixes**: night glints on the water were value noise to the 24th power (square blocks); now
  round soft points per cell, twinkling. The time panel's jump buttons have their own label ("Tua nhanh
  tới"); in the menu and the panel chip rows wrap instead of scrolling (a season was cut off on a phone).
  The time slider's coloured part follows its knob (`timeFill`; it kept the generic 70 %).

## Thiên đồ and Đài thiên văn (latest; details and sources in docs/SKY.md)

- **The star game left the valley's sky.** The old `play` mode (firefly on the valley's sky, aurora
  storms, embers from the fire, keepsake stars, the clock held, night forced) is never entered:
  `setMode('play')`, key M, the intro's "play" button and `?auto=play` open Thiên đồ instead. The
  keepsake stars are no longer drawn; the C overlay draws every figure alike. Old saves: `game.woven`
  counts as woven in Thiên đồ, `sky.myth` chapters stay played (checked in `check.mjs sky`).
- **Isolation**: while `atlas.active || obsv.active`, `frame()` returns right after reading dt
  (nothing of the valley runs or is drawn), and `leavePlace()` reads the frame clock again so nothing
  catches up. Keys go only to the open place. The valley's music is ducked (`audio.setDuck`).
  Opening one closes the other, the menu, the journal, the telescope and the model. The getter is
  `.active` (an object with both `get open()` and `open()` lost the getter once: the valley thought
  the game was always open and never drew).
- **Thiên đồ** (`js/atlas/`): a 2D canvas chart (gnomonic, east left), J2000 stars, decoy field
  stars said to be illustration. Mechanics: weave (choose two stars; a thread if they are joined;
  clicking the chosen star again unchooses it), route (`routeGraph`: BFS within `reach` degrees,
  shrouded stars barred; challenge: at most shortest + 1 hops), memory (`memorySeq`, seeded; Greek
  letters, light and a note; challenge in the Orpheus chapter 2: no replay). Hints in three levels,
  undo, retry, `atlas.cur` saves the step (JSON, 1200 chars). Chapters played → `sky.myth`
  ('line:n'), read → `sky.read`, diary `y:<line><n>` once. A chapter's play opens when the one before
  is played; its tale is always readable. Lines: Perseus (5), Orion (2), Orpheus (3, new). The route
  chapter's reach is 12.5° (at 7.5° Algol had no neighbour: the nearest stars are 9–12° away).
  Plates (`art.js`): a terracotta roundel, black-figure silhouettes (skybook's `drawEmblem` with a
  palette, plus lyre, tortoise, looking back, the lyre among stars), a bronze meander, the figure.
  Workshop: 20 works, 40 stars, 60 lines, name 40, story 500, plain text, `importWorks` validates.
  Georgia has no Vietnamese marks: headings use "Noto Serif", "Times New Roman".
- **Đài thiên văn** (`js/observatory/`): its own place/time (`obs.*`, sample places, manual lat/lon,
  fixed UTC offset), 1950–2050 only; `astro.js` gained `precess` (Meeus 21), `refraction`
  (Saemundsson), `horizon`, `locateAt` (Moon topocentric), `sunAltAt`, `nightOf` (10-minute samples,
  status up/always/never, best dark time), `calendar`, `planetPhase`, `PLACES`, 14 new targets (25 in
  all, Wikipedia infobox values). The telescope takes `enterSim({ jd, obs, equip, target, onExit })`,
  three instruments (`INSTRUMENTS`, `viewsOf`), a seeing slider, precession and refraction for every
  star it draws, new kinds (star, quad, globular, galaxy by size, dumbbell, snr, Venus' phase), and a
  log (`obs.log`: 'id|utcISO|lat,lon|equip|eyepiece|mode|note'); enhanced views are logged as `enh`
  and never added to `sky.obs`. The model takes `openAt(jd, onClose)`.
- `check.mjs sky`: 23 checks (isolation over ~25 s of play with the fire's level compared, old save,
  the three mechanics, the challenge rule, resume after a reload, keys, import, circumpolar / never
  rises / midnight sun / polar night, the date range, the scope round trip, the enhanced log).
- Measured (780M, 1902x984, medium, `tools/perf.mjs 2` with vsync on, A = 8a80189): the valley with both
  places closed, medians within ±2.4 % in camp-day/night, garden, cabin night (as before this round). The
  places, vsync on: every screen (home, line page, the three mechanics, workshop, sky tab, scope, model, 3D,
  lessons) 6.9 ms median / 7.1 ms p95 (the 144 Hz cap), main thread 0.5–2.7 ms a frame; opening Thiên đồ
  29 ms cold, ~20 ms warm; the observatory's sky tab 112 ms cold, ~25 ms warm. Phone and weak GPUs: not measured.
  Twenty minutes of switching (201 rounds: a chapter, the sky tab, the scope, the model, 3D, lessons, back to
  the valley): heap after GC 49.3 → 51.6 MB (flat after the first rounds), DOM 1324, geometries 927 → 929,
  programs 93, the valley's hour unchanged, no console error.
- Telescope drawing: a pair the instrument splits is drawn at least 7 px apart (a pixel is arcminutes of the
  apparent field) and the line under the view says so; a planet that is only a dot gets a glare; Venus'
  terminator bows the right way (it was inverted: crescents were drawn gibbous).

### Checkpoint: not done (in the order they would be taken up)

1. Thiên đồ and the observatory, second half: the Argonauts and Ariadne lines (sources first); the
   orrery itself was not reworked (only opened at the observatory's moment); the lessons' eclipse and
   retrograde diagrams are simplified (said so); the music for the game (only cues now); nobody has
   listened to the cues; touch play was checked in a 1280 px window, not on a phone.
2. Weather, second half: wet ground and flowers, puddles, the weather's own cloud shadows, wind
   gusts; listen to the rain; time the rain per tier.
3. **Moving more of main.js out** (`js/app/` already holds walking together, the compass, sky labels,
   collision, the garden stroll, notes, the sky places, quality tiers, meteors). Next: camera and
   walking input, seats and poses UI, the journal, the menu wiring; one at a time with the suites between.
3. **A protected reader for the owner's own books** (private Storage + a policy for the owner's user
   id). Until then `private/` stays off every public copy.
4. Things that need the owner: run migration 002 and the RLS test, set the Magic Link template to
   a code and custom SMTP, set Site URL (see `supabase/README.md`); remove the test rows; listen to
   the violin (`tools/music-preview.html`) and the rain; try a room across two different networks.

## Things that will bite you

- **`terrainH` exists twice** — JS in `world.js`, GLSL in `shaders/terrain.js`. Change both.
  Same for `streamX`/`streamW` and `bedWarp`. `tulipBed()` in GLSL mirrors the beds in `createBeds`.
- GLSL ES 3.00 reserves more words than you think: `patch`, `sample`, `filter`, `input`… (a
  grass variable named `patch` broke the shader once).
- Noise in shaders is faded to its mean before its cells shrink under ~2 pixels (`AA(f)` in
  the ground shader, `wpx` in water, `px` in mountains). Keep doing that for anything new.
- Shaders are template literals: **no backticks inside GLSL comments**. Avoid GLSL reserved
  words as identifiers (`flat`, `sample`, `input`, `output`, `smooth`…).
- `shared` uniforms in `main.js` are shared *objects*; materials spread `...shared.aurora`
  and `...shared.light`. A new shader that includes `auroraGLSL` or `lightGLSL` must get
  those uniform groups or it will silently read zeros.
- Do not multiply a noise coordinate by a direction read from a texture (it was tried for
  mountain gullies): 8-bit normals times world positions in the hundreds gives blocky static.
- Flowers: geometry attributes are `position`, `normal`, `aInfo` (kind, open), `aUv`.
  Outlines are cut per pixel from `aUv`; `aUv.x == 0` means "no cut-out" (stems, discs).
- `shadowMap.autoUpdate` is false; `applyDay` asks for a redraw when the sun or season moves.
  The sun's shadow camera is **fitted** at each redraw (`fitSunShadow` in main.js) round
  `SHADOW_BOXES` (cabin + camp + the beds next to them; the garden and its walk; up to the cherry
  crowns), seen from the sun: sides from ~26 m (early sun) to ~100 m (noon, the cabin-to-garden
  diagonal across the view), against the old fixed 104 m square, i.e. 1.6x to 6.7x the texels per
  square metre. Near/far stay 60/400 (light.js assumes a 340 m depth range); `normalBias`
  scales with the texel. Anything new that should cast must be inside those boxes. A tighter
  map was not possible without losing the cabin or the far side of the garden. The PCF tap count
  was not raised: the frame is fill-bound (half resolution doubles it), so there was no budget.
  If you add shadow casters later, set `renderer.shadowMap.needsUpdate = true`. Meshes with a
  material array only cast if their first material is standard.
- Anything on a flower that is moved off the stem axis with `g.transform` still bends by its
  model height (`position.y`), which is what you want; but `aInfo.y` (opening) scales about the
  model axis, so keep `open: 0` on transformed heads.
- Anything new that walks about must go in `movers.roots` (not `castShadow` for the sun map).
  Anything new inside the cabin must be on `ROOM_LAYER` or it will not be seen there.
- Grass does **not** cast into the shadow map (flowers do; grass shade is worked out, see above). Outside the fitted map (`SHADOW_BOXES`),
  and on `low`, the shade under tulip rows is painted by the ground shader (`rowShade`).
- The lens focus ray assumes planting is 0.55 m tall, 1.95 m in the sunflower field
  (hard-coded rectangle in `main.js`); move the field and you must move that too.
- North is −Z. Yaw is in degrees, positive = turning right. 1 unit = 1 metre.
- Keys: W A S D walk, so sound toggle is `O`, not `S`.
- Browsers cache the modules hard. Tell the owner to press Ctrl+F5 after changes.
- Line endings: the repo is checked out with CRLF conversion; scripts that rewrite files
  with LF are fine, git normalises on commit.

## Quality tiers (`main.js`, `TIERS`)

`low` / `medium` / `high`, auto-detected (touch or software GL → low, integrated GPU →
medium), overridable in the dock or with `?q=`. Per tier: aurora steps, three grass counts,
roof turf, `terrainQ` (bump and near detail off on low), `flowerLod`, tulip and garden
counts, MSAA, lens taps, shadow map size, mountain mesh detail, `mtnMap` (bake size) and
`mtnQ` (rock detail octaves). In auto mode `adaptQuality()` sheds, in order: aurora slices →
lens blur → grass density (all layers) → flower density → resolution, and gives them back (see
"The world as yours ... (this round)" for the windows, cooldown, ceiling and priority).

Measured once, on one integrated laptop GPU at about 1900×980, with `tools/check.mjs fps`
(before the rework → after):

| tier | day | night |
| --- | --- | --- |
| high | 52–58 → 46 → 45 → 41.5 → 42.4 fps | 39–41 → 33 → 31.9 fps |
| medium | 87–94 → 71 → 68 → 65 → 64.9 fps | 60–62 → 51 → 50 fps (not re-measured) |
| low | 144 → 144 → 144 → 136 fps | 116 → not re-measured |

(third figure: after the grass cards, the running clock and the five new species; fourth:
after the drift beds, the flower walk, crossed cherry cards, with off-season plantings
switched off. Sitting on the garden bench, high: 34.5 fps. Fifth: the bench shelf and
lantern, caster-aware soft shadows, flower gloss, mountain B-spline map: bench 35.5 fps. Measured on an
AMD Radeon 780M.)

Sixth round (cabin room, corgi, moving shadows, grass shade, crowns casting), same GPU, measured
the same afternoon against the previous commit: day high 43.9 → 43.7, medium 66.0 → 64.1, low
144 → 144 (the display's cap, so it says nothing finer). New baselines: sunny camp with two
companions and the corgi trotting (`hour=10.5&season=summer&ghost=2&dog=run&x=2&z=7&yaw=-15&pitch=-12`)
high 38.1–39.4 (previous commit, same view, no dog: 40.1), medium 55–59 (60.0); inside the cabin
at night with the stove and the dog (`hour=22.5&room=1&x=-9.5&z=-10`) high 79, medium 102, low 144.

Eighth round (flower plots, fitted sun shadow, one-tap mover shade in vertex shaders), measured
interleaved in one session, two rounds, against the commit before the garden was filled (old)
and the commit with the filled garden (head): garden walk high old 33.3 / head 28.6 / now 35.4;
garden medium 53.1 / 44.5 / 52.8; bench high 31.7 / 29.2 / 31.5; day high 37.8 / 37.3 / 46.1;
day medium 55.8 / 54.2 / 64.1; garden low 141.9 / 135.3 / 137.2. Run to run these move by 1 to 2
fps (the first build loaded in a round tends to score higher), so garden medium and the bench are
level with the sparser garden, not better. Earlier figures in this file came from other days and
are not comparable to these.

That is the only hardware ever measured. No phone, no discrete card, no weak desktop.
Night on `high` is the heaviest case and it is the aurora sky, not the land.

## Testing

Serve the repo root, then use whichever tool fits:

```bash
python -m http.server 8765 --bind 127.0.0.1
bash tools/shot.sh out.png "auto=zen&time=day&q=high&t=40" 1920,1080   # a picture
node tools/check.mjs walk      # real key presses: walking, strafing, running, a boulder in the way
node tools/check.mjs story     # the day's thread turns its pages when you do the thing
node tools/check.mjs cat       # Choco: name card, what it does with what you offer, limits, the save, the door
node tools/check.mjs world     # the save's new parts, tea, rocking chair, decorations, views, quality ladder, warm-up, lost context
node tools/check.mjs acts      # fish data and the bite table, astro against known events, fishing states, the book, telescope, model, myths, the save
node tools/check.mjs menu      # every old control inside the menu and working, no input to the world, focus, Tab, search, guiding, no growth
node tools/check.mjs home      # the cabin and the tent: what is offered where, lying and reading, one bookmark, tea at each step, notes, the tent, resting, phone width
node tools/check.mjs account   # accounts and the cloud copy against tools/cloudmock.js (conflicts, sign in/out, A/B isolation, legacy server, offline, delete)
node tools/check.mjs music     # the violin rendered offline (level, clipping, rests, silence), modes, levels, hidden tab, mute, ducking while fishing
node tools/check.mjs map       # the map: marks at their world places, no label overlaps, choosing a place, keys, phone width
node tools/check.mjs album     # photos: capture, thumbnail not blank, caption, stars, delete twice, the 60 limit, not in the save
node tools/check.mjs controls  # changing keys, swaps, fixed keys refused, drag speed and inversion, kept per device
node tools/check.mjs writing   # the writing book: autosave, plain text, reload, rename, delete, the limit, keys stay in the text
node tools/check.mjs weather   # blends, holds, winter snow, always clear, sun and stars under cloud, cabin, sound, the room host
node tools/check.mjs trail     # the walk to the east hill on foot, its stops, the card, the diary once, Esc, the winter ford
node tools/check.mjs net       # (Node, no browser) the room protocol against a PeerJS stand-in: 8 people, bad messages, rate, lock, full, kick, loss, host leaving
node tools/perf.mjs 3          # frame time, A (a copy of the old tree served on :8766) vs B (:8765); PROBE=1, Q=, ONLY=
node tools/hitch.mjs           # stalls on first use (shader programs built on the spot)
node tools/costs.mjs           # the frame with one part off at a time (lens, bloom, grass, flowers, sky...)
node tools/check.mjs party     # two browsers meet through the public PeerJS broker (needs internet)
node tools/check.mjs audio     # level and spectrum of every sound layer, rendered offline
node tools/check.mjs fps "auto=view&time=night&q=high"   # frame rate on the graphics card
```

- `shot.sh` uses headless Chrome's virtual time and software GL: auto-detect picks `low`, so
  pass `q=high`. Few frames are drawn before the picture is taken; anything that eases in
  over time must snap during the first frames (see the lens focus) or the shot will lie.
  Its window cannot go narrower than ~500 px, so "phone" shots are cropped, not reflowed.
- `check.mjs` runs in real time. `fps` asks headless Chrome for the real graphics card and
  prints the renderer it got; if that line says SwiftShader, the number means nothing.
- `party` proves two browsers on **one machine** connect. Two different networks (NAT,
  mobile data) have never been tried.
- `audio` measures; nobody has listened to the result. Trust it for clipping and balance,
  not for whether the birds sound like birds.

Useful URL params: `auto=play|view|zen`, `time=day|dusk|night`, `season=spring|summer|autumn|winter`, `q=low|medium|high`,
`hour=0..24`, `mood=emerald|rose|ice|storm|still`, `spot=hill|fire|lie|tulip|garden|bench`,
`x`, `z`, `eye` (stand anywhere, eye height in metres), `yaw`, `pitch`, `fov`,
`t` (aurora time), `sky` (star rotation, degrees), `cons=1`, `open=journal`,
`focus=<constellation id>`, `lens=0`, `ghost=N` (N make-believe companions, no network),
`debug=1` (exposes `window.__av` for the tools).

## Known weak spots (honest list)

- This round's activities: fish are procedural models with painted coats, not scans; they do not bend
  as they swim (the whole fish turns). The water is painted on the ground, so the float and the
  released fish sit on a flat surface with no refraction. No ice fishing in winter. The fishing
  sounds were not listened to. The bite tables are game rules, not biology. The telescope's faint
  field stars, cluster members, nebula shapes and small lunar craters are illustrations (said in the
  UI); the summer night is only twilight at 68.4°N; the horizon in the eyepiece is flat at 2° (the
  mountains are ignored). The myth figure card's emblems are simple line drawings. The model's Earth
  has no real continents (said so). The menu was redesigned for Khám phá, the journal tabs and the
  activity cards; the dock and the top-right controls were not. Phone layouts were checked at 400 px
  in headless Chrome only (no real phone). Fish species texts, myth retellings and sky facts were
  written from the sources named in them; nobody fluent has proofread the Vietnamese.

- Grass: looking straight down, the gaps between blades now show a painted undercoat of short
  shoots, not bare earth; it is flat paint (it does not move with the wind and has no depth),
  and on `low` the real blades over it are still sparse.
- Frame rate, snowman and the plumper cat (780M, one interleaved run, previous commit / this one): high, winter night by the snowman 30.6 / 30.4, winter day 35.8 / 37.7, cat at 1 m 44.7 / 43.8; low 118.3 / 115.8, 128.4 / 127.6, 142.6 / 141.4. All within the 1 to 2 fps these runs move by. The medium figures of that run are **not usable**: partway through, old and new alike fell to about 26 fps (something else was using the graphics card). Medium still needs measuring.
- Bấc: he stands quite still (no blink, no wave); by firelight his snow goes orange-pink, which is
  the fire's light but reads oddly; the straw bed is a flat textured disc with a faceted edge; the
  snow bank is four mounds, not a drift. On `low` his snow has no bump map. His lines are six and
  come round again. The animals' way in round the bank is one waypoint, watched in test runs only.
- Choco's stripes are as fine as the mesh allows: soft-edged up close, and the mask on the face is
  a few lines, not a real tabby's. The plumper trunk was checked in sit, loaf, sleep and stand at
  all three tiers from two sides; the stretch and groom poses were not looked at again.
- The redesigned shelf and page were looked at in desktop Chrome at 1280x800, by day and by night;
  the narrow (phone) layout was changed blind. The contents list is the browser's own select.
- Winter: snow on built things is a colour by surface angle, not a layer with thickness (no
  overhanging edge, nothing is buried); the corgi, companions, flowers and cherry limbs carry
  none. Ice cracks are a noise pattern and can look like jigsaw lines. Fire and smoke unchanged.
- Sunset: the shade line moves, but fast: on the summer test view it crosses the valley
  between about 16:40 and 17:20 on the clock (about 40 s of real time) and the floor is in
  shade some 40 minutes earlier than before the change (the crest seen from the valley is
  higher than the old ten-degree rule assumed). Not tuned against anything real. Dawn has its
  own colours and mountain light, but was judged from two screenshots only.
- A full unattended day-and-year cycle (64 minutes) has not been watched; the clock was checked
  at single hours, for two seconds of running, and for the jump-to-night button.
- The new flowers were looked at in one screenshot per season. Snowdrops are white on snow and
  hard to see; some cosmos petals shade brown; the tales in the journal were not looked at
  rendered (the code path ran without errors in `check.mjs story`).
- Cherry blossom reads as near-white with pink hearts; from a few metres the flowers on a
  card are soft. Bare winter twigs are few.
- Camellias are the rose model tinted red, not a camellia model. "Cúc hoạ mi" is the daisy model.
- `main.js` is still one ~1900-line orchestrator. Seasons, story and storage were moved into
  modules; camera, walking, UI wiring and the frame loop were not.

- Flowers: tulips, roses and sunflowers hold up at arm's length, but they are still built
  models with painted shading, not photographs. The owner called them "tạm ổn" but stiff; a
  per-stem lean and sway was added. Using photographed textures was offered and set aside
  by the owner for now (the no-image-files rule stands). Daisies and lavender have no close-up model. Cherry trees are
  clouds of cards and read as such from nearby.
- Far grass tufts look saw-toothed when zoomed in; some blades stand on bare rock.
- Mountain strata now vary by massif (three dips, blended by a slow noise) and fade where a face
  is not bedded; the forest is still grain, not trees, when zoomed right in.
- The pink square blotches on the gravel under the cherries were the painted petal litter (a
  thresholded square-lattice noise), not shadows: it now draws single oval petals per cell.
- The soft blocky patches seen on far green slopes were the mountain bump (ridged relief and
  tree crowns at a slant), not the shadow map; fixed for the foothills that were checked. Rock
  outcrops on the far meadow still have a stepped edge (the far grass tile, per instance).
- Muscari and winter heath (added this round) have one model each; the heath reads a little
  spiky up close. Their tales were written from general knowledge, not checked.
- The bench books: the Walden and Meditations quotations were checked against the Gutenberg
  texts; the Vietnamese renderings are ours and nobody fluent has proofread them. The reading
  notes and the valley books are fiction.
- Rock outcrops in the meadow are flat patches with painted relief, not geometry.
- Cabin and tent are much richer than before but still simple shapes; the signposts, the
  bench and the fence rails are plain boxes.
- Grass shade is an estimate from the clump field, not the blades' real shapes; seen straight
  down it reads as soft streaks. Companion and corgi shadows fall on the ground, grass and
  flowers but not on the bench, rocks or cabin; the corgi casts no shadow on itself outdoors.
  Flower shadows are as sharp as the map allows (4096 on high, 0.6 to 2.5 cm a texel by the hour).
- The cabin room: the windows are painted, not a view of the valley; the stove fire is a flat
  shader quad; by night the corner behind the stove is lifted by a weak warm fill light
  (`stoveFill`, no shadow), measured a little brighter, not tuned against anything real. The corgi's gait
  was checked in frame sequences (walk, trot) from the side only; its sit and lie poses are
  approximations (the hind legs fold by rotation, nothing bends like a real hock), and it can
  walk through a companion. Its AI was watched in test runs, not over a long session.
- Sunflower discs are a painted spiral pattern on a low dome, not modelled florets.
- "Dạo vườn" (`STROLL` in `main.js`) follows fixed waypoints; it does not avoid companions.
- `node tools/check.mjs fps` sometimes fails to start when run back to back (port still held);
  run it again.
- Companions are capsule figures. Their movement is interpolated from ten updates a second.
  The corgi is the same kind of model, with more pivots; it is cute at a few metres, plainly
  built from capsules at arm's length.
- Astronomy text in `lore.js` was re-read against general knowledge (two corrections made:
  Rigel's luminosity, Deneb's distance ratio). It was **not** checked against sources.
- Real constellation *shapes* are from RA/Dec, but their placement in the sky is arranged
  to fit the view, not astronomically correct. The story's "recognise a constellation"
  uses those arranged positions.
