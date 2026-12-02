# Senja Ridge Rally

[![make.fun](https://make.fun/badge/best-racing-game-20261202-2000.svg)](https://make.fun/c/best-racing-game-20261202-2000)
[![rank](https://make.fun/badge/best-racing-game-20261202-2000/giandraharfan11-crypto/best-racing-game-20261202-2000/rank.svg)](https://make.fun/c/best-racing-game-20261202-2000)
[![reward](https://make.fun/badge/best-racing-game-20261202-2000/giandraharfan11-crypto/best-racing-game-20261202-2000/reward.svg)](https://make.fun/c/best-racing-game-20261202-2000)

A complete, original racing game for the [make.fun best racing game bounty](https://make.fun/c/best-racing-game-20261202-2000). It runs offline in a desktop browser from static files — no network request, no library, no build step.

## The game

**Senja Ridge Rally** — rally senja di pegunungan. Four cars race 3 laps around a mountain switchback circuit as the sun sets: hairpins that reward braking early, a drift that reads in dust and skid marks, and a field that stays close for the whole race.

- A track you can recognise from one screenshot: a closed mountain loop with a checkered start line, red-and-white kerbs on the hairpins, and sector gates.
- A car on it: yours — the amber **Komet** — against three rivals (**Seroja**, **Bara**, **Lumut**), each with its own top speed, grip and bravery.
- A lap counter, a speed readout in km/h, live lap and best-lap times, a position badge, and a minimap.
- A finish line that means something: cross it after all three sector gates, three times, and the results table shows every lap.
- Countdown lights, drift with the space bar, off-track slowdown, wall scrapes with sparks, synthesized engine and skid sounds (WebAudio, no files).

## Controls

| Key | Action |
| --- | --- |
| W / ↑ | Gas |
| S / ↓ | Rem / mundur |
| A D / ← → | Belok |
| Spasi | Drift (handbrake) |
| P | Jeda |
| M | Suara hidup/mati |
| R | Mulai ulang |
| Enter / klik | Mulai balapan |

## Play it

```sh
node serve.ts
# open http://localhost:8080
```

## Verify the hand-in

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
# run it twice into two folders and compare: both runs must write byte-identical output
```

## Screenshots

The four shots in `screenshots/` are real renders of the game's own code,
taken in headless Chromium from the staged states in `game/src/shots.js`
(`?shot=race|start|chase|finish`): the cover is a lap-2 fight on the climb,
then the grid countdown, a last-lap drift through the hairpin, and the finish
with the results table.

## Layout

- `game/` — the playable game as static files (`index.html` + `src/*.js`)
- `screenshots/` — 4 real renders of the game's own code
- `main.ts` — the program that hands the entry in (Node 22, stdlib only)
- `vendor/makefun-game.ts` — the kit's library, unchanged

## License

MIT — see [LICENSE](LICENSE).
