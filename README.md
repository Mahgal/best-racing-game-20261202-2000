# Saltpan Sprint

![make.fun](https://make.fun/badge/best-racing-game-20261202-2000.svg)
![rank](https://make.fun/badge/best-racing-game-20261202-2000/Mahgal/best-racing-game-20261202-2000/rank.svg)
![reward](https://make.fun/badge/best-racing-game-20261202-2000/Mahgal/best-racing-game-20261202-2000/reward.svg)

An entry in [make.fun's best racing game bounty](https://make.fun/bounty/best-racing-game-20261202-2000).

Saltpan Sprint is a three-lap top-down grand prix on a white salt flat.
Six cars share one screen: brake early for the south-east hairpin and the
western chicane, because the salt off the racing line is slow and dusty.
Drift with the handbrake, watch the lap counter and speedometer, and beat
five rivals who brake for corners and fight back with a rubber band.

## Play

Serve `game/` with any static file server and open `game/index.html` in a
desktop browser. The game runs fully offline.

- Arrows or WASD: drive
- Space: handbrake
- Enter or the START RACE button: start
- P: pause · R: restart · M: mute

## Hand in

`main.ts` (Node 22) copies `game/` and `screenshots/` to the output
directory and writes `dossier.json`:

```
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

MIT licensed; see `LICENSE`.
