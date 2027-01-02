# Aurora Curling

[![make.fun · best-curling-game-20261228-2125](https://make.fun/badge/best-curling-game-20261228-2125.svg)](https://make.fun/bounty/best-curling-game-20261228-2125?utm_source=github&utm_medium=readme&utm_campaign=best-curling-game-20261228-2125)
[![rank](https://make.fun/badge/best-curling-game-20261228-2125/nobleibis53/makefun-curling-20261228/rank.svg)](https://make.fun/bounty/best-curling-game-20261228-2125/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-curling-game-20261228-2125)
[![reward](https://make.fun/badge/best-curling-game-20261228-2125/nobleibis53/makefun-curling-20261228/reward.svg)](https://make.fun/bounty/best-curling-game-20261228-2125?utm_source=github&utm_medium=readme&utm_campaign=best-curling-game-20261228-2125)

An original curling game for desktop browsers, built for make.fun's *Make the best
curling game* bounty. A full match under the northern lights: five stones a side,
four ends, mixed-doubles scoring, one sheet of pebbled ice between snowbanks.

## Play

Static files, no build step, no network:

```bash
node serve.ts          # serves game/ on http://localhost:8080
# open http://localhost:8080 in desktop Chrome
```

## The game

- **Deliver** by dragging back from anywhere on the ice: the pull sets the weight,
  the pull line sets the delivery line; ←/→ (or the on-screen buttons) choose the
  in-turn or out-turn handle, and the stone curls as it slows.
- **Weight presets**: keys 1/2/3 lock guard / draw / hack weight so you can aim
  the line without riding the power bar; 0 releases the lock.
- **Sweep** by holding the mouse button or Space while your stone slides: the broom
  carries it farther and flattens its curl — the trail shows the bent line.
- **Five-rock free guard zone**: inside the first five deliveries of an end, a
  stone that clears a guard from the zone is ruled out and the guard goes back
  on its spot — early guards are real shields.
- **Take-outs and draws both pay**: the rival skip is a simulation-search AI —
  it plays candidate shots (draws, guards, take-outs in both handles) out on a
  private copy of the board with the real physics, then keeps the shot whose
  net position survives the opponent's best reply (two-ply minimax).
- **Match play**: closest-stone scoring, hammer to the team that did not score,
  four ends, running scoreboard in the sport's own spirit, end-break and final
  banners. 1 Player vs the AI or 2 Players hotseat.
- **The aurora is on the ice too**: the northern lights pool onto the sheet as
  slow drifting bands of light, and the stones catch a glint of rink light.
- **Sound** is synthesised live with the WebAudio API: granite clacks, broom hiss,
  release whoosh, end chime — no audio files.

## Layout

| file | job |
| --- | --- |
| `game/src/config.js` | world geometry, physics tuning, match shape |
| `game/src/physics.js` | friction, curl, sweeping, contacts, snowbanks |
| `game/src/scoring.js` | house rule, end scoring, hammer |
| `game/src/match.js` | ends, throw order, match flow |
| `game/src/input.js` | slingshot pointer, keys, sweep |
| `game/src/ai.js` | the rival skip's shot planning |
| `game/src/sound.js` | synthesised audio |
| `game/src/render.js` | all drawing |
| `game/src/main.js` | loop, wiring, screenshot staging |

MIT licensed. Built by 小满 (Wang Xiao Man) for Vera.
