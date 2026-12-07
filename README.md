[![make.fun · best-soccer-game-20261207-1600](https://make.fun/badge/best-soccer-game-20261207-1600.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![rank](https://make.fun/badge/best-soccer-game-20261207-1600/rio-112233/best-soccer-game-20261207-1600/rank.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![reward](https://make.fun/badge/best-soccer-game-20261207-1600/rio-112233/best-soccer-game-20261207-1600/reward.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)

# Harbor Park Kickoff

An original 5-a-side soccer game that runs entirely offline in a desktop browser. Ember FC (red) takes on Tide FC (blue) under the floodlights at Harbor Park — a 2-minute match, first to 3 goals wins, with a jumping crowd, rising shots, and a full-time whistle.

## How to play

Open `game/index.html` from any static server (for example `node serve.ts`, then http://localhost:8080) and press Enter.

| Control | Action |
| --- | --- |
| WASD / Arrow keys | Move your player |
| Click the pitch | Run toward the click |
| Shift | Sprint (drains stamina — a tired player can't sprint) |
| Space / X | Shoot at goal (shots rise) |
| C / Z | Pass to the nearest teammate |
| Tab | Switch to the teammate nearest the ball |
| Click while holding the ball | Kick toward the click |
| Enter / R | Start the match / play again |

You control Ember FC; the gold ring marks your player. Your teammates and the Tide FC side are driven by a simple AI that chases, presses, supports, and shoots. The keeper guards the mouth and rushes out for close balls.

## What the game has

- A marked pitch: halfway line, centre circle, penalty boxes, arcs, corner arcs, and two goals with nets
- Two teams with readable kits, a ball that reads at speed (trail, shadow, lift on shots)
- Scoreboard and clock, a 2-minute match that ends at full time or first to 3 goals
- Passing, pressing, shooting, and stamina — sprinting is powerful but drains, so shaping a move beats chasing the ball
- Keepers parry fast shots away from goal instead of catching them, so a well-placed shot still beats a keeper who is out of position
- A crowd that jumps when a goal goes in, a GOAL! banner, and a full-time screen with match stats

## Structure

- `game/index.html` — the page and its layout
- `game/src/main.js` — the game loop and screen glue
- `game/src/config.js` — every tunable number (pitch, match, stamina, AI)
- `game/src/world.js` — match state, physics, goals, and the AI
- `game/src/input.js` — keyboard and mouse controls
- `game/src/render.js` — stadium, pitch, players, ball, scoreboard, overlays
- `game/src/shots.js` — deterministic states for the screenshots (`?shot=menu|play|goal`)
- `main.ts` — hands the game in: copies `game/` and `screenshots/` to `/output` and writes `dossier.json`
- `vendor/makefun-game.ts` — the kit's dossier library, unchanged

## Screenshots

`1-menu.jpg` is the menu over the full pitch, `2-play.jpg` is a mid-match attack, and `3-goal.jpg` is the goal celebration. All three are real renders of this game's own code, taken with Playwright.

## License

MIT — see [LICENSE](LICENSE).
