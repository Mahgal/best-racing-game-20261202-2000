// The Saltpan Circuit: one closed loop drawn from control points with a
// Catmull-Rom spline, sampled into points the physics and the AI share.
// The loop has a fast top straight, a tightening right-hand sweeper, a
// hairpin at the south-east, a kinked back straight and a left-hand
// chicane that punishes greedy entries.

export const TRACK_WIDTH = 88;
export const SAMPLE_COUNT = 720;

const CONTROL_POINTS = [
  [430, 148], [660, 128], [880, 150], [1015, 215], [1062, 325],
  [992, 412], [1052, 502], [982, 602], [805, 632], [645, 582],
  [522, 632], [382, 612], [302, 522], [362, 432], [252, 352],
  [242, 242], [322, 172],
];

function catmullRom(p0, p1, p2, p3, t) {
  const t2 = t * t;
  const t3 = t2 * t;
  return [
    0.5 * ((2 * p1[0]) + (-p0[0] + p2[0]) * t + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 + (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3),
    0.5 * ((2 * p1[1]) + (-p0[1] + p2[1]) * t + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3),
  ];
}

function buildSamples() {
  const points = [];
  const n = CONTROL_POINTS.length;
  const perSegment = Math.floor(SAMPLE_COUNT / n);
  for (let i = 0; i < n; i++) {
    const p0 = CONTROL_POINTS[(i - 1 + n) % n];
    const p1 = CONTROL_POINTS[i];
    const p2 = CONTROL_POINTS[(i + 1) % n];
    const p3 = CONTROL_POINTS[(i + 2) % n];
    for (let j = 0; j < perSegment; j++) {
      points.push(catmullRom(p0, p1, p2, p3, j / perSegment));
    }
  }
  const samples = points.map(([x, y], i) => {
    const prev = points[(i - 1 + points.length) % points.length];
    const next = points[(i + 1) % points.length];
    const dx = next[0] - prev[0];
    const dy = next[1] - prev[1];
    const len = Math.hypot(dx, dy) || 1;
    return { x, y, tx: dx / len, ty: dy / len, curvature: 0 };
  });
  for (let i = 0; i < samples.length; i++) {
    const a = samples[(i - 6 + samples.length) % samples.length];
    const b = samples[(i + 6) % samples.length];
    const cross = a.tx * b.ty - a.ty * b.tx;
    const dot = a.tx * b.tx + a.ty * b.ty;
    samples[i].curvature = Math.abs(Math.atan2(cross, dot));
  }
  return samples;
}

export const SAMPLES = buildSamples();
export const FINISH_INDEX = 0;

export function sampleAt(index) {
  const n = SAMPLES.length;
  return SAMPLES[((Math.round(index) % n) + n) % n];
}

export function nearestSampleIndex(x, y, hint) {
  const n = SAMPLES.length;
  let best = hint;
  let bestDist = Infinity;
  for (let k = -48; k <= 48; k++) {
    const i = ((hint + k) % n + n) % n;
    const s = SAMPLES[i];
    const d = (s.x - x) * (s.x - x) + (s.y - y) * (s.y - y);
    if (d < bestDist) {
      bestDist = d;
      best = i;
    }
  }
  return best;
}

export function distanceToCenterline(x, y, index) {
  const s = SAMPLES[index];
  return Math.hypot(s.x - x, s.y - y);
}

export function lateralOffset(x, y, index) {
  const s = SAMPLES[index];
  return (x - s.x) * -s.ty + (y - s.y) * s.tx;
}

export function maxCurvatureAhead(index, span) {
  let worst = 0;
  for (let k = 0; k < span; k += 4) {
    const c = sampleAt(index + k).curvature;
    if (c > worst) worst = c;
  }
  return worst;
}

export function gridSlot(slot) {
  const back = 26 + Math.floor(slot / 2) * 34;
  const side = slot % 2 === 0 ? -20 : 20;
  const s = sampleAt(FINISH_INDEX - back / 4);
  return {
    x: s.x + -s.ty * side - s.tx * back,
    y: s.y + s.tx * side - s.ty * back,
    angle: Math.atan2(s.ty, s.tx),
    index: ((FINISH_INDEX - Math.round(back / 4)) % SAMPLES.length + SAMPLES.length) % SAMPLES.length,
  };
}
