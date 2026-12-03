// Car physics: a bicycle-flavoured arcade model. Velocity is split into
// forward and lateral parts; the lateral part decays with grip, so a car
// can be provoked into a drift that reads on screen and costs speed.
// Leaving the asphalt caps the top speed hard: braking early for the
// hairpin and the chicane is faster than skating across the salt.

import { SAMPLES, TRACK_WIDTH, nearestSampleIndex, distanceToCenterline } from './track.js';

export const CAR_LENGTH = 30;
export const CAR_WIDTH = 15;

export function makeCar(spec, slot) {
  return {
    name: spec.name,
    color: spec.color,
    accent: spec.accent,
    shape: spec.shape,
    skill: spec.skill,
    isPlayer: Boolean(spec.isPlayer),
    x: slot.x,
    y: slot.y,
    angle: slot.angle,
    vx: 0,
    vy: 0,
    sampleIndex: slot.index,
    totalProgress: slot.index / SAMPLES.length - 1,
    lap: 1,
    lapStartTime: 0,
    lastLapTime: null,
    bestLapTime: null,
    finished: false,
    finishTime: null,
    offTrack: false,
    drifting: false,
    scrape: 0,
  };
}

export function forwardSpeed(car) {
  return car.vx * Math.cos(car.angle) + car.vy * Math.sin(car.angle);
}

export function speedKmh(car) {
  return Math.round(Math.hypot(car.vx, car.vy) * 0.62);
}

export function stepCar(car, controls, dt) {
  const fx = Math.cos(car.angle);
  const fy = Math.sin(car.angle);
  let fwd = car.vx * fx + car.vy * fy;
  let lat = car.vx * -fy + car.vy * fx;

  car.sampleIndex = nearestSampleIndex(car.x, car.y, car.sampleIndex);
  car.offTrack = distanceToCenterline(car.x, car.y, car.sampleIndex) > TRACK_WIDTH / 2 - 4;

  const maxSpeed = car.offTrack ? 128 : 338;
  if (controls.throttle) fwd += (car.offTrack ? 150 : 268) * dt;
  if (controls.brake) fwd -= (fwd > 8 ? 390 : 150) * dt;
  fwd -= fwd * (car.offTrack ? 0.9 : 0.22) * dt;
  if (fwd > maxSpeed) fwd = Math.max(maxSpeed, fwd - 240 * dt);
  if (fwd < -70) fwd = -70;

  const steerAuthority = Math.min(1, Math.abs(fwd) / 70) * (fwd < 0 ? -1 : 1);
  car.angle += controls.steer * 2.55 * steerAuthority * dt * (car.offTrack ? 0.75 : 1);

  const wantsDrift = controls.handbrake && Math.abs(fwd) > 120;
  const grip = wantsDrift ? 2.1 : 9.5;
  lat *= Math.exp(-grip * dt);
  car.drifting = Math.abs(lat) > 34;
  if (car.drifting) fwd -= Math.abs(lat) * 0.35 * dt;

  const nfx = Math.cos(car.angle);
  const nfy = Math.sin(car.angle);
  car.vx = nfx * fwd + -nfy * lat;
  car.vy = nfy * fwd + nfx * lat;
  car.x += car.vx * dt;
  car.y += car.vy * dt;
  car.x = Math.max(16, Math.min(1264, car.x));
  car.y = Math.max(16, Math.min(704, car.y));

  const prevIndex = car.sampleIndex;
  car.sampleIndex = nearestSampleIndex(car.x, car.y, car.sampleIndex);
  let delta = car.sampleIndex - prevIndex;
  const n = SAMPLES.length;
  if (delta > n / 2) delta -= n;
  if (delta < -n / 2) delta += n;
  car.totalProgress += delta / n;
}

export function collideCars(cars) {
  for (let i = 0; i < cars.length; i++) {
    for (let j = i + 1; j < cars.length; j++) {
      const a = cars[i];
      const b = cars[j];
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const dist = Math.hypot(dx, dy);
      const minDist = 24;
      if (dist > 0.01 && dist < minDist) {
        const push = (minDist - dist) / 2;
        const ux = dx / dist;
        const uy = dy / dist;
        a.x -= ux * push;
        a.y -= uy * push;
        b.x += ux * push;
        b.y += uy * push;
        const damp = 0.86;
        a.vx *= damp;
        a.vy *= damp;
        b.vx *= damp;
        b.vy *= damp;
        a.scrape = 1;
        b.scrape = 1;
      }
    }
  }
}
