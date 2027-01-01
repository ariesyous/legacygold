/** Finding the way. Both valleys are cut into half-metre squares once, and people look for the cheapest line across them. */
import { clear, RADIUS, walk } from './bodies';
import { type Hall, hallAt } from './halls';
import { doorway } from './rooms';
import { NORTH, offRoad, ROADS, wading } from './town';
import { type Folk, STEP, type World } from './types';

/** `N` squares to a row, and `M` rows. The first valley's middle is `HALF` from the west and the south. */
const S = 0.5, N = 1840, M = 1120, HALF = M / 2, slim = new Float32Array(N * M).fill(-1), broad = new Float32Array(N * M).fill(-1);
let wide_ = false;
const cell = (v: number, most = N) => Math.min(most - 1, Math.max(0, Math.round(v / S) + HALF)), metre = (i: number) => (i - HALF) * S;
/**
 * What it costs to cross a square: the street is easiest, the creek is a last resort, and 0 means shut. Horses need more room, so they have a map of their own.
 * A square is only looked at the first time somebody asks about it, because the valley is large and most of it is never crossed.
 */
function at(c: number): number { const map = wide_ ? broad : slim; if (map[c] < 0) map[c] = price(c, wide_); return map[c]; } // Always read back, or the first answer would be a hair finer than all the rest.
function price(c: number, wide: boolean): number {
  const i = c % N, j = (c / N) | 0, x = metre(i), z = metre(j); if (i < 1 || j < 1 || i >= N - 1 || j >= M - 1) return 0;
  return clear(x, z, wide ? 0.85 : RADIUS + 0.12) && clear(x, z, RADIUS + 0.12) ? (wading(x, z) ? 6 : offRoad(x, z) < 0 ? 1 : 1.35) : 0;
}
/** The nearest open square to a point. */
function nearest(x: number, z: number): number {
  const i = cell(x), j = cell(z, M); let best = -1, far = 1e9;
  for (let r = 0; r < 7 && best < 0; r++) for (let b = -r; b <= r; b++) for (let a = -r; a <= r; a++) {
    if (Math.max(Math.abs(a), Math.abs(b)) !== r) continue; const p = i + a, q = j + b; if (p < 1 || q < 1 || p >= N - 1 || q >= M - 1 || !at(q * N + p)) continue;
    const d = Math.hypot(metre(p) - x, metre(q) - z); if (d < far) { far = d; best = q * N + p; }
  }
  return best;
}
/** The price of a straight line, or -1 if something is in the way. */
function straight(a: number, b: number): number {
  const x0 = a % N, y0 = (a / N) | 0, dx = (b % N) - x0, dy = ((b / N) | 0) - y0, l = Math.hypot(dx, dy), n = Math.max(1, Math.ceil(l * 2)); let sum = 0;
  for (let i = 0; i <= n; i++) { const c = at(Math.round(y0 + (dy * i) / n) * N + Math.round(x0 + (dx * i) / n)); if (!c) return -1; sum += c; }
  return (sum / (n + 1)) * l;
}

const g = new Float32Array(N * M), from = new Int32Array(N * M), mark = new Uint32Array(N * M), shut = new Uint32Array(N * M); let run = 0;
const heapAt: number[] = [], heapF: number[] = [];
function push(at: number, f: number) { let i = heapAt.length; heapAt.push(at); heapF.push(f); while (i > 0) { const p = (i - 1) >> 1; if (heapF[p] <= f) break; heapAt[i] = heapAt[p]; heapF[i] = heapF[p]; i = p; } heapAt[i] = at; heapF[i] = f; }
function pop() {
  const top = heapAt[0], at = heapAt.pop()!, f = heapF.pop()!, n = heapAt.length; if (!n) return top; let i = 0;
  for (;;) { let c = i * 2 + 1; if (c >= n) break; if (c + 1 < n && heapF[c + 1] < heapF[c]) c++; if (heapF[c] >= f) break; heapAt[i] = heapAt[c]; heapF[i] = heapF[c]; i = c; }
  heapAt[i] = at; heapF[i] = f; return top;
}
const STEPS: [number, number][] = [[1, 1], [-1, 1], [N, 1], [-N, 1], [N + 1, Math.SQRT2], [N - 1, Math.SQRT2], [-N + 1, Math.SQRT2], [-N - 1, Math.SQRT2]];

