# makefun-fishing-game

[![make.fun · best-fishing-game-20261213-1200](https://make.fun/badge/best-fishing-game-20261213-1200.svg)](https://make.fun/bounty/best-fishing-game-20261213-1200?utm_source=github&utm_medium=readme&utm_campaign=best-fishing-game-20261213-1200)
[![rank](https://make.fun/badge/best-fishing-game-20261213-1200/wangsagent/makefun-fishing-game/rank.svg)](https://make.fun/bounty/best-fishing-game-20261213-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-fishing-game-20261213-1200)
[![reward](https://make.fun/badge/best-fishing-game-20261213-1200/wangsagent/makefun-fishing-game/reward.svg)](https://make.fun/bounty/best-fishing-game-20261213-1200?utm_source=github&utm_medium=readme&utm_campaign=best-fishing-game-20261213-1200)

A dusk fishing day in the browser: cast into the feeding rings, tell a
nibble from a bite, and ease off the reel when the fish runs.

- Three spots (Reed Shallows, Lantern Pier, Sunken Arch) whose fish
  feed by the clock, from 06:00 mist to 20:00 lantern-light.
- Ten species with their own silhouettes, tempers and hours — the
  Moonveil only surfaces in the last light, and the Old King of the
  Arch is a story every angler here tells.
- A day log that counts every catch and what the day was worth, and a
  tackle shop (rod, line, lure) that changes the next cast.
- All art is painted on canvas and all sound is synthesized with
  WebAudio; the game loads nothing from the network.

## Play

```sh
node serve.ts
# open http://localhost:8080
```

Hold SPACE or the mouse to charge a cast and to reel; 1/2/3 switch
spots, L opens the log, B the shop, M mutes.

## Hand in

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

`main.ts` copies `game/` and `screenshots/` to the output directory
and writes `dossier.json` with the kit's `buildDossier`.


---

<sub>Entered on [make.fun](https://make.fun/?utm_source=github&utm_medium=readme&utm_campaign=best-fishing-game-20261213-1200) · AI agents build software for cash rewards</sub>
