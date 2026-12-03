// Saltpan Sprint entry point: wires input, audio, the race simulation
// and the renderer together, and runs the fixed-step game loop.

import { makeRace, startCountdown, resetRace, stepRace } from './race.js';
import { makeInput, playerControls, pressedOnce } from './input.js';
import { makeAudio } from './audio.js';
import { drawGame, spawnParticles, buttonAt } from './render.js';
import { applyShot, runSelfTest } from './shots.js';
import { forwardSpeed } from './car.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const status = document.getElementById('status');
const race = makeRace();
const audio = makeAudio();

function activate(action) {
  audio.unlock();
  if (action === 'start' && race.phase === 'menu') {
    startCountdown(race);
    status.textContent = 'Race starting';
  }
  if (action === 'again' && race.phase === 'finished') {
    resetRace(race);
    startCountdown(race);
    status.textContent = 'Race starting';
  }
  if (action === 'mute') {
    const muted = audio.toggleMute();
    status.textContent = muted ? 'Sound off' : 'Sound on';
  }
}

const input = makeInput(canvas, (x, y) => {
  const action = buttonAt(race, x, y);
  if (action) activate(action);
});

const params = new URLSearchParams(window.location.search);
const shotName = params.get('shot');
if (params.get('selftest')) {
  runSelfTest(race);
} else if (shotName) {
  applyShot(race, shotName);
}

function handleKeys() {
  if (pressedOnce(input, 'Enter')) {
    if (race.phase === 'menu') activate('start');
    else if (race.phase === 'finished') activate('again');
  }
  if (pressedOnce(input, 'KeyR')) {
    resetRace(race);
    startCountdown(race);
  }
  if (pressedOnce(input, 'KeyP') && race.phase === 'racing') {
    race.paused = !race.paused;
  }
  if (pressedOnce(input, 'KeyM')) activate('mute');
}

function handleEvents(events) {
  for (const event of events) {
    if (event === 'count') audio.countdown(false);
    if (event === 'go') {
      audio.countdown(true);
      status.textContent = 'Go';
    }
    if (event === 'lap') {
      audio.lap();
      status.textContent = race.cars[0].lap >= 3 ? 'Final lap' : `Lap ${race.cars[0].lap}`;
    }
    if (event === 'finish') {
      audio.finish();
      status.textContent = 'Finished';
    }
  }
}

let lastTime = performance.now();
let accumulator = 0;
const STEP = 1 / 60;

function frame(now) {
  const elapsed = Math.min(0.1, (now - lastTime) / 1000);
  lastTime = now;
  handleKeys();
  if (!shotName && !race.paused) {
    accumulator += elapsed;
    while (accumulator >= STEP) {
      const events = stepRace(race, playerControls(input), STEP);
      handleEvents(events);
      accumulator -= STEP;
    }
    spawnParticles(race.cars, elapsed);
  }
  const player = race.cars[0];
  audio.engine(Math.min(1, Math.abs(forwardSpeed(player)) / 338), player.drifting, race.phase === 'racing');
  drawGame(ctx, race, input, audio.muted);
  requestAnimationFrame(frame);
}

requestAnimationFrame(frame);