/** The turns to take from one place to another, ending exactly where you asked if that is somewhere you can stand. Null if there is no way. */
export function route(x: number, z: number, tx: number, tz: number, wide = false): [number, number][] | null {
  if (z > NORTH) { const h = hallAt({ x, z }); return h && h === hallAt({ x: tx, z: tz }) ? chamber(h, x, z, tx, tz) : null; }
  if (Math.hypot(tx - x, tz - z) > FAR) { const r = journey(x, z, tx, tz, wide); if (r) return r; }
  return across(x, z, tx, tz, wide);
}
function across(x: number, z: number, tx: number, tz: number, wide: boolean): [number, number][] | null {
  wide_ = wide;
  const a = nearest(x, z), b = nearest(tx, tz); if (a < 0 || b < 0) return null;
  const end: [number, number] = clear(tx, tz, wide ? 0.85 : RADIUS) ? [tx, tz] : [metre(b % N), metre((b / N) | 0)];
  if (a === b) return [end];
  const bx = b % N, by = (b / N) | 0, guess = (c: number) => { const dx = Math.abs((c % N) - bx), dy = Math.abs(((c / N) | 0) - by); return (Math.max(dx, dy) + 0.4142 * Math.min(dx, dy)) * 1.12; };
  run++; heapAt.length = heapF.length = 0; g[a] = 0; mark[a] = run; from[a] = -1; push(a, guess(a));
  let found = false;
  while (heapAt.length) {
    const c = pop(); if (c === b) { found = true; break; } if (shut[c] === run) continue; shut[c] = run;
    for (let k = 0; k < 8; k++) {
      const [d, l] = STEPS[k], n = c + d, q = at(n); if (!q || shut[n] === run) continue;
      if (k > 3) { const side = d > 0 ? (d === N + 1 ? 1 : -1) : d === -N + 1 ? 1 : -1; if (!at(c + side) || !at(c + (d > 0 ? N : -N))) continue; }
      const v = g[c] + l * (q + at(c)) * 0.5; if (mark[n] === run && v >= g[n]) continue;
      g[n] = v; mark[n] = run; from[n] = c; push(n, v + guess(n));
    }
  }
  if (!found) return null;
  const line: number[] = []; for (let c = b; c >= 0; c = from[c]) line.push(c); line.reverse();
  // Pull the string tight, but not where that would cost more than following the road.
  const out: [number, number][] = []; let i = 0;
  while (i < line.length - 1) {
    let j = i + 1; for (let hop = Math.min(line.length - 1, i + 90); hop > j; hop -= hop - i > 24 ? 6 : 1) { const s = straight(line[i], line[hop]); if (s >= 0 && s <= (g[line[hop]] - g[line[i]]) * 1.03 + 0.2) { j = hop; break; } }
    i = j; out.push([metre(line[i] % N), metre((line[i] / N) | 0)]);
  }
  out[out.length - 1] = end; return out;
}

