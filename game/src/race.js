// Race state: the grid, the countdown, lap counting from unwrapped
// centreline progress, live positions and the finish. Three laps, six
// cars, one winner.

import { gridSlot } from './track.js';
import { makeCar, stepCar, collideCars } from './car.js';
import { aiControls } from './ai.js';

export const TOTAL_LAPS = 3;

const FIELD = [
  { name: 'YOU', color: '#ffcf3f', accent: '#20242c', shape: 'wedge', skill: 1, isPlayer: true },
  { name: 'VESK', color: '#e5484d', accent: '#ffffff', shape: 'fin', skill: 0.985 },
  { name: 'MIRA', color: '#3e9be9', accent: '#0d2c47', shape: 'round', skill: 0.97 },
  { name: 'ORLO', color: '#46c26a', accent: '#ffffff', shape: 'wedge', skill: 0.955 },
  { name: 'TANA', color: '#b07fe8', accent: '#2a1745', shape: 'fin', skill: 0.94 },
  { name: 'RUUN', color: '#f07f3c', accent: '#ffffff', shape: 'round', skill: 0.925 },
];

const LANE_OFFSETS = [0, -18, 16, -10, 20, -22];

export function makeRace() {
  const cars = FIELD.map((spec, i) => {
    const car = makeCar(spec, gridSlot(i));
    car.laneOffset = LANE_OFFSETS[i];
    return car;
  });
  return {
    phase: 'menu',
    cars,
    time: 0,
    countdown: 0,
    countdownShown: 4,
    paused: false,
    message: '',
    messageUntil: 0,
    playerPosition: 1,
    results: [],
  };
}

export function startCountdown(race) {
  race.phase = 'countdown';
  race.countdown = 3.2;
  race.countdownShown = 4;
  race.time = 0;
  for (const car of race.cars) {
    car.lapStartTime = 0;
  }
}

export function resetRace(race) {
  const fresh = makeRace();
  race.phase = fresh.phase;
  race.cars = fresh.cars;
  race.time = 0;
  race.countdown = 0;
  race.paused = false;
  race.message = '';
  race.results = [];
  race.playerPosition = 6;
}

function updateLaps(car, race, events) {
  const lapFloat = car.totalProgress;
  const newLap = Math.floor(lapFloat) + 1;
  if (newLap > car.lap && !car.finished) {
    const lapTime = race.time - car.lapStartTime;
    car.lastLapTime = lapTime;
    if (car.bestLapTime === null || lapTime < car.bestLapTime) car.bestLapTime = lapTime;
    car.lapStartTime = race.time;
    car.lap = newLap;
    if (car.isPlayer) events.push('lap');
  }
  if (lapFloat >= TOTAL_LAPS && !car.finished) {
    car.finished = true;
    car.finishTime = race.time;
    race.results.push(car);
    if (car.isPlayer) {
      race.phase = 'finished';
      events.push('finish');
    }
  }
}

export function rankedCars(race) {
  return [...race.cars].sort((a, b) => {
    if (a.finished && b.finished) return a.finishTime - b.finishTime;
    if (a.finished) return -1;
    if (b.finished) return 1;
    return b.totalProgress - a.totalProgress;
  });
}

export function stepRace(race, playerInput, dt) {
  const events = [];
  if (race.phase === 'countdown') {
    race.countdown -= dt;
    const shown = Math.ceil(race.countdown);
    if (shown !== race.countdownShown && shown >= 0) {
      race.countdownShown = shown;
      events.push(shown === 0 ? 'go' : 'count');
    }
    if (race.countdown <= 0) {
      race.phase = 'racing';
      race.time = 0;
      for (const car of race.cars) car.lapStartTime = 0;
    }
    return events;
  }
  if (race.phase !== 'racing' && race.phase !== 'finished') return events;

  race.time += dt;
  for (const car of race.cars) {
    if (car.finished && race.phase === 'finished') continue;
    const controls = car.isPlayer && race.phase === 'racing'
      ? playerInput
      : aiControls(car, race, dt);
    stepCar(car, controls, dt);
    updateLaps(car, race, events);
  }
  collideCars(race.cars);
  const ranked = rankedCars(race);
  race.playerPosition = ranked.findIndex((c) => c.isPlayer) + 1;
  return events;
}

export function formatTime(seconds) {
  if (seconds === null || seconds === undefined) return '--:--.-';
  const m = Math.floor(seconds / 60);
  const s = seconds - m * 60;
  return `${m}:${s.toFixed(1).padStart(4, '0')}`;
}
