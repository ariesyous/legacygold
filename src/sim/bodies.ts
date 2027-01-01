/** How bodies get about: bumping into things, walking, and what can be seen from where. */
import { FURNITURE, hallAt, inHall } from './halls';
import { beyond, BLOCKS, fence, footing, NORTH, outOf, POSTS, roomAt, TALL, wading } from './town';
import { type Body, clamp, type Person, smooth, STEP, type World, wrap } from './types';

export const RADIUS = 0.32;

// Things to bump into, sorted into squares so that only near ones are checked.
const CELL = 8, near = new Map<number, { b: typeof BLOCKS; p: typeof POSTS }>(), key = (i: number, j: number) => (i + 512) * 1024 + j + 512;
function put(x0: number, x1: number, z0: number, z1: number, f: (c: { b: typeof BLOCKS; p: typeof POSTS }) => void) {
  for (let i = Math.floor((x0 - 1) / CELL); i <= Math.floor((x1 + 1) / CELL); i++) for (let j = Math.floor((z0 - 1) / CELL); j <= Math.floor((z1 + 1) / CELL); j++) {
    const k = key(i, j); if (!near.has(k)) near.set(k, { b: [], p: [] }); f(near.get(k)!);
  }
}
for (const b of [...BLOCKS, ...FURNITURE]) put(b.x0, b.x1, b.z0, b.z1, (c) => c.b.push(b));
for (const q of POSTS) put(q.x - q.r, q.x + q.r, q.z - q.r, q.z + q.r, (c) => c.p.push(q));

/** Push a circle out of whatever it has walked into, apart from anything it is above. */
export function settle(o: { x: number; z: number; up?: number }, r = RADIUS) {
  const over = (o.up ?? 0) + 0.06;
  for (let pass = 0; pass < 2; pass++) {
    const c = near.get(key(Math.floor(o.x / CELL), Math.floor(o.z / CELL)));
    if (c) {
      for (const b of c.b) {
        if (b.h !== undefined && b.h <= over) continue;
        const cx = clamp(o.x, b.x0, b.x1), cz = clamp(o.z, b.z0, b.z1), dx = o.x - cx, dz = o.z - cz, d = Math.hypot(dx, dz);
        if (d >= r) continue;
        if (d > 1e-6) { o.x = cx + (dx / d) * r; o.z = cz + (dz / d) * r; continue; }
        // Right inside: leave by the nearest wall.
        const out = [o.x - b.x0, b.x1 - o.x, o.z - b.z0, b.z1 - o.z], i = out.indexOf(Math.min(...out));
        if (i === 0) o.x = b.x0 - r; else if (i === 1) o.x = b.x1 + r; else if (i === 2) o.z = b.z0 - r; else o.z = b.z1 + r;
      }
      for (const q of c.p) {
        if (q.h !== undefined && q.h <= over) continue;
        const dx = o.x - q.x, dz = o.z - q.z, d = Math.hypot(dx, dz), m = r + q.r;
        if (d < m) { const k = d > 1e-6 ? m / d : 1; o.x = d > 1e-6 ? q.x + dx * k : q.x + m; o.z = d > 1e-6 ? q.z + dz * k : q.z; }
      }
    }
    fence(o);
  }
}
/** The top of whatever low thing is underfoot, or 0 for the ground. */
function perch(x: number, z: number, up: number): number {
  const c = near.get(key(Math.floor(x / CELL), Math.floor(z / CELL))), over = up + 0.06; let h = 0; if (!c || up <= 0) return 0;
  for (const b of c.b) if (b.h !== undefined && b.h <= over && b.h > h && Math.hypot(x - clamp(x, b.x0, b.x1), z - clamp(z, b.z0, b.z1)) < 0.2) h = b.h;
  for (const q of c.p) if (q.h !== undefined && q.h <= over && q.h > h && Math.hypot(x - q.x, z - q.z) < q.r + 0.2) h = q.h; return h;
}
/** Rise and fall. People can land on things, and horses only on the ground. True on the step that ends a fall. */
export function fall(b: Body, onto: boolean): boolean {
  const was = footing(b.px, b.pz) - footing(b.x, b.z); if (b.up > 0 || b.vy > 0) b.up = Math.max(0, b.up + clamp(was, -0.3, 0.3) * +(b.vy !== 0));
  const rest = onto ? perch(b.x, b.z, b.up) : 0; if (b.up <= rest && b.vy <= 0) { b.up = rest; b.vy = 0; return false; }
  b.vy -= 17 * STEP; b.up += b.vy * STEP; if (b.up > rest) return false; b.up = rest; b.vy = 0; return true;
}
/** Off the ground, with nothing under them. */
export const aloft = (b: Body) => b.vy !== 0;

/** Whether a circle could stand here without touching anything. */
export function clear(x: number, z: number, r: number): boolean {
  if (beyond(x, z) > -1) return false; if (z > NORTH) { const h = hallAt({ x, z }); if (!h || !inHall(h, x, z)) return false; }
  const c = near.get(key(Math.floor(x / CELL), Math.floor(z / CELL))); if (!c) return true;
  return !c.b.some((b) => Math.hypot(x - clamp(x, b.x0, b.x1), z - clamp(z, b.z0, b.z1)) < r) && !c.p.some((q) => Math.hypot(x - q.x, z - q.z) < r + q.r);
}