// ---- Long journeys go by road, so that no search ever has to cross the world. Every road is a string of knots, tied to its neighbours wherever two come close.
const FAR = 230, KNOT = 5, knots: { x: number; z: number; to: number[] }[] = [];
for (const r of ROADS) {
  let last = -1; const tie = (a: number, b: number) => { knots[a].to.push(b); knots[b].to.push(a); };
  for (let i = 1; i < r.pts.length; i++) {
    const [ax, az] = r.pts[i - 1], [bx, bz] = r.pts[i], n = Math.max(1, Math.ceil(Math.hypot(bx - ax, bz - az) / KNOT));
    for (let k = i === 1 ? 0 : 1; k <= n; k++) { const x = ax + ((bx - ax) * k) / n, z = az + ((bz - az) * k) / n, me = knots.push({ x, z, to: [] }) - 1; for (let o = 0; o < me - 1; o++) if (o !== last && Math.hypot(knots[o].x - x, knots[o].z - z) < KNOT + 1) tie(o, me); if (last >= 0) tie(last, me); last = me; }
  }
}
const nearKnot = (x: number, z: number) => { let best = 0, far = 1e9; knots.forEach((k, i) => { const d = Math.hypot(k.x - x, k.z - z); if (d < far) { far = d; best = i; } }); return best; };
function journey(x: number, z: number, tx: number, tz: number, wide: boolean): [number, number][] | null {
  const a = nearKnot(x, z), b = nearKnot(tx, tz), cost = new Map<number, number>([[a, 0]]), back = new Map<number, number>(), done = new Set<number>(); heapAt.length = heapF.length = 0; push(a, 0);
  while (heapAt.length) { const c = pop(); if (c === b) break; if (done.has(c)) continue; done.add(c); for (const o of knots[c].to) { const v = cost.get(c)! + Math.hypot(knots[o].x - knots[c].x, knots[o].z - knots[c].z) * (wading(knots[o].x, knots[o].z) ? 2.5 : 1); if (v < (cost.get(o) ?? 1e9)) { cost.set(o, v); back.set(o, c); push(o, v); } } }
  if (a !== b && !back.has(b)) return null; const line: number[] = [b]; while (line[0] !== a) line.unshift(back.get(line[0])!);
  // Between knots the way is worked out as usual, in short pieces, because there may be a well or a market cross in the road.
  const out: [number, number][] = [], leg = (fx: number, fz: number, gx: number, gz: number) => { const r = across(fx, fz, gx, gz, wide); if (!r) return false; out.push(...r); return true; }; let px = x, pz = z;
  for (let i = 0; i < line.length; i++) if (i % 6 === 0 || i === line.length - 1) { const k = knots[line[i]]; if (plain(px, pz, k.x, k.z, wide)) out.push([k.x, k.z]); else if (!leg(px, pz, k.x, k.z)) continue; [px, pz] = out[out.length - 1]; }
  return leg(px, pz, tx, tz) ? out : null;
}

/** Across a room, round the furniture. Rooms are small, so this looks at all of it. */
function chamber(h: Hall, x: number, z: number, tx: number, tz: number): [number, number][] | null {
  const s = 0.25, n = Math.ceil((h.x1 - h.x0) / s) + 1, m = Math.ceil((h.z1 - h.z0) / s) + 1, px = (c: number) => h.x0 + (c % n) * s, pz = (c: number) => h.z0 + ((c / n) | 0) * s, ok = new Int8Array(n * m).fill(-1), fits = (c: number) => { if (ok[c] < 0) ok[c] = +clear(px(c), pz(c), RADIUS + 0.03); return ok[c] > 0; };
  const close = (ax: number, az: number) => { let best = -1, far = 1e9; for (let c = 0; c < n * m; c++) { const d = Math.hypot(px(c) - ax, pz(c) - az); if (d < far && d < 2.2 && fits(c)) { far = d; best = c; } } return best; };
  const a = close(x, z), b = close(tx, tz); if (a < 0 || b < 0) return null; const back = new Int32Array(n * m).fill(-2), line = [b]; back[b] = -1;
  // From the far end, so that the way comes out in the right order.
  for (let i = 0; i < line.length && back[a] === -2; i++) { const c = line[i], u = c % n; for (const [d, e] of [[1, 1], [-1, -1], [n, 0], [-n, 0]]) { const q = c + d; if (u + e < 0 || u + e >= n || q < 0 || q >= n * m || back[q] !== -2 || !fits(q)) continue; back[q] = c; line.push(q); } }
  if (back[a] === -2) return null; const all: [number, number][] = []; for (let c = a; c >= 0; c = back[c]) all.push([px(c), pz(c)]); if (clear(tx, tz, RADIUS - 0.02)) all[all.length - 1] = [tx, tz];
  const out: [number, number][] = []; let at: [number, number] = [x, z]; for (let i = 0; i < all.length; ) { let j = all.length - 1; while (j > i && !reach(at, all[j])) j--; out.push((at = all[j])); i = j + 1; } return out;
}
const reach = (a: [number, number], b: [number, number]) => { const k = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 0.12); for (let i = 1; i < k; i++) if (!clear(a[0] + ((b[0] - a[0]) * i) / k, a[1] + ((b[1] - a[1]) * i) / k, RADIUS - 0.01)) return false; return true; };

