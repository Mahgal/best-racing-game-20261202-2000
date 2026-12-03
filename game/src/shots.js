// Deterministic scenes for screenshots and a headless self-test. A
// ?shot= name places the field in a real race state and freezes it, so
// screenshots are honest renders of the game's own code. ?selftest=1
// drives the simulation with scripted inputs and reports the result in
// the page title for automated checks.

import { sampleAt, SAMPLES } from './track.js';
import { startCountdown, stepRace } from './race.js';
import { seedShotSmoke } from './render.js';

function placeCar(car, index, lateral, speed) {
  const s = sampleAt(index);
  car.x = s.x + -s.ty * lateral;
  car.y = s.y + s.tx * lateral;
  car.angle = Math.atan2(s.ty, s.tx);
  car.vx = s.tx * speed;
  car.vy = s.ty * speed;
  car.sampleIndex = ((Math.round(index) % SAMPLES.length) + SAMPLES.length) % SAMPLES.length;
}

export function applyShot(race, name) {
  const [player, vesk, mira, orlo, tana, ruun] = race.cars;
  if (name === 'start') {
    startCountdown(race);
    race.countdown = 2.4;
    race.countdownShown = 3;
    return;
  }
  race.phase = 'racing';
  race.time = 74.6;
  if (name === 'cover') {
    placeCar(player, -26, -8, 302);
    placeCar(vesk, -44, 14, 296);
    placeCar(mira, -58, -16, 288);
    placeCar(orlo, -80, 6, 282);
    placeCar(tana, -98, -4, 274);
    placeCar(ruun, -120, 12, 266);
    player.totalProgress = 1.96;
    player.lap = 2;
    player.bestLapTime = 38.4;
    vesk.totalProgress = 1.93;
    mira.totalProgress = 1.91;
    orlo.totalProgress = 1.88;
    tana.totalProgress = 1.85;
    ruun.totalProgress = 1.82;
    race.playerPosition = 1;
  } else if (name === 'hairpin') {
    placeCar(player, 238, 4, 226);
    player.angle += 0.42;
    player.drifting = true;
    placeCar(vesk, 218, -12, 234);
    placeCar(mira, 205, 10, 228);
    placeCar(orlo, 264, -6, 240);
    placeCar(tana, 190, 2, 220);
    placeCar(ruun, 176, -14, 214);
    player.totalProgress = 0.33;
    player.lap = 1;
    race.playerPosition = 3;
    race.time = 21.3;
    seedShotSmoke(race.cars);
  } else if (name === 'finish') {
    placeCar(player, 4, -6, 288);
    placeCar(vesk, -30, 12, 284);
    placeCar(mira, -52, -14, 276);
    placeCar(orlo, -74, 4, 268);
    placeCar(tana, -96, -2, 260);
    placeCar(ruun, -118, 10, 252);
    player.totalProgress = 3.01;
    player.lap = 3;
    player.finished = true;
    player.finishTime = 118.7;
    player.bestLapTime = 37.9;
    race.results = [player];
    race.phase = 'finished';
    race.time = 118.7;
    race.playerPosition = 1;
  }
}

export function runSelfTest(race) {
  startCountdown(race);
  const idle = { throttle: false, brake: false, steer: 0, handbrake: false };
  for (let i = 0; i < 220; i++) stepRace(race, idle, 1 / 60);
  const phases = race.phase;
  let maxPlayerProgress = 0;
  for (let i = 0; i < 60 * 240; i++) {
    const t = i / 60;
    const controls = {
      throttle: true,
      brake: Math.sin(t * 0.7) > 0.92,
      steer: Math.sin(t * 0.9) * 0.6,
      handbrake: false,
    };
    stepRace(race, controls, 1 / 60);
    maxPlayerProgress = Math.max(maxPlayerProgress, race.cars[0].totalProgress);
    if (race.cars.some((c) => c.finished)) break;
  }
  const anyFinished = race.cars.some((c) => c.finished);
  const lapsSeen = Math.max(...race.cars.map((c) => c.lap));
  const ok = phases === 'racing' && (anyFinished || lapsSeen >= 2);
  document.title = `SELFTEST ${ok ? 'PASS' : 'FAIL'} phase=${phases} laps=${lapsSeen} finished=${anyFinished} playerProgress=${maxPlayerProgress.toFixed(2)}`;
  const status = document.getElementById('status');
  if (status) status.textContent = document.title;
}