/** Whether an arrow would stick in something here. `up` is its height above the ground. */
export function stops(x: number, z: number, up: number): boolean {
  const c = near.get(key(Math.floor(x / CELL), Math.floor(z / CELL))); if (!c) return false;
  return (up < 1.05 && c.b.some((b) => x > b.x0 && x < b.x1 && z > b.z0 && z < b.z1)) || c.p.some((q) => (q.tall || up < 0.8) && Math.hypot(x - q.x, z - q.z) < q.r);
}

/** Walk toward a heading at a speed, turning and gathering pace as a person would. */
export function walk(b: Body, dx: number, dz: number, want: number) {
  const l = Math.hypot(dx, dz), top = l > 0.01 ? want * (wading(b.x, b.z) ? 0.5 : 1) : 0;
  b.speed += clamp(top - b.speed, -STEP * 22, STEP * 14);
  if (l > 0.01) b.facing = wrap(b.facing + clamp(wrap(Math.atan2(dx, dz) - b.facing), -STEP * 11, STEP * 11));
  if (b.speed <= 0) return;
  const x = b.x, z = b.z;
  // While moving you go where you ask to; while stopping you coast the way you face.
  const ux = l > 0.01 ? dx / l : Math.sin(b.facing), uz = l > 0.01 ? dz / l : Math.cos(b.facing);
  b.x += ux * b.speed * STEP; b.z += uz * b.speed * STEP;
  settle(b);
  const went = Math.hypot(b.x - x, b.z - z);
  b.gone += went;
  // Leaning on a wall should not look like running.
  if (went < b.speed * STEP * 0.3) b.speed = Math.max(went / STEP, b.speed - STEP * 30);
}
/** Turn on the spot. */
export const turnTo = (b: Body, a: number, rate = 7) => { b.facing = wrap(b.facing + clamp(wrap(a - b.facing), -STEP * rate, STEP * rate)); };
export const towards = (a: { x: number; z: number }, b: { x: number; z: number }) => Math.atan2(b.x - a.x, b.z - a.z);
export const apart = (a: { x: number; z: number }, b: { x: number; z: number }) => Math.hypot(b.x - a.x, b.z - a.z);
/** Is it in front of them, within so many radians either side? */
export const ahead = (a: Body, b: { x: number; z: number }, wide: number) => Math.abs(wrap(towards(a, b) - a.facing)) < wide;

/** Nothing solid between two points. */
export function open(ax: number, az: number, bx: number, bz: number): boolean {
  if (az > NORTH || bz > NORTH) return roomAt(ax, az) === roomAt(bx, bz); // One room has nothing in it to hide behind, and two have a wall between them.
  const dx = bx - ax, dz = bz - az;
  for (const b of TALL) {
    let t0 = 0, t1 = 1;
    for (const [o, d, lo, hi] of [[ax, dx, b.x0, b.x1], [az, dz, b.z0, b.z1]]) {
      if (Math.abs(d) < 1e-9) { if (o < lo || o > hi) { t0 = 2; break; } continue; }
      const p = (lo - o) / d, q = (hi - o) / d; t0 = Math.max(t0, Math.min(p, q)); t1 = Math.min(t1, Math.max(p, q));
    }
    if (t0 < t1) return false;
  }
  return true;
}
/** An arrow would get from one to the other: no walls, no trees, and no hill in between. */
export function shot(a: { x: number; z: number }, b: { x: number; z: number }): boolean {
  if (!open(a.x, a.z, b.x, b.z)) return false; const n = Math.ceil(apart(a, b) / 0.4), ya = footing(a.x, a.z) + 1.4, yb = footing(b.x, b.z) + 1.1;
  for (let i = 1; i < n; i++) { const t = i / n, x = a.x + (b.x - a.x) * t, z = a.z + (b.z - a.z) * t, up = ya + (yb - ya) * t - footing(x, z); if (up < 0.2 || stops(x, z, up)) return false; } return true;
}
/** How dark it is, 0 to 1. */
export const dark = (hour: number) => clamp(1 - smooth(5.4, 7, hour) + smooth(17.6, 19.4, hour), 0, 1);
/** How far off somebody can be made out just now. Darkness, fog and trees all hide you. */
export function sight(w: World, at: { x: number; z: number }) {
  if (at.z > NORTH) return 30; const s = w.sky, deep = smooth(72, 92, outOf(at.x, at.z));
  return 30 * (1 - 0.5 * dark(s.hour)) * (1 - 0.55 * s.fog) * (1 - 0.25 * s.rain) * (1 - 0.45 * deep);
}
/** On the ground, for now or for good. */
export const lying = (a: Person) => a.act === 'down' || a.act === 'dead' || a.act === 'sleep';
export function sees(w: World, a: Person, b: { x: number; z: number }, wide = 1.75) {
  const d = apart(a, b); return d < sight(w, b) && !lying(a) && (d < 2.2 || ahead(a, b, wide)) && open(a.x, a.z, b.x, b.z);
}
