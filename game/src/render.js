// Rendering: the whole circuit fits one screen, so a single frame shows
// the track, the field, the finish line and the instruments. The salt
// flat, kerbs, cars and HUD are all drawn with canvas paths; no image
// files are loaded.

import { SAMPLES, TRACK_WIDTH, FINISH_INDEX, sampleAt } from './track.js';
import { CAR_LENGTH, CAR_WIDTH, speedKmh, forwardSpeed } from './car.js';
import { TOTAL_LAPS, rankedCars, formatTime } from './race.js';

export const VIEW_W = 1280;
export const VIEW_H = 720;

export const BUTTONS = {
  start: { x: 490, y: 470, w: 300, h: 64, label: 'START RACE' },
  again: { x: 570, y: 520, w: 300, h: 64, label: 'RACE AGAIN' },
  mute: { x: 1212, y: 14, w: 54, h: 34, label: 'MUTE' },
};

function seededRandom(seed) {
  let state = seed >>> 0;
  return () => {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

const DECOR = (() => {
  const rand = seededRandom(20261202);
  const items = [];
  let guard = 0;
  while (items.length < 90 && guard < 3000) {
    guard++;
    const x = 20 + rand() * (VIEW_W - 40);
    const y = 20 + rand() * (VIEW_H - 40);
    let clear = true;
    for (let i = 0; i < SAMPLES.length; i += 10) {
      const s = SAMPLES[i];
      if (Math.hypot(s.x - x, s.y - y) < TRACK_WIDTH / 2 + 26) {
        clear = false;
        break;
      }
    }
    if (clear) items.push({ x, y, kind: rand() < 0.55 ? 'crack' : 'shrub', size: 5 + rand() * 13, rot: rand() * Math.PI });
  }
  return items;
})();

const particles = [];

export function spawnParticles(cars, dt) {
  for (const car of cars) {
    const speed = Math.hypot(car.vx, car.vy);
    if (car.drifting && speed > 60) {
      particles.push({ x: car.x - Math.cos(car.angle) * 10, y: car.y - Math.sin(car.angle) * 10, vx: -car.vx * 0.12, vy: -car.vy * 0.12, life: 0.55, maxLife: 0.55, size: 7, color: 'rgba(235,235,235,0.55)' });
    }
    if (car.offTrack && speed > 50) {
      particles.push({ x: car.x, y: car.y, vx: (Math.random() - 0.5) * 30, vy: (Math.random() - 0.5) * 30, life: 0.7, maxLife: 0.7, size: 9, color: 'rgba(198,164,110,0.5)' });
    }
    if (car.scrape > 0) {
      car.scrape = 0;
      for (let i = 0; i < 6; i++) {
        particles.push({ x: car.x, y: car.y, vx: (Math.random() - 0.5) * 160, vy: (Math.random() - 0.5) * 160, life: 0.25, maxLife: 0.25, size: 2.5, color: 'rgba(255,190,60,0.9)' });
      }
    }
  }
  for (let i = particles.length - 1; i >= 0; i--) {
    const p = particles[i];
    p.life -= dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    if (p.life <= 0) particles.splice(i, 1);
  }
}

function drawSaltFlat(ctx) {
  ctx.fillStyle = '#e9e2cf';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.fillStyle = '#ded2b8';
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(420, 0);
  ctx.lineTo(300, 90);
  ctx.lineTo(0, 130);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#d8c9a8';
  ctx.beginPath();
  ctx.moveTo(VIEW_W, VIEW_H);
  ctx.lineTo(900, VIEW_H);
  ctx.lineTo(1020, 640);
  ctx.lineTo(VIEW_W, 600);
  ctx.closePath();
  ctx.fill();
  for (const d of DECOR) {
    if (d.kind === 'crack') {
      ctx.strokeStyle = 'rgba(150,132,96,0.55)';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(d.x - d.size, d.y);
      ctx.lineTo(d.x - d.size * 0.3, d.y + d.size * 0.3);
      ctx.lineTo(d.x + d.size * 0.4, d.y - d.size * 0.2);
      ctx.lineTo(d.x + d.size, d.y + d.size * 0.25);
      ctx.stroke();
    } else {
      ctx.fillStyle = 'rgba(112,124,74,0.8)';
      ctx.beginPath();
      ctx.arc(d.x, d.y, d.size * 0.45, 0, Math.PI * 2);
      ctx.arc(d.x + d.size * 0.4, d.y + 2, d.size * 0.32, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

function strokeCenterline(ctx, width, style) {
  ctx.strokeStyle = style;
  ctx.lineWidth = width;
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.beginPath();
  SAMPLES.forEach((s, i) => {
    if (i === 0) ctx.moveTo(s.x, s.y);
    else ctx.lineTo(s.x, s.y);
  });
  ctx.closePath();
  ctx.stroke();
}

function drawKerbs(ctx) {
  const step = 9;
  for (let i = 0; i < SAMPLES.length; i += step) {
    const a = sampleAt(i);
    const b = sampleAt(i + step);
    ctx.strokeStyle = Math.floor(i / step) % 2 === 0 ? '#d64541' : '#f4f1e8';
    ctx.lineWidth = TRACK_WIDTH + 12;
    ctx.lineCap = 'butt';
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
    ctx.stroke();
  }
}

function drawFinishLine(ctx) {
  const s = sampleAt(FINISH_INDEX);
  ctx.save();
  ctx.translate(s.x, s.y);
  ctx.rotate(Math.atan2(s.ty, s.tx));
  const half = TRACK_WIDTH / 2;
  const cell = 11;
  for (let row = 0; row < 2; row++) {
    for (let col = 0; col < 8; col++) {
      ctx.fillStyle = (row + col) % 2 === 0 ? '#14181f' : '#f7f5ee';
      ctx.fillRect(-cell + row * cell, -half + col * cell, cell, cell);
    }
  }
  ctx.restore();
  ctx.fillStyle = '#14181f';
  ctx.font = '700 15px Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('FINISH', s.x, s.y - half - 14);
}

function drawTrack(ctx) {
  drawKerbs(ctx);
  strokeCenterline(ctx, TRACK_WIDTH, '#333a45');
  strokeCenterline(ctx, TRACK_WIDTH - 10, '#3d4654');
  ctx.setLineDash([16, 20]);
  strokeCenterline(ctx, 3, 'rgba(240,238,230,0.65)');
  ctx.setLineDash([]);
  drawFinishLine(ctx);
}

function drawCarBody(ctx, car) {
  const L = CAR_LENGTH / 2;
  const W = CAR_WIDTH / 2;
  ctx.fillStyle = 'rgba(20,20,20,0.28)';
  ctx.beginPath();
  ctx.ellipse(2, 3, L + 2, W + 1, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#15181d';
  for (const [wx, wy] of [[L - 6, -W - 1], [L - 6, W - 3], [-L + 2, -W - 1], [-L + 2, W - 3]]) {
    ctx.fillRect(wx, wy, 7, 4);
  }
  ctx.fillStyle = car.color;
  ctx.beginPath();
  if (car.shape === 'wedge') {
    ctx.moveTo(L + 3, 0);
    ctx.lineTo(L - 7, -W);
    ctx.lineTo(-L, -W + 1);
    ctx.lineTo(-L - 2, 0);
    ctx.lineTo(-L, W - 1);
    ctx.lineTo(L - 7, W);
  } else if (car.shape === 'round') {
    ctx.moveTo(L, -W + 3);
    ctx.quadraticCurveTo(L + 3, 0, L, W - 3);
    ctx.lineTo(-L + 3, W);
    ctx.quadraticCurveTo(-L - 3, 0, -L + 3, -W);
  } else {
    ctx.moveTo(L, -W + 2);
    ctx.lineTo(L - 4, -W);
    ctx.lineTo(-L, -W);
    ctx.lineTo(-L, W);
    ctx.lineTo(L - 4, W);
    ctx.lineTo(L, W - 2);
  }
  ctx.closePath();
  ctx.fill();
  if (car.shape === 'fin') {
    ctx.fillStyle = car.accent;
    ctx.fillRect(-L - 3, -1.5, 9, 3);
    ctx.fillRect(-L - 4, -W, 3, CAR_WIDTH);
  }
  ctx.fillStyle = car.accent;
  ctx.fillRect(-2, -W + 2, 3, CAR_WIDTH - 4);
  ctx.fillStyle = '#1b2531';
  ctx.beginPath();
  ctx.ellipse(1, 0, 6.5, 4.2, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(160,210,240,0.85)';
  ctx.beginPath();
  ctx.ellipse(3, 0, 3.2, 2.4, 0, 0, Math.PI * 2);
  ctx.fill();
}

function drawCars(ctx, cars) {
  for (const car of cars) {
    const speed = Math.hypot(car.vx, car.vy);
    if (speed > 240) {
      ctx.strokeStyle = 'rgba(255,255,255,0.35)';
      ctx.lineWidth = 2;
      for (let i = -1; i <= 1; i++) {
        const ox = -Math.sin(car.angle) * i * 9;
        const oy = Math.cos(car.angle) * i * 9;
        ctx.beginPath();
        ctx.moveTo(car.x + ox - Math.cos(car.angle) * 16, car.y + oy - Math.sin(car.angle) * 16);
        ctx.lineTo(car.x + ox - Math.cos(car.angle) * (30 + speed * 0.08), car.y + oy - Math.sin(car.angle) * (30 + speed * 0.08));
        ctx.stroke();
      }
    }
    ctx.save();
    ctx.translate(car.x, car.y);
    ctx.rotate(car.angle);
    drawCarBody(ctx, car);
    ctx.restore();
    if (car.isPlayer) {
      ctx.fillStyle = '#14181f';
      ctx.beginPath();
      ctx.moveTo(car.x - 6, car.y - 24);
      ctx.lineTo(car.x + 6, car.y - 24);
      ctx.lineTo(car.x, car.y - 16);
      ctx.closePath();
      ctx.fill();
    }
  }
}

function drawParticles(ctx) {
  for (const p of particles) {
    ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function panel(ctx, x, y, w, h) {
  ctx.fillStyle = 'rgba(16,20,27,0.82)';
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 10);
  ctx.fill();
}

function drawButton(ctx, button, hover) {
  ctx.fillStyle = hover ? '#ffb52e' : '#ffcf3f';
  ctx.beginPath();
  ctx.roundRect(button.x, button.y, button.w, button.h, 12);
  ctx.fill();
  ctx.fillStyle = '#14181f';
  ctx.font = '800 26px Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(button.label, button.x + button.w / 2, button.y + button.h / 2 + 1);
  ctx.textBaseline = 'alphabetic';
}

function inside(button, x, y) {
  return x >= button.x && x <= button.x + button.w && y >= button.y && y <= button.y + button.h;
}

export function buttonAt(race, x, y) {
  if (inside(BUTTONS.mute, x, y)) return 'mute';
  if (race.phase === 'menu' && inside(BUTTONS.start, x, y)) return 'start';
  if (race.phase === 'finished' && inside(BUTTONS.again, x, y)) return 'again';
  return null;
}

function drawHud(ctx, race, input, muted) {
  const player = race.cars[0];
  panel(ctx, 14, 12, 300, 62);
  ctx.fillStyle = '#f4f1e8';
  ctx.font = '800 30px Arial, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(`LAP ${Math.min(player.lap, TOTAL_LAPS)}/${TOTAL_LAPS}`, 28, 52);
  ctx.font = '700 20px Arial, sans-serif';
  ctx.fillStyle = '#ffcf3f';
  ctx.fillText(`POS ${race.playerPosition}/6`, 196, 52);

  panel(ctx, 950, 12, 248, 62);
  ctx.fillStyle = '#f4f1e8';
  ctx.font = '700 19px Arial, sans-serif';
  ctx.fillText(`TIME ${formatTime(race.time)}`, 964, 40);
  ctx.font = '600 16px Arial, sans-serif';
  ctx.fillStyle = '#b9c4d4';
  ctx.fillText(`BEST ${formatTime(player.bestLapTime)}`, 964, 64);

  const kmh = speedKmh(player);
  panel(ctx, 1052, 612, 214, 94);
  ctx.fillStyle = '#f4f1e8';
  ctx.font = '800 52px Arial, sans-serif';
  ctx.textAlign = 'right';
  ctx.fillText(String(kmh), 1186, 664);
  ctx.font = '700 18px Arial, sans-serif';
  ctx.fillStyle = '#ffcf3f';
  ctx.fillText('km/h', 1252, 664);
  ctx.fillStyle = '#2a323f';
  ctx.fillRect(1066, 678, 186, 10);
  ctx.fillStyle = player.offTrack ? '#e5484d' : '#46c26a';
  ctx.fillRect(1066, 678, 186 * Math.min(1, kmh / 210), 10);
  ctx.textAlign = 'left';

  ctx.fillStyle = 'rgba(20,24,31,0.75)';
  ctx.font = '600 15px Arial, sans-serif';
  ctx.fillText('Arrows / WASD drive · Space handbrake · P pause · R restart', 16, 704);

  ctx.fillStyle = inside(BUTTONS.mute, input.mouseX, input.mouseY) ? '#3a4353' : 'rgba(16,20,27,0.82)';
  ctx.beginPath();
  ctx.roundRect(BUTTONS.mute.x, BUTTONS.mute.y, BUTTONS.mute.w, BUTTONS.mute.h, 8);
  ctx.fill();
  ctx.fillStyle = '#f4f1e8';
  ctx.font = '700 13px Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(muted ? 'SOUND' : 'MUTE', BUTTONS.mute.x + BUTTONS.mute.w / 2, BUTTONS.mute.y + 22);
  ctx.textAlign = 'left';

  const tangent = sampleAt(player.sampleIndex);
  const wrongWay = forwardSpeed(player) > 40 && (player.vx * tangent.tx + player.vy * tangent.ty) < -30;
  if (race.phase === 'racing' && wrongWay) {
    ctx.fillStyle = '#e5484d';
    ctx.font = '800 34px Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('WRONG WAY', VIEW_W / 2, 120);
    ctx.textAlign = 'left';
  }
}

function drawMenu(ctx, race, input) {
  ctx.fillStyle = 'rgba(16,20,27,0.45)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  panel(ctx, 340, 150, 600, 440);
  ctx.fillStyle = '#ffcf3f';
  ctx.font = '800 54px Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('SALTPAN SPRINT', VIEW_W / 2, 222);
  ctx.fillStyle = '#f4f1e8';
  ctx.font = '600 20px Arial, sans-serif';
  ctx.fillText('Three laps of the white flats against five rivals.', VIEW_W / 2, 262);
  ctx.font = '500 17px Arial, sans-serif';
  ctx.fillStyle = '#b9c4d4';
  ctx.fillText('Brake early for the hairpin and the chicane —', VIEW_W / 2, 306);
  ctx.fillText('the salt off the racing line is slow and dusty.', VIEW_W / 2, 330);
  ctx.fillText('Arrows or WASD to drive · Space handbrake', VIEW_W / 2, 380);
  ctx.fillText('Enter starts · P pauses · R restarts · M mutes', VIEW_W / 2, 406);
  drawButton(ctx, BUTTONS.start, inside(BUTTONS.start, input.mouseX, input.mouseY));
  ctx.textAlign = 'left';
}

function drawCountdown(ctx, race) {
  const shown = Math.max(0, Math.ceil(race.countdown));
  panel(ctx, VIEW_W / 2 - 110, 222, 220, 62);
  for (let i = 0; i < 3; i++) {
    ctx.fillStyle = shown <= 3 - i ? '#e5484d' : '#3a4353';
    ctx.beginPath();
    ctx.arc(VIEW_W / 2 - 60 + i * 60, 253, 22, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = '#14181f';
  ctx.font = '800 110px Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(shown > 0 ? String(shown) : 'GO!', VIEW_W / 2, 410);
  ctx.textAlign = 'left';
}

export function seedShotSmoke(cars) {
  for (const car of cars) {
    if (!car.drifting) continue;
    for (let i = 0; i < 14; i++) {
      particles.push({
        x: car.x - Math.cos(car.angle) * (10 + i * 3) + (Math.random() - 0.5) * 8,
        y: car.y - Math.sin(car.angle) * (10 + i * 3) + (Math.random() - 0.5) * 8,
        vx: 0,
        vy: 0,
        life: 0.5,
        maxLife: 0.5,
        size: 6 + i * 0.5,
        color: 'rgba(235,235,235,0.55)',
      });
    }
  }
}

function drawResults(ctx, race, input) {
  panel(ctx, 470, 130, 500, 470);
  ctx.fillStyle = '#ffcf3f';
  ctx.font = '800 40px Arial, sans-serif';
  ctx.textAlign = 'center';
  const ranked = rankedCars(race);
  const playerPlace = ranked.findIndex((c) => c.isPlayer) + 1;
  ctx.fillText(playerPlace === 1 ? 'YOU WIN!' : `FINISHED P${playerPlace}`, 720, 190);
  ctx.font = '600 19px Arial, sans-serif';
  ranked.forEach((car, i) => {
    const y = 240 + i * 42;
    ctx.fillStyle = car.color;
    ctx.fillRect(520, y - 16, 22, 14);
    ctx.fillStyle = car.isPlayer ? '#ffcf3f' : '#f4f1e8';
    ctx.textAlign = 'left';
    ctx.fillText(`${i + 1}. ${car.name}`, 558, y);
    ctx.textAlign = 'right';
    ctx.fillText(car.finished ? formatTime(car.finishTime) : 'racing…', 920, y);
    ctx.textAlign = 'left';
  });
  drawButton(ctx, BUTTONS.again, inside(BUTTONS.again, input.mouseX, input.mouseY));
  ctx.textAlign = 'left';
}

export function drawGame(ctx, race, input, muted) {
  drawSaltFlat(ctx);
  drawTrack(ctx);
  drawParticles(ctx);
  drawCars(ctx, race.cars);
  drawHud(ctx, race, input, muted);
  if (race.phase === 'menu') drawMenu(ctx, race, input);
  if (race.phase === 'countdown') drawCountdown(ctx, race);
  if (race.phase === 'finished') drawResults(ctx, race, input);
  if (race.paused && race.phase === 'racing') {
    ctx.fillStyle = '#14181f';
    ctx.font = '800 44px Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('PAUSED', VIEW_W / 2, 360);
    ctx.textAlign = 'left';
  }
}
