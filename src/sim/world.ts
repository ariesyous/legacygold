/** Makes a world and moves it on, one sixtieth of a second at a time. No graphics, no clock, no chance outside `w.rng`. */
import { nextRandom, range } from './rng';
import { BLOCKS, EDGE, POSTS, START, STROLLS, wading } from './town';
import { type Body, clamp, type Folk, type InputFrame, type Sky, STEP, type Trade, type World, wrap } from './types';

export const WALK = 2.1, RUN = 4.9, RADIUS = 0.32;
/** Real seconds in a day. */
export const DAY = 480;

const FOLK: [string, Trade, number][] = [
  ['Aldous Finch', 'merchant', 0], ['Marrow Bess', 'washer', 1], ['Odo Two-Pans', 'digger', 2], ['Wat Garrow', 'digger', 3],
  ['Brother Anselm', 'monk', 4], ['Lady Isolde Crane', 'lady', 5], ['Jory Pike', 'reeve', 6], ['Hamo Thackeray', 'drover', 7],
  ['Tib Sallow', 'digger', 2], ['Reeve Corbin Stroud', 'reeve', 0], ['Greta Anvil', 'smith', 6], ['Nell Hob', 'merchant', 1], ['Pell the Younger', 'drover', 5], ['Sister Maud', 'monk', 0],
];

const body = (id: number, x: number, z: number, facing: number): Body => ({ id, x, z, px: x, pz: z, facing, pf: facing, speed: 0, gone: 0 });

export function createWorld(seed: number): World {
  const w: World = {
    seed, rng: seed | 0, tick: 0,
    sky: { hour: 16.6, rate: 24 / DAY, kind: 'clear', turn: 100, rain: 0, fog: 0, wet: 0.35 },
    players: [{ ...body(1, START.x, START.z, START.facing), name: 'You' }], folk: [],
  };
  FOLK.forEach(([name, trade, route], i) => {
    const way = STROLLS[route], stop = Math.floor(nextRandom(w) * way.length), [x, z] = way[stop];
    w.folk.push({ ...body(100 + i, x + range(w, -1, 1), z + range(w, -1, 1), range(w, -3, 3)), name, trade, route, stop: (stop + 1) % way.length, wait: range(w, 0, 3), pace: range(w, 1.15, 1.7) });
  });
  return w;
}

// Things to bump into, sorted into squares so that only near ones are checked.
const CELL = 8, near = new Map<number, { b: typeof BLOCKS; p: typeof POSTS }>(), key = (i: number, j: number) => (i + 512) * 1024 + j + 512;
function put(x0: number, x1: number, z0: number, z1: number, f: (c: { b: typeof BLOCKS; p: typeof POSTS }) => void) {
  for (let i = Math.floor((x0 - 1) / CELL); i <= Math.floor((x1 + 1) / CELL); i++) for (let j = Math.floor((z0 - 1) / CELL); j <= Math.floor((z1 + 1) / CELL); j++) {
    const k = key(i, j); if (!near.has(k)) near.set(k, { b: [], p: [] }); f(near.get(k)!);
  }
}
for (const b of BLOCKS) put(b.x0, b.x1, b.z0, b.z1, (c) => c.b.push(b));
for (const q of POSTS) put(q.x - q.r, q.x + q.r, q.z - q.r, q.z + q.r, (c) => c.p.push(q));

