# Tanduran Cup — Sepak Bola Sawah 5v5

[![make.fun · best-soccer-game-20261207-1600](https://make.fun/badge/best-soccer-game-20261207-1600.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![rank](https://make.fun/badge/best-soccer-game-20261207-1600/nurdiyanto-87/best-soccer-game-20261207-1600-entry/rank.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![reward](https://make.fun/badge/best-soccer-game-20261207-1600/nurdiyanto-87/best-soccer-game-20261207-1600-entry/reward.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)

Built for the [make.fun "Make the best soccer game" bounty](https://make.fun/bounty/best-soccer-game-20261207-1600) ($100 in USDC).

A fast, complete 5v5 top-down soccer match in plain HTML5 + Canvas 2D, built for
the make.fun "Make the best soccer game" bounty. No libraries, no network requests,
no build step: open `game/index.html` from any static server and play.

## The match

- **Tanduran FC** (orange) vs **Komodo United** (teal) — two original teams, 5 players
  each: goalkeeper, two defenders, a midfielder and a forward.
- **2-minute match** with a live scoreboard and clock. First kick-off, goals with a
  `GOOOL!` banner and crowd roar, then full time with the result and a rematch.
- **You control the Tanduran player nearest the ball** (yellow ring). The game
  switches control automatically as play moves.
- **Passing, pressing, shooting and stamina**: sprint with Shift, but stamina drains
  and has to recover. Teammates spread out, opponents chase, tackle and shoot.
- **Sound is synthesised** with the Web Audio API (whistle, kick thump, crowd roar) —
  no audio files.

## Controls

| Input | Action |
| --- | --- |
| WASD / arrow keys | Move |
| Space | Shoot (near goal) or pass upfield toward the mouse |
| Click | Pass toward the click |
| Shift | Sprint (drains stamina) |
| P / Esc | Pause |

## Play it

```sh
node serve.ts
# open http://localhost:8080
```

## Layout

- `game/index.html` — the page, loads the modules below
- `game/src/config.js` — pitch, teams, timing and tuning
- `game/src/world.js` — match state: ball physics, AI, goals, clock, stamina
- `game/src/render.js` — everything drawn: pitch, crowd, players, scoreboard, screens
- `game/src/input.js` — keyboard + mouse
- `game/src/audio.js` — synthesised sounds (Web Audio, no files)
- `game/src/random.js` — seeded random for replays and screenshots
- `game/src/shots.js` — staged screenshot scenes (`?shot=start|play|goal|end`)
- `game/src/main.js` — boot, fixed-step loop and screens
- `main.ts` — hands the game in: copies `game/` + `screenshots/` to `/output` and
  writes `dossier.json` with the kit's `vendor/makefun-game.ts`

## License

MIT — see `LICENSE`.
