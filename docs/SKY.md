# Thiên đồ and Đài thiên văn: sources, scope, limits

Two places of their own, opened from the menu (Bầu trời). Neither changes the valley's sky, clock,
season, weather or fire. While either is open, the valley does not run, and nothing catches up
when it closes.

## How they are kept apart from the valley

| | Valley | Thiên đồ (`js/atlas/`) | Đài thiên văn (`js/observatory/`) |
|---|---|---|---|
| Drawn with | the WebGL scene | its own 2D canvas | DOM and 2D canvases; the existing telescope (2D) and solar-system model (its own scene) |
| Time | `WorldClock` | none | its own simulated moment (`obs.jd`), place and instrument (`obs.*`) |
| Saved in | `settings`, `story`, … | `atlas.*`; chapters played in `sky.myth`, read in `sky.read` | `obs.*`; eye observations in `sky.obs` (as before) |
| Writes into the valley | — | one diary line per chapter played (`y:<line><n>`, as before) | one diary line per first eye observation (`o:<id>`, as before) |

- `main.js` returns from its frame early while `atlas.active || obsv.active`: no clock, weather,
  fire, animals, rendering. On close, the frame clock is read again, so no time is caught up.
- The old star game on the valley's sky (mode `play`) is never entered any more. Asking for it
  (key M, the intro's button, `?auto=play`, the menu) opens Thiên đồ. The keepsake stars it left on
  the sky are no longer drawn. The optional constellation overlay (key C) shows every figure alike;
  it no longer marks the woven ones.
- Keys go to the open place only. The valley's music is ducked while one is open. Thiên đồ's
  sounds go on their own bus (`audio.gameCue`, level `atlas.vol`), and only while it is open.
- Old saves are kept: `game.woven` counts as woven in "Dệt chòm sao"; `sky.myth` chapters stay played.

## Thiên đồ

Three mechanics: weave (join a figure's real lines), route (star to star within a reach, past
shrouded stars), memory (a sequence on Lyra's five stars, shown with their Greek letters, a light
and a note; never sound alone). The modes are Thư giãn (no clock, no count) and Thử thách (fair
rules, nothing lost). Every step has three levels of hint, undo and retry. A step left half way is
saved (`atlas.cur`). Every chapter's tale can be read before it is played.

### The lines and their sources (all read on theoi.com or Wikipedia, Nov 2026)

**Perseus và Andromeda** (5 chapters). Follows Apollodorus, *Library* 2.4.3 (Frazer), compared with
Ovid, *Metamorphoses* 4.663–5.249, and Hyginus, *De Astronomia* 2.9–2.12 for the figures. Variants
named: how the monster dies (sword in Ovid; turned to stone in others). The route chapter (Algol to
Alpheratz) is the game's own adaptation.

**Orion và Bọ Cạp** (2 chapters). Follows Hyginus 2.26 and 2.34 (Earth sends the scorpion). Variants
named and not merged: Ovid, *Fasti* 5.493–544 (Orion dies shielding Leto); Aratus,
*Phaenomena* 634–646 (Artemis sends the scorpion).

**Orpheus và cây đàn lia** (3 chapters, new):
- The lyre: *Homeric Hymn to Hermes* (Evelyn-White): tortoise shell, reeds, ox-hide, horns, a
  cross-piece, "seven strings of sheep-gut"; Hermes gives the lyre to Apollo to settle the theft of
  the cattle.
- The descent: Apollodorus 1.3.2. The condition is that Orpheus does not turn round "until he
  should be come to his own house". In Ovid, *Metamorphoses* 10 (More), the condition is "if he
  turned his eyes to look at her". Both are given, as different.
- His death: Ovid, *Metamorphoses* 11 (the Ciconian women; the head and the lyre down the Hebrus
  to Lesbos). Apollodorus says the Maenads, and burial in Pieria.
- The lyre among the stars: from the Wikipedia page *Lyra*, which cites Ridpath's *Star Tales*:
  Zeus placed it, and the Muses buried Orpheus. **Not checked against the primary texts.** Hyginus
  2.7 and Eratosthenes, *Catasterismi* 24 could not be read (the pages returned errors). The game
  says so.
- The memory mechanic, and "not looking back" in the challenge, are the game's own; the game says so.

Not used: Ariadne and Corona Borealis, and the Argonauts. These were left for a later round rather
than written thin.

## Đài thiên văn: methods and range

- Positions: J2000 (stars and deep-sky objects from Wikipedia infoboxes), precessed to the date
  with Meeus, *Astronomical Algorithms*, ch. 21 (eq. 21.2–21.4). The horizon uses GMST (IAU 1982).
  Refraction uses Saemundsson (Meeus eq. 16.4, standard conditions). The Moon is topocentric in
  altitude.
- Sun and Moon: the Astronomical Almanac's low-precision formulae (about 0.01° and 0.3°).
  Planets: Standish (JPL), table 1. Venus' phase comes from the heliocentric geometry.
- Supported dates: 1950–2050 (the Almanac's formulae); others are refused. There are sample
  places and manual coordinates, with a fixed UTC offset (no summer time) and no geolocation.
- Horizon: geometric only. Mountains are not computed, and every screen says so.
- Night windows: sampled every 10 minutes from local noon to noon. A target that never rises,
  never sets, or has no dark sky that night is said to be so, and its curve is not drawn as a
  normal rise and set.
- Not an ephemeris. Errors are minutes of arc for the inner planets, up to ~10′ for Jupiter and
  Saturn.

### Targets (25)

Moon; Venus, Mars, Jupiter (Galilean moons, Meeus ch. 44), Saturn (ring
tilt, Meeus ch. 45), Uranus; Vega; Albireo, Mizar–Alcor, Polaris and its companion, ε Lyrae (the
double double); the Pleiades, the Double Cluster, M44; M13, M3 (globular); M42, M57, M27, M1;
M31, M33, M81, M82, M51. Each has its position, size and magnitude with a source, what a small
telescope shows, and what is illustration (field stars, cluster members, nebula shapes, galaxy
orientation where no position angle is given).

### The telescope

Three instruments with a purpose, not a rank: the 90 mm f/10 refractor (the one on the hill), 10×50
binoculars, and a 200 mm f/6 reflector. Magnification is F/f; the true field is 52°/magnification;
the faintest star is about 2 + 5·log10(D) in a dark sky; the resolving limit is 116/D″ (Dawes), never
better than the seeing (0.8–4″, set by the visitor). The sky's brightness (twilight, the Moon) lifts
the background and hides faint objects.

A screen pixel stands for several arcminutes of the eyepiece's apparent field, much coarser than the
eye, so a pair the instrument does split (wider than its limit and the seeing) is drawn at least
7 px apart, and the line under the view says so; a pair it cannot split is drawn at its true spacing
(one blob). A planet whose disc is only a dot gets a glare by its usual magnitude (rounded, not of
the date). Venus and Mercury show their phase from the heliocentric geometry.

"Minh hoạ tăng cường" is logged separately (mode `enh`) and never counts as seen by eye. There is no
way to look at the Sun.

### Constellations in space

Orion, the Big Dipper, Cassiopeia and Lyra at their measured distances. Where the star's own page
gives a measurement with an uncertainty, that is used and drawn as an error bar: Betelgeuse,
Alnitak, Alnilam, Mintaka, γ Cas and Vega. Other stars use the list pages' values, which carry no
uncertainty, and are shown as such. The log scale is labelled when it is on.

### Lessons

Day and night, seasons (day length by the usual approximation), Moon phases, why not every new
moon is an eclipse (geometry only, no dates), apparent retrograde motion (circular orbits, real
period and radius ratios; about seven months round one opposition, Mars' direction drawn unwrapped with
time going down, the backward part thick and dashed so it does not rest on colour), and perspective (opens the 3D view).