/** Push a circle out of whatever it has walked into. */
export function settle(o: { x: number; z: number }, r = RADIUS) {
  for (let pass = 0; pass < 2; pass++) {
    const c = near.get(key(Math.floor(o.x / CELL), Math.floor(o.z / CELL)));
    if (c) {
      for (const b of c.b) {
        const cx = clamp(o.x, b.x0, b.x1), cz = clamp(o.z, b.z0, b.z1), dx = o.x - cx, dz = o.z - cz, d = Math.hypot(dx, dz);
        if (d >= r) continue;
        if (d > 1e-6) { o.x = cx + (dx / d) * r; o.z = cz + (dz / d) * r; continue; }
        // Right inside: leave by the nearest wall.
        const out = [o.x - b.x0, b.x1 - o.x, o.z - b.z0, b.z1 - o.z], i = out.indexOf(Math.min(...out));
        if (i === 0) o.x = b.x0 - r; else if (i === 1) o.x = b.x1 + r; else if (i === 2) o.z = b.z0 - r; else o.z = b.z1 + r;
      }
      for (const q of c.p) {
        const dx = o.x - q.x, dz = o.z - q.z, d = Math.hypot(dx, dz), m = r + q.r;
        if (d < m) { const k = d > 1e-6 ? m / d : 1; o.x = d > 1e-6 ? q.x + dx * k : q.x + m; o.z = d > 1e-6 ? q.z + dz * k : q.z; }
      }
    }
    const far = Math.hypot(o.x, o.z);
    if (far > EDGE) { o.x *= EDGE / far; o.z *= EDGE / far; }
  }
}

/** Walk toward a heading at a speed, turning and gathering pace as a person would. */
function walk(b: Body, dx: number, dz: number, want: number) {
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

function stroll(w: World, f: Folk) {
  const way = STROLLS[f.route], [tx, tz] = way[f.stop];
  if (f.wait > 0) { f.wait -= STEP; walk(f, 0, 0, 0); return; }
  let dx = tx - f.x, dz = tz - f.z; const d = Math.hypot(dx, dz);
  if (d < 1.1) { f.stop = (f.stop + 1) % way.length; f.wait = nextRandom(w) < 0.45 ? range(w, 1.5, 6) : 0; return; }
  dx /= d; dz /= d;
  // Lean away from whoever is close, and to the left of them, so that two people meeting pass each other.
  for (const o of [...w.players, ...w.folk]) {
    if (o === f) continue;
    const ox = f.x - o.x, oz = f.z - o.z, e = Math.hypot(ox, oz);
    if (e < 1.5 && e > 0.01) { const k = (1.5 - e) * 1.1; dx += (ox / e) * k + (oz / e) * k * 0.7; dz += (oz / e) * k - (ox / e) * k * 0.7; }
  }
  walk(f, dx, dz, f.pace);
}

function weather(w: World) {
  const s: Sky = w.sky;
  s.hour = (s.hour + s.rate * STEP) % 24;
  if (s.turn > 0 && (s.turn -= STEP) <= 0) {
    const roll = nextRandom(w);
    s.kind = s.kind !== 'clear' ? 'clear' : roll < 0.6 ? 'rain' : 'fog';
    s.turn = range(w, 60, 130);
  }
  const ease = (v: number, to: number, secs: number) => v + clamp(to - v, -STEP / secs, STEP / secs);
  s.rain = ease(s.rain, s.kind === 'rain' ? 1 : 0, 5);
  s.fog = ease(s.fog, s.kind === 'fog' ? 1 : s.kind === 'rain' ? 0.25 : 0, 8);
  // The street soaks quickly and dries slowly. It never dries out altogether: this is a creek town.
  s.wet = s.rain > 0.3 ? ease(s.wet, 1, 14) : ease(s.wet, 0.3, 90);
}

export function step(w: World, inputs: InputFrame[]) {
  w.tick++;
  for (const b of [...w.players, ...w.folk]) { b.px = b.x; b.pz = b.z; b.pf = b.facing; }
  weather(w);
  w.players.forEach((q, i) => {
    const f = inputs[i] ?? { mx: 0, mz: 0, run: false }, l = Math.min(1, Math.hypot(f.mx, f.mz));
    walk(q, f.mx, f.mz, l * (f.run ? RUN : WALK));
  });
  for (const f of w.folk) stroll(w, f);
  // Nobody stands inside anybody else.
  const all: Body[] = [...w.players, ...w.folk];
  for (let i = 0; i < all.length; i++) for (let j = i + 1; j < all.length; j++) {
    const a = all[i], b = all[j], dx = b.x - a.x, dz = b.z - a.z, d = Math.hypot(dx, dz);
    if (d < 0.6 && d > 1e-6) { const k = (0.6 - d) / d / 2; a.x -= dx * k; a.z -= dz * k; b.x += dx * k; b.z += dz * k; }
  }
}