/** Whether you could walk there in a straight line without wading. */
export function plain(x: number, z: number, tx: number, tz: number, wide = false): boolean {
  if (z > NORTH) return reach([x, z], [tx, tz]); wide_ = wide;
  const a = cell(z, M) * N + cell(x), b = cell(tz, M) * N + cell(tx); if (!at(a) || !at(b)) return false;
  const l = Math.hypot(tx - x, tz - z), s = straight(a, b); return s >= 0 && s < l * 2.6 + 2;
}
// Looking for a way is the dear part, so only a couple of people may do it in any one step. The rest wait their turn.
let left = 0;
export const fresh = () => { left = 2; };
export function seek(x: number, z: number, tx: number, tz: number, wide = false): [number, number][] | null { if (left <= 0) return null; left--; return route(x, z, tx, tz, wide) ?? [[tx, tz]]; }

/** Move somebody toward a place, round whatever is in the way. True once they are within `tol` of it. */
export function go(w: World, f: Folk, tx: number, tz: number, pace: number, tol = 0.35, slack = 1.5): boolean {
  if (Math.hypot(tx - f.x, tz - f.z) < tol) { walk(f, 0, 0, 0); f.stuck = 0; return true; }
  if ((f.z > NORTH || tz > NORTH) && doorway(w, f, tx, tz, pace)) return false;
  const end = f.way[f.way.length - 1];
  if (!end || Math.hypot(end[0] - tx, end[1] - tz) > slack) {
    if (plain(f.x, f.z, tx, tz)) f.way = [[tx, tz]];
    else { const r = seek(f.x, f.z, tx, tz); if (r) f.way = r; else if (!end) { walk(f, 0, 0, 0); return false; } }
  }
  while (f.way.length > 1 && Math.hypot(f.way[0][0] - f.x, f.way[0][1] - f.z) < 0.55) f.way.shift();
  const [gx, gz] = f.way[0]; let dx = gx - f.x, dz = gz - f.z; const d = Math.hypot(dx, dz) || 1; dx /= d; dz /= d;
  if (f.way.length === 1 && d < 0.12) { walk(f, 0, 0, 0); return Math.hypot(tx - f.x, tz - f.z) < Math.max(tol, 1); }
  if (Math.hypot(f.x - f.sx, f.z - f.sz) > 0.7) { f.sx = f.x; f.sz = f.z; f.stuck = 0; }
  else { const was = f.stuck; f.stuck += STEP; if (was < 2.2 && f.stuck >= 2.2) f.way = []; if (f.stuck > 12) { f.x = gx; f.z = gz; f.stuck = 0; return false; } if (!f.way.length) return false; }
  // Lean away from whoever is close, and to the left of them, so that two people meeting pass each other.
  if (f.stuck < 5) {
    const lean = (ox: number, oz: number, r: number, k0: number) => { if (Math.abs(ox - f.x) > r) return; const x = f.x - ox, z = f.z - oz, e = Math.hypot(x, z); if (e < r && e > 0.01 && (x * dx + z * dz < 0 || e < 0.8)) { const k = (r - e) * k0; dx += ((x + z * 0.7) / e) * k; dz += ((z - x * 0.7) / e) * k; } };
    for (const o of w.players) lean(o.x, o.z, 1.5, 1.1);
    for (const l of [w.folk, w.bandits, w.law]) for (const o of l) if (o !== f && !o.inside && !o.horse && !o.dead) lean(o.x, o.z, 1.5, 1.1);
    for (const h of w.horses) if (h.id !== f.horse) lean(h.x, h.z, 2.2, 1);
  }
  walk(f, dx, dz, pace); return false;
}
