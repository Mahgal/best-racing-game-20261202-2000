// Rival drivers: each aims at a point ahead on the centreline with its
// own lateral offset, brakes for the curvature it can see coming, and
// gets a small rubber-band so the field stays in one fight all race.

import { sampleAt, maxCurvatureAhead, TRACK_WIDTH } from './track.js';
import { forwardSpeed } from './car.js';

function wrapAngle(a) {
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
}

export function aiControls(car, race, dt) {
  const speed = Math.max(0, forwardSpeed(car));
  const lookahead = 14 + speed * 0.16;
  const wobble = Math.sin(race.time * 0.35 + car.skill * 17) * 10;
  const offset = Math.max(-TRACK_WIDTH / 2 + 12, Math.min(TRACK_WIDTH / 2 - 12, car.laneOffset + wobble));
  const target = sampleAt(car.sampleIndex + lookahead);
  const tx = target.x + -target.ty * offset;
  const ty = target.y + target.tx * offset;
  const desired = Math.atan2(ty - car.y, tx - car.x);
  const steer = Math.max(-1, Math.min(1, wrapAngle(desired - car.angle) * 2.4));

  const curvature = maxCurvatureAhead(car.sampleIndex, 90);
  let targetSpeed = 338 - curvature * 620;
  targetSpeed = Math.max(96, Math.min(338, targetSpeed)) * car.skill;

  const player = race.cars[0];
  const gap = car.totalProgress - player.totalProgress;
  if (gap < -0.06) targetSpeed *= 1.07;
  if (gap > 0.06) targetSpeed *= 0.95;

  const controls = { throttle: false, brake: false, steer, handbrake: false };
  if (speed < targetSpeed - 6) controls.throttle = true;
  if (speed > targetSpeed + 14) controls.brake = true;
  if (Math.abs(steer) > 0.85 && speed > 210) controls.handbrake = true;
  return controls;
}
