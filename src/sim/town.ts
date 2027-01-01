/** Cutpurse Creek as data: the lie of the land, what stands on it, and what you bump into. Units are metres; +x is east, +z is north. */
import { CLAIM, FORT, furnish, GATE, GLADES, JETTY, LAKE, LANES, LEFT, POND, RING, SHAFT, SITES } from './country';
import { ARCH, BREADTH, EAST, EAST_BUILDINGS, EAST_GLADES, EAST_LANES, EAST_LEFT, EAST_SITES, EAST_STANDS, FORK, OLD_HOUSES, furnishEast, HOLES, RAMPARTS, riverX, SLOUGH, THIEVES, TOLL, TOWERS, VALES, WALL } from './east';
import { nextRandom } from './rng';
import { type Act, clamp, smooth, wrap } from './types';

export type P = [number, number];
/** Further north than this there are only the insides of buildings, each on a square of its own. See `halls.ts`. */
export const NORTH = 900;
const ROW = 16, APART = 40, ROOMS = 1000;
/** Which building's inside a point is in, or -1 for out of doors. And the middle of each. */
export const roomAt = (x: number, z: number) => (z < NORTH ? -1 : Math.round(x / APART) + ROW * Math.round((z - ROOMS) / APART));
export const roomMid = (i: number) => ({ x: (i % ROW) * APART, z: ROOMS + Math.floor(i / ROW) * APART });
export const EDGE = 268;
/** How far outside the world a point is. Below zero is inside, so -5 is five metres from the edge. */
export const beyond = (x: number, z: number) => (z > NORTH ? -9 : x < 180 ? Math.hypot(x, z) - EDGE : Math.min(...VALES.map((v) => Math.hypot(x - v.x, z - v.z) - v.r)));
export const inside = (x: number, z: number, by = 0) => beyond(x, z) < -by;
/** Bring something that has wandered out back to the edge. */
export function fence(o: { x: number; z: number }) { if (beyond(o.x, o.z) <= 0) return; const v = VALES.reduce((a, b) => (Math.hypot(o.x - b.x, o.z - b.z) - b.r < Math.hypot(o.x - a.x, o.z - a.z) - a.r ? b : a)), d = Math.hypot(o.x - v.x, o.z - v.z); o.x = v.x + ((o.x - v.x) * v.r) / d; o.z = v.z + ((o.z - v.z) * v.r) / d; }
/** The two towns, and which one a point belongs to. */
export const TOWNS = [{ x: 0, z: 0, name: 'Cutpurse Creek' }, { x: TOLL.x, z: TOLL.z, name: TOLL.name }] as const;
export const townOf = (x: number, z: number): number => (z > NORTH ? home(x, z, townOf) : Math.hypot(x, z) < Math.hypot(x - TOLL.x, z - TOLL.z) ? 0 : 1);
/** Metres from the middle of the nearer town. The far one is smaller, but its walls make up for it. */
/** What is true of the building is true of the room behind its door. */
function home(x: number, z: number, ask: (x: number, z: number) => number): number { const b = BUILDINGS[roomAt(x, z)]; return b ? ask(b.x, b.z) : 0; }
export const outOf = (x: number, z: number): number => z > NORTH ? home(x, z, outOf) : Math.min(Math.hypot(x, z), Math.hypot(x - TOLL.x, z - TOLL.z));

export type BuildingKind = 'tavern' | 'assay' | 'reeve' | 'chapel' | 'store' | 'lodging' | 'bath' | 'cooper' | 'smithy' | 'stable' | 'cottage' | 'guild' | 'inn' | 'church' | 'gunsmith' | 'watch' | 'town' | 'farm' | 'mill';
/** `face` is the way the front door looks, in quarter turns: 0 north, 1 east, 2 south, 3 west. `w` runs along the front, `d` goes back. */
export interface Building { kind: BuildingKind; name: string; x: number; z: number; w: number; d: number; face: number }

export const BUILDINGS: Building[] = [
  // North side of the street, fronts to the south.
  { kind: 'chapel', name: 'Chapel of Saint Ore', x: -61, z: 21, w: 9, d: 15, face: 2 },
  { kind: 'reeve', name: "Reeve's house", x: -42, z: 15.5, w: 12, d: 10, face: 2 },
  { kind: 'store', name: 'Hob & Daughter, picks and pans', x: -26, z: 14.5, w: 10, d: 9, face: 2 },
  { kind: 'tavern', name: 'The Honest Scale', x: -7.5, z: 16, w: 17, d: 12, face: 2 },
  { kind: 'assay', name: 'Assay office', x: 11, z: 14, w: 9, d: 9, face: 2 },
  { kind: 'bath', name: 'Hot baths, one penny', x: 22.5, z: 14, w: 8, d: 8, face: 2 },
  { kind: 'lodging', name: 'Widow Tansy, beds', x: 43, z: 15, w: 13, d: 10, face: 2 },
  { kind: 'cooper', name: 'Cooper and coffins', x: 58, z: 14.5, w: 10, d: 9, face: 2 },
  // Behind them.
  { kind: 'cottage', name: '', x: -47, z: 37, w: 7, d: 6, face: 2 },
  { kind: 'cottage', name: '', x: -32, z: 35, w: 8, d: 6, face: 2 },
  { kind: 'cottage', name: '', x: -14, z: 39, w: 7, d: 6, face: 1 },
  { kind: 'cottage', name: '', x: 3, z: 36, w: 8, d: 6.5, face: 2 },
  { kind: 'cottage', name: '', x: 18, z: 34, w: 7, d: 6, face: 1 },
  // South side, fronts to the north, kept low so the street stays open.
  { kind: 'smithy', name: 'Smithy', x: -55, z: -15, w: 11, d: 9, face: 0 },
  { kind: 'stable', name: 'Livery', x: -37, z: -16, w: 15, d: 9, face: 0 },
  { kind: 'cottage', name: '', x: 62, z: -14, w: 8, d: 6.5, face: 0 },
  { kind: 'cottage', name: '', x: 12, z: -60, w: 8, d: 6.5, face: 0 },
  { kind: 'cottage', name: '', x: -8, z: -62, w: 7, d: 6, face: 0 },
  // Out in the country: whoever fishes Stillwater, and whoever would rather be left alone.
  { kind: 'cottage', name: '', x: -190.5, z: -19.5, w: 7, d: 6, face: 2 },
  { kind: 'cottage', name: '', x: -98.5, z: -195, w: 7, d: 6, face: 1 },
  // The far valley.
  ...EAST_BUILDINGS.map(([kind, name, x, z, w, d, face]): Building => ({ kind, name, x, z, w, d, face })),
];

export type PropKind =
  | 'lamp' | 'brazier' | 'barrel' | 'crate' | 'well' | 'gallows' | 'stocks' | 'stall' | 'cart' | 'trough' | 'hitch' | 'tent' | 'fence' | 'woodpile'
  | 'hay' | 'sluice' | 'wheel' | 'bridge' | 'mine' | 'spoil' | 'barrow' | 'bench' | 'sign' | 'grave' | 'rock' | 'stump' | 'nugget' | 'orecart' | 'washing'
  | 'ruin' | 'pillar' | 'altar' | 'menhir' | 'jetty' | 'boat' | 'stake' | 'tower' | 'chest'
  | 'cross' | 'gibbet' | 'arch' | 'stook' | 'rows' | 'scarecrow' | 'reed';
/** `turn` is in radians, with 0 facing +z like everything else. `n` picks a variation. */
export interface Prop { kind: PropKind; x: number; z: number; turn: number; n: number }

const p = (kind: PropKind, x: number, z: number, turn = 0, n = 0): Prop => ({ kind, x, z, turn, n });
const Q = Math.PI / 2;

/** The creek runs east to west across the south of town. */
export const creekZ = (x: number) => -45 + 4.5 * Math.sin(x * 0.045 + 0.6) + 2 * Math.sin(x * 0.11 + 1);
export const CREEK = 3.6;
export const WATER = -0.55;
export const BRIDGE = { x: 5.5, half: 1.7 };
export const MINE = { x: 60, z: 57 };

export const PROPS: Prop[] = [
  // The square: justice, water and trade, all in one place.
  p('gallows', -18.5, -17, 0.5), p('stocks', -10.5, -12.5, 0.15), p('well', -4.5, -19.5),
  p('stall', -21, -9.2, 0, 0), p('stall', -15.6, -9.2, 0, 1), p('stall', -4.6, -10.2, 0, 2),
  p('cart', -11.5, -21.5, 1.1), p('bench', -1.2, -14.5, -Q),
  // Street furniture.
  ...[-66, -48.5, -33, -18.5, 3.8, 17, 33.5, 50.5, 67].map((x) => p('lamp', x, 7.2)),
  ...[-46, -27, 0.4, 13, 28, 45].map((x) => p('lamp', x, -7.4, Math.PI)),
  p('hitch', -11, 6.6), p('hitch', -3, 6.6), p('hitch', 43, 6.6), p('hitch', -45.6, 8.3), p('trough', -14.6, 6.9, 0), p('trough', -30.4, -8.8, 0),
  p('barrel', 2.3, 8.7), p('barrel', 3.2, 9.2, 0, 1), p('barrel', -20, 9.3), p('crate', -20.4, 8.1, 0.3), p('crate', -31.8, 9.3, 0.1), p('barrel', -31.9, 8, 0, 1),
  p('crate', 16.2, 9, 0.2), p('barrel', 51.6, 9.4), p('barrel', 52.6, 9, 0, 1), p('barrel', 52, 8.1), p('barrel', 64, 9.6, 0, 1), p('bench', 19.6, 9.2), p('bench', 40, 9.1),
  p('woodpile', -48.6, -13, Q), p('woodpile', 27.4, 15, Q), p('woodpile', 7.6, 34, Q), p('hay', -28, -12.6), p('hay', -27.4, -14.6, 0.6), p('hay', -46.6, -18.5, 0.4),
  p('cart', 24, -10.4, -1.3), p('sign', 30.6, 8.6, 0.3), p('sign', 3.2, -30, 0.2), p('nugget', 9.2, 8.3),
  p('washing', 25.5, 26, 0.4), p('washing', -23.5, 31, 0.1),
  // Tent row, for those who came too late for a roof.
  ...([[14, -17, 0.2, 0], [20.5, -16, -0.1, 1], [35, -15.5, 0.15, 2], [41.5, -17, 0, 0], [49, -16, -0.2, 1], [17, -28, 2.9, 2], [25, -29.5, 3.2, 0], [34, -28, 3.0, 1], [43, -29, 3.3, 2], [52, -27, 2.8, 0]] as number[][]).map(([x, z, t, n]) => p('tent', x, z, t, n)),
  p('brazier', 27.5, -21.5), p('brazier', 45.5, -22), p('brazier', -20.8, -20.2), p('brazier', -55, -8.7), p('bench', 25.6, -20.3, 2.1), p('bench', 29.6, -20.6, -2.2), p('bench', 44, -20.4, 2.6),
  p('barrel', 31, -17.4), p('crate', 38.4, -20, 0.5), p('barrow', 22, -23.8, 0.8), p('barrow', 38.4, -33, 2.2), p('crate', 47.4, -30.4, 0.9),
  // Gold is washed at the creek.
  ...[16, 27, 38, 49].map((x, i) => p('sluice', x, creekZ(x) + 6.1, -Q + (i % 2 ? 0.04 : -0.05), i)),
  p('wheel', -9, creekZ(-9) + 3.9, 0), p('spoil', 21.6, -34.6, 0, 1), p('spoil', 32.6, -36.4, 0, 2), p('spoil', 44, -35.6, 0, 3), p('barrow', 33, -32.6, -0.6),
  p('bridge', BRIDGE.x, creekZ(BRIDGE.x)),
  // The mine.
  p('mine', MINE.x, MINE.z, Math.PI), p('orecart', 58.6, 48.5, 0.1), p('spoil', 69, 47, 0, 4), p('spoil', 72.5, 43.5, 0, 5), p('spoil', 49.5, 48.5, 0, 6), p('brazier', 55, 50.5), p('lamp', 64.6, 50.6, Q), p('barrow', 65, 45.6, 1.2), p('crate', 53, 47.4, 0.4), 
  // Graves by the chapel, more than there should be by now.
  ...Array.from({ length: 11 }, (_, i) => p('grave', -73 + (i % 4) * 2.3 + ((i * 7) % 3) * 0.2, 12.5 + Math.floor(i / 4) * 3.1, Math.PI + ((i * 13) % 5 - 2) * 0.06, i)),
  ...fenceRun([[-76, 9.6], [-66.8, 9.6]]), ...fenceRun([[-76, 9.6], [-76, 24]]), ...fenceRun([[-46.2, -21.8], [-46.2, -29.5], [-28.6, -29.5], [-28.6, -21.8]]),
];

function fenceRun(pts: P[]): Prop[] {
  const out: Prop[] = [];
  for (let i = 1; i < pts.length; i++) {
    const [ax, az] = pts[i - 1], [bx, bz] = pts[i], n = Math.round(Math.hypot(bx - ax, bz - az) / 2.2);
    for (let k = 0; k < n; k++) out.push(p('fence', ax + ((bx - ax) * (k + 0.5)) / n, az + ((bz - az) * (k + 0.5)) / n, Math.atan2(-(bz - az), bx - ax), k));
  }
  return out;
}

export interface Road { pts: P[]; w: number }
const STREETS: Road[] = [
  { pts: [[-100, -3], [-70, 0], [-30, 0.6], [10, -0.4], [50, 0.4], [80, 2], [102, 6]], w: 6.4 },
  { pts: [[5, 0], [4.6, -20], [5.5, -38], [5.5, -52], [3, -62], [2, -78], [6, -94]], w: 2.6 },
  { pts: [[31, 0], [32, 22], [42, 36], [55, 44], [60, 54]], w: 3 },
  { pts: [[8, -30], [24, -23], [46, -23], [58, -20]], w: 2.4 },
  { pts: [[-13, -4], [-13, -17]], w: 9 },
  { pts: [[-52, 27], [-30, 28.5], [-6, 28], [14, 27], [31, 21]], w: 1.7 },
  { pts: [[-61, 4], [-61, 12]], w: 2.2 },
  // The trail, right round the town.
  { pts: Array.from({ length: 41 }, (_, i): P => { const a = (i / 40) * Math.PI * 2, r = 101 + 5 * Math.sin(a * 3) + 3 * Math.sin(a * 5 + 1); return [Math.sin(a) * r, Math.cos(a) * r]; }), w: 2.1 },
];

/** Trodden ground: a line and how wide it is. */
export const ROADS: Road[] = [...STREETS, ...LANES, ...EAST_LANES];

function offAny(roads: Road[], x: number, z: number): number {
  let best = 1e9;
  for (const r of roads) for (let i = 1; i < r.pts.length; i++) {
    const [ax, az] = r.pts[i - 1], [bx, bz] = r.pts[i], dx = bx - ax, dz = bz - az;
    const t = clamp(((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz), 0, 1);
    best = Math.min(best, Math.hypot(x - ax - dx * t, z - az - dz * t) - r.w);
  }
  return best;
}
// Every stretch of road is listed under each square it comes near, so that nobody has to ask about all of them.
const LOT = 16, FAR = 12, lots = new Map<number, number[]>(), lot = (v: number) => Math.floor(v / LOT) + 64;
for (const r of ROADS) for (let i = 1; i < r.pts.length; i++) {
  const [ax, az] = r.pts[i - 1], [bx, bz] = r.pts[i], m = r.w + FAR;
  for (let a = lot(Math.min(ax, bx) - m); a <= lot(Math.max(ax, bx) + m); a++) for (let b = lot(Math.min(az, bz) - m); b <= lot(Math.max(az, bz) + m); b++) { const k = a * 128 + b, l = lots.get(k); if (l) l.push(ax, az, bx, bz, r.w); else lots.set(k, [ax, az, bx, bz, r.w]); }
}
/** Metres from a point to the nearest road's edge, as far as twelve. Below zero is on the road. */
export function offRoad(x: number, z: number): number {
  if (z > NORTH) return -1;
  const l = lots.get(lot(x) * 128 + lot(z)); let best = FAR; if (!l) return best;
  for (let i = 0; i < l.length; i += 5) { const ax = l[i], az = l[i + 1], dx = l[i + 2] - ax, dz = l[i + 3] - az, t = clamp(((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz), 0, 1); best = Math.min(best, Math.hypot(x - ax - dx * t, z - az - dz * t) - l[i + 4]); }
  return best;
}

const hash = (x: number, z: number) => { const s = Math.sin(x * 127.1 + z * 311.7) * 43758.5453; return s - Math.floor(s); };
export function noise(x: number, z: number): number {
  const ix = Math.floor(x), iz = Math.floor(z), fx = x - ix, fz = z - iz, u = fx * fx * (3 - 2 * fx), v = fz * fz * (3 - 2 * fz);
  return (hash(ix, iz) * (1 - u) + hash(ix + 1, iz) * u) * (1 - v) + (hash(ix, iz + 1) * (1 - u) + hash(ix + 1, iz + 1) * u) * v;
}

/** Metres from the middle of the creek, or its like for the lake, where the water's edge counts as the width of the creek. */
function tide(x: number, z: number): number {
  if (x > EAST) return river(x, z);
  const off = Math.abs(z - creekZ(x)); if (x > -150 || off > 90) return off; const d = (Math.hypot((x - LAKE.x) / LAKE.rx, (z - LAKE.z) / LAKE.rz) - 1) * 26 + (noise(x * 0.09, z * 0.09) - 0.5) * 5;
  return Math.min(off, Math.max(0, d + CREEK));
}
/** East of the pass: the far end of the creek, the river it comes from, and the pools of the slough. */
function river(x: number, z: number): number {
  const creek = Math.hypot(Math.max(0, x - FORK), z - creekZ(Math.min(x, FORK))); if (x < 268) return creek;
  let d = Math.min(creek, Math.max(0, Math.abs(x - riverX(z)) - BREADTH + CREEK)); const e = (Math.hypot((x - SLOUGH.x) / SLOUGH.rx, (z - SLOUGH.z) / SLOUGH.rz) - 1) * 32;
  if (e < 30) d = Math.min(d, Math.max(CREEK + (0.47 - noise(x * 0.12, z * 0.12)) * 18, e + CREEK)); return Math.max(0, d);
}
/** The same for any water at all. Under the width of the creek is wet. */
export function shore(x: number, z: number): number { if (z > NORTH) return 99; const d = Math.hypot(x - POND.x, z - POND.z) - POND.r; return d < 30 ? Math.min(tide(x, z), Math.max(0, d + CREEK)) : tide(x, z); }

function hills(x: number, z: number): number {
  const r = Math.hypot(x, z * 1.05), off = tide(x, z);
  let h = smooth(74, 150, Math.min(r, 122)) * 30 * (0.35 + 0.9 * noise(x * 0.022 + 9, z * 0.022 + 4));
  // Past the ring trail it opens out into long, easy slopes, until the mountains that shut the valley in.
  if (r > 122) { h += (3 + 17 * noise(x * 0.0105 + 30, z * 0.0105 + 12) + 3.5 * noise(x * 0.034 + 5, z * 0.034) - h) * smooth(122, 160, r); h += smooth(258, 326, x > 180 ? Math.min(r, ...VALES.slice(1).map((v) => EDGE + Math.hypot(x - v.x, z - v.z) - v.r)) : r) * 27 * (0.4 + 0.9 * noise(x * 0.024 + 2, z * 0.024 + 7)); }
  // The hill the gold came out of. It rises sharply behind the mouth of the mine.
  const mx = x - 66, mz = z - 80;
  h += 17 * Math.exp(-(mx * mx) / 620 - (mz * mz) / 260) * smooth(MINE.z - 2, MINE.z + 9, z);
  h += (noise(x * 0.09, z * 0.09) - 0.5) * 0.7 * smooth(40, 78, r);
  h *= smooth(6, 30, off);
  if (x > EAST) { const d = Math.hypot(x - TOLL.x, z - TOLL.z); if (d < TOLL.flat + TOLL.edge) h += (TOLL.y - h) * (1 - smooth(TOLL.flat, TOLL.flat + TOLL.edge, d)); }
  return h;
}
/** Where bandits live, off the ring trail. */
export const CAMPS = [{ name: 'Crow Hollow', x: -112, z: 44 }, { name: 'Burnt Oak', x: 110, z: 43 }, THIEVES].map((c) => ({ ...c, y: hills(c.x, c.z), flat: 9, edge: 11 }));
export const PLACES = [...SITES, ...EAST_SITES].map((s) => ({ ...s, y: hills(s.x, s.z) + s.lift }));
const LEVELS = [...CAMPS, ...PLACES], WEST = LEVELS.filter((c) => c.x < EAST + 40), FARTHER = LEVELS.filter((c) => c.x > EAST - 40);
/** Height of the ground. Flat in town, hills all round, a bed cut for the creek, and level places to camp. */
export function ground(x: number, z: number): number {
  if (z > NORTH) return 0;
  let h = hills(x, z), r2 = x * x + z * z; if (r2 > 8100) for (const c of x > EAST ? FARTHER : WEST) { const dx = x - c.x, dz = z - c.z, m = c.flat + c.edge; if (dx * dx + dz * dz < m * m) h += (c.y - h) * (1 - smooth(c.flat, m, Math.hypot(dx, dz))); }
  // A bank of earth under the fort's fence, and the hill that the old shaft goes into.
  if (r2 > 30000) {
    const fx = x - FORT.x, fz = z - FORT.z, d = Math.hypot(fx, fz); if (d < 26) h += 1.1 * Math.exp(-((d - RING) ** 2) / 5) * smooth(0.16, 0.34, Math.abs(wrap(Math.atan2(fx, fz) - GATE)));
    const sx = x - SHAFT.x, sz = z - SHAFT.z - 13; if (sz > -13 && sz < 40) h += 11 * Math.exp(-(sx * sx) / 190 - (sz * sz) / 120) * smooth(-13, -5, sz);
    if (x > 540 && z > 40) { const hx = x - (HOLES[0].x + HOLES[1].x) / 2, hz = z - HOLES[0].z - 13; if (hz > -13 && hz < 40) h += 12 * Math.exp(-(hx ** 4) / 160000 - (hz * hz) / 130) * smooth(-13, -5, hz); }
  }
  return h - 1.35 * (1 - smooth(CREEK - 1.4, CREEK + 1.6, shore(x, z)));
}
export const onBridge = (x: number, z: number) => Math.abs(x - BRIDGE.x) < BRIDGE.half && Math.abs(z - creekZ(BRIDGE.x)) < 6.6;
const onJetty = (x: number, z: number) => Math.abs(x - JETTY.x) < JETTY.half && z > JETTY.z0 && z < JETTY.z1;
const onArch = (x: number, z: number) => Math.abs(z - ARCH.z) < ARCH.half && Math.abs(x - ARCH.x) < ARCH.reach;
export const wading = (x: number, z: number) => shore(x, z) < CREEK && !onBridge(x, z) && !onJetty(x, z) && !onArch(x, z);
/** Height someone's feet are at. The bridge has a slight hump. */
export function footing(x: number, z: number): number {
  if (onArch(x, z)) { const t = (x - ARCH.x) / ARCH.reach; return Math.max(ground(x, z), 0.1 + 1.5 * (1 - t * t)); }
  if (!onBridge(x, z)) { for (const f of FLOORS) if (x > f.x0 && x < f.x1 && z > f.z0 && z < f.z1) return f.y; return ground(x, z); }
  const t = (z - creekZ(BRIDGE.x)) / 6.6;
  return Math.max(ground(x, z), 0.05 + 0.5 * (1 - t * t));
}

export type TreeKind = 'pine' | 'birch' | 'oak' | 'bush' | 'dead';
export interface Tree { kind: TreeKind; x: number; z: number; size: number; turn: number; n: number }

/** Boxes and circles that stop people. */
export interface Block { x0: number; x1: number; z0: number; z1: number; /** How high it is, if somebody could jump it. */ h?: number }
export interface Post { x: number; z: number; r: number; /** Too tall to shoot over. */ tall?: boolean; /** How high it is, if somebody could jump it. */ h?: number }

const RADIUS: Partial<Record<PropKind, number>> = {
  lamp: 0.2, brazier: 0.45, barrel: 0.45, crate: 0.55, well: 1.15, trough: 0.8, cart: 1.3, hay: 0.8, woodpile: 0.9, spoil: 1.7, barrow: 0.6, sign: 0.2, grave: 0.35, rock: 0.9, stump: 0.4, orecart: 0.9, tent: 1.5, stocks: 0.8, bench: 0.5,
  pillar: 0.55, altar: 0.95, menhir: 0.75, boat: 0.9, stake: 0.64, chest: 0.6, cross: 1.5, gibbet: 0.35, stook: 0.5, scarecrow: 0.25,
};
const SCREENS: PropKind[] = ['pillar', 'menhir', 'stake'];

/** Things low enough to jump over or on to, and how high they are. */
const LOW: Partial<Record<PropKind, number>> = { barrel: 0.95, crate: 0.9, trough: 0.7, cart: 1.22, hay: 0.9, woodpile: 1.15, spoil: 1.2, barrow: 0.8, grave: 0.9, rock: 0.85, stump: 0.5, orecart: 1.2, bench: 0.55, fence: 1, hitch: 1.1, altar: 1, boat: 0.7, chest: 0.75, cross: 0.8, stook: 1 };

export const footprint = (b: Building): Block => {
  const w = b.face % 2 ? b.d : b.w, d = b.face % 2 ? b.w : b.d;
  return { x0: b.x - w / 2, x1: b.x + w / 2, z0: b.z - d / 2, z1: b.z + d / 2 };
};
/** The way a front door looks. */
export const facing = (b: Building): P => [Math.round(Math.sin(b.face * Q)), Math.round(Math.cos(b.face * Q))];
/** Where you stand to knock. */
export const doorstep = (b: Building): P => { const [x, z] = facing(b); return [b.x + x * (b.d / 2 + 1.7), b.z + z * (b.d / 2 + 1.7)]; };

/** Raised floors you can walk on: boardwalks, the smithy and the stable. */
const FLOORS: (Block & { y: number })[] = BUILDINGS.flatMap((b) => {
  const f = footprint(b);
  if (['store', 'tavern', 'lodging', 'cooper'].includes(b.kind)) return [{ x0: f.x0, x1: f.x1, z0: f.z0 - 2.1, z1: f.z0, y: 0.24 }];
  return b.kind === 'smithy' ? [{ ...f, y: 0.18 }] : b.kind === 'stable' ? [{ ...f, y: 0.13 + (b.x > EAST ? ground(b.x, b.z) : 0) }] : [];
});
FLOORS.push({ x0: JETTY.x - JETTY.half, x1: JETTY.x + JETTY.half, z0: JETTY.z0, z1: JETTY.z1, y: JETTY.y });
/** The smithy and the stable stand open at the front. */
/** How far along the front the door is, from the middle. */
export const doorU = (b: Building, i: number) => ({ tavern: -1.6, store: 1.4, lodging: 2, cooper: -2, gunsmith: -1.6, farm: -1, town: [-1.4, 0, 1.4][i % 3] } as Partial<Record<BuildingKind, number>>)[b.kind] ?? 0;
export const isOpen = (b: Building) => b.kind === 'smithy' || b.kind === 'stable';
const walls = (b: Building): Block[] => {
  if (!isOpen(b)) return [footprint(b)];
  const { x0, x1, z0, z1 } = footprint(b), at = (ax: number, bx: number, az: number, bz: number): Block => ({ x0: ax, x1: bx, z0: az, z1: bz });
  if (b.kind === 'smithy') return [at(x0, x1, z0, z0 + 0.6), at(x0, x0 + 0.6, z0, z1 - 1), at(x1 - 0.6, x1, z0, z0 + 4.5), at(b.x - 3.8, b.x - 1.4, z0, z0 + 2.6), at(b.x + 0.7, b.x + 1.35, b.z + 0.1, b.z + 1.2), at(b.x + 2.3, b.x + 4.1, z0, z0 + 3)];
  const w = (x1 - x0 - 0.3) / 4;
  // One that opens to the south is the same thing the other way round.
  if (b.face === 2) return [at(x0, x1, z1 - 0.3, z1), at(x0, x0 + 0.3, z0, z1), at(x1 - 0.3, x1, z0, z1), ...[1, 2, 3].map((i) => at(x0 + 0.06 + w * i, x0 + 0.2 + w * i, z0 + 0.3, z1)), ...[0, 1, 3].map((i) => at(x0 + w * i, x0 + w * (i + 1), z0, z0 + 0.25))];
  return [at(x0, x1, z0, z0 + 0.3), at(x0, x0 + 0.3, z0, z1), at(x1 - 0.3, x1, z0, z1), ...[1, 2, 3].map((i) => at(x0 + 0.1 + w * i, x0 + 0.24 + w * i, z0, z1 - 0.3)), ...[0, 2, 3].map((i) => at(x0 + w * i, x0 + w * (i + 1), z1 - 0.25, z1))];
};

/** What nobody can see through. */
export const TALL: Block[] = [
  ...BUILDINGS.flatMap(walls),
  // The mine mouth: rock either side, and a dark end you cannot pass yet.
  { x0: MINE.x - 7, x1: MINE.x - 1.5, z0: MINE.z - 0.5, z1: MINE.z + 7 }, { x0: MINE.x + 1.5, x1: MINE.x + 7, z0: MINE.z - 0.5, z1: MINE.z + 7 }, { x0: MINE.x - 2, x1: MINE.x + 2, z0: MINE.z + 1.2, z1: MINE.z + 7 },
  { x0: SHAFT.x - 7, x1: SHAFT.x - 1.5, z0: SHAFT.z - 0.5, z1: SHAFT.z + 7 }, { x0: SHAFT.x + 1.5, x1: SHAFT.x + 7, z0: SHAFT.z - 0.5, z1: SHAFT.z + 7 }, { x0: SHAFT.x - 2, x1: SHAFT.x + 2, z0: SHAFT.z + 1.2, z1: SHAFT.z + 7 },
  ...HOLES.flatMap((h) => [{ x0: h.x - 7, x1: h.x - 1.5, z0: h.z - 0.5, z1: h.z + 7 }, { x0: h.x + 1.5, x1: h.x + 7, z0: h.z - 0.5, z1: h.z + 7 }, { x0: h.x - 2, x1: h.x + 2, z0: h.z + 1.2, z1: h.z + 7 }]), ...RAMPARTS,
];
export const BLOCKS: Block[] = [
  ...TALL,
  // Bridge rails.
  ...[-1, 1].map((s) => ({ x0: BRIDGE.x + s * (BRIDGE.half + 0.12) - 0.12, x1: BRIDGE.x + s * (BRIDGE.half + 0.12) + 0.12, z0: creekZ(BRIDGE.x) - 6.4, z1: creekZ(BRIDGE.x) + 6.4, h: 1.1 })),
  ...[-1, 1].map((s) => ({ x0: ARCH.x - ARCH.reach, x1: ARCH.x + ARCH.reach, z0: ARCH.z + s * (ARCH.half + 0.2) - 0.2, z1: ARCH.z + s * (ARCH.half + 0.2) + 0.2, h: 1.1 })),
  { x0: -20.6, x1: -16.4, z0: -18.8, z1: -15.2 }, // gallows
  { x0: -11.6, x1: -6.4, z0: creekZ(-9) + 2.6, z1: creekZ(-9) + 5.2 }, // water wheel
  ...PROPS.filter((q) => q.kind === 'stall').map((q) => ({ x0: q.x - 1.7, x1: q.x + 1.7, z0: q.z - 0.9, z1: q.z + 0.9, h: 1.05 })),
  ...PROPS.filter((q) => q.kind === 'sluice').map((q) => ({ x0: q.x - 0.5, x1: q.x + 0.5, z0: q.z - 3.6, z1: q.z + 3.6, h: 1 })),
];

/** Room for those who have not died yet. */
export const PLOTS: P[] = Array.from({ length: 16 }, (_, i): P => [-73 + (i % 4) * 2.3, 21.8 + Math.floor(i / 4) * 3.1]);
/** The yard of Saint Tolliver, for the other town. */
export const FAR_PLOTS: P[] = Array.from({ length: 12 }, (_, i): P => [430 + (i % 2) * 2.4, -33.4 + Math.floor(i / 2) * 2.3]);
/** Things put up after the forest had grown, so that they do not move a single tree that they do not stand on. */
const LATE: Prop[] = [p('stall', 19, -9.5, 0, 3), p('sign', CLAIM.sign[0] - 0.7, CLAIM.sign[1] + 0.6, 2.7, 2), p('spoil', CLAIM.dig[0] + 2.2, CLAIM.dig[1] + 1.6, 0, 9), p('barrow', CLAIM.dig[0] + 0.4, CLAIM.dig[1] + 2.6, 0.9), ...CAMPS.slice(0, 2).flatMap((c, k) => {
  const at = (kind: PropKind, a: number, d: number, n = 0, turn = a + Math.PI) => p(kind, c.x + Math.sin(a) * d, c.z + Math.cos(a) * d, turn, n);
  return [at('brazier', 0, 0), at('tent', 0.7 + k, 6.4, k), at('tent', 2.3 + k, 6.6, 2), at('tent', 3.8 + k, 6.2, 1), at('crate', 1.5 + k, 5.6), at('crate', 1.3 + k, 6.6, 1), at('barrel', 3.05 + k, 6.1), at('woodpile', 4.7 + k, 6.6), at('hitch', 5.5 + k, 8.4)];
})];
export const TREES: Tree[] = [], ROCKS: Prop[] = [];
{
  const s = { rng: 1849 }, r = () => nextRandom(s);
  const clear = (x: number, z: number, gap: number) =>
    offAny(STREETS, x, z) > gap && BLOCKS.every((b) => x < b.x0 - gap - 1 || x > b.x1 + gap + 1 || z < b.z0 - gap - 1 || z > b.z1 + gap + 1) && PROPS.every((q) => Math.hypot(q.x - x, q.z - z) > gap + 1.8);
  for (let tries = 0; tries < 5200 && TREES.length < 640; tries++) {
    const a = r() * Math.PI * 2, d = Math.sqrt(r()) * 165, x = Math.sin(a) * d, z = Math.cos(a) * d, roll = r(), size = 0.75 + r() * 0.6, turn = r() * 6.28, n = Math.floor(r() * 4);
    const off = Math.abs(z - creekZ(x));
    // Near town everything worth burning has been cut down, and the stumps are still there.
    const wild = smooth(56, 88, d);
    if (off < CREEK + 1.5 || !clear(x, z, 1)) continue;
    if (r() > wild) {
      if (roll < 0.3) ROCKS.push(p('stump', x, z, turn, n));
      else if (roll < 0.36 && d > 34) TREES.push({ kind: 'birch', x, z, size, turn, n });
      else if (roll < 0.5) TREES.push({ kind: 'bush', x, z, size, turn, n });
      continue;
    }
    if (TREES.some((t) => t.kind !== 'bush' && Math.hypot(t.x - x, t.z - z) < 2.6)) continue;
    const high = ground(x, z);
    if (roll < 0.07) ROCKS.push(p('rock', x, z, turn, n));
    else TREES.push({ kind: roll < 0.13 ? 'bush' : roll < 0.16 ? 'dead' : roll < (high > 7 ? 0.9 : 0.56) ? 'pine' : roll < 0.88 ? 'birch' : 'oak', x, z, size, turn, n });
  }
  // A few big ones that somebody spared.
  for (const [x, z, n] of [[-30, 25.5, 0], [35.5, 27, 1], [-68, -12, 2], [1.4, -24.6, 3], [-22, -33, 1]]) TREES.push({ kind: 'oak', x, z, size: 1.15, turn: n, n });
}

for (const list of [TREES, ROCKS] as { x: number; z: number }[][]) for (let i = list.length - 1; i >= 0; i--) { const t = list[i]; if (CAMPS.some((c) => Math.hypot(c.x - t.x, c.z - t.z) < 11.5) || PLOTS.some(([x, z]) => Math.hypot(x - t.x, z - t.z) < 2.4) || Math.hypot(t.x - 19, t.z + 9.5) < 3.4) list.splice(i, 1); }
// The country was added after all that, so the same goes for it: nothing near town has moved.
const OUT: Prop[] = [], FAR_PROPS: Prop[] = []; furnish((kind, x, z, turn = 0, n = 0) => OUT.push(p(kind, x, z, turn, n)));
const taken = (x: number, z: number, gap: number) => offRoad(x, z) < gap || shore(x, z) < CREEK + 1.5 || PLACES.some((s) => Math.hypot(s.x - x, s.z - z) < s.flat + (s.id === 'fort' ? 9 : 1)) || GLADES.some(([a, b]) => Math.hypot(a - x, b - z) < 13) || (Math.abs(x - SHAFT.x) < 9 && z > SHAFT.z - 3 && z < SHAFT.z + 9);
for (const list of [TREES, ROCKS] as { x: number; z: number }[][]) for (let i = list.length - 1; i >= 0; i--) { const t = list[i], r = Math.hypot(t.x, t.z); if (r > 112 && taken(t.x, t.z, 1)) list.splice(i, 1); }
{
  const s = { rng: 77 }, r = () => nextRandom(s), old = TREES.length, near = new Map<string, Tree[]>(), at = (x: number, z: number) => `${Math.floor(x / 6)},${Math.floor(z / 6)}`;
  const crowded = (x: number, z: number, gap: number) => { for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) for (const t of near.get(at(x + a * 6, z + b * 6)) ?? []) if (Math.hypot(t.x - x, t.z - z) < gap) return true; return false; };
  for (let i = 0; i < old; i++) { const t = TREES[i], k = at(t.x, t.z); near.set(k, [...(near.get(k) ?? []), t]); }
  for (let i = 0; i < 7600; i++) {
    const a = r() * Math.PI * 2, d = Math.sqrt(0.24 + r() * 0.76) * 306, x = Math.sin(a) * d, z = Math.cos(a) * d, roll = r(), size = 0.8 + r() * 0.65, turn = r() * 6.28, n = Math.floor(r() * 4), luck = r();
    if (d < 150 || taken(x, z, 0.8)) continue;
    // Woods with meadows between them. Pine likes it high, birch likes water.
    const wood = noise(x * 0.018 + 50, z * 0.018 + 20), high = ground(x, z), wet = shore(x, z) < 26; if (luck > smooth(0.34, 0.62, wood) * 0.75 + 0.07 + (d > EDGE ? 0.3 : 0)) continue;
    if (roll < 0.05) { ROCKS.push(p('rock', x, z, turn, n)); continue; } if (crowded(x, z, 3)) continue;
    const t: Tree = { kind: roll < 0.13 ? 'bush' : roll < 0.155 ? 'dead' : wet ? (roll < 0.8 ? 'birch' : 'oak') : roll < (high > 13 ? 0.88 : 0.55) ? 'pine' : roll < 0.8 ? 'birch' : 'oak', x, z, size, turn, n }, k = at(x, z); TREES.push(t); near.set(k, [...(near.get(k) ?? []), t]);
  }
}
{
  // The far valley was planted last of all.
  const s = { rng: 4400 }, r = () => nextRandom(s), near = new Map<string, Tree[]>(), at = (x: number, z: number) => `${Math.floor(x / 6)},${Math.floor(z / 6)}`;
  const crowded = (x: number, z: number, gap: number) => { for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) for (const t of near.get(at(x + a * 6, z + b * 6)) ?? []) if (Math.hypot(t.x - x, t.z - z) < gap) return true; return false; };
  const [V] = VALES.slice(1), kept = (x: number, z: number) => EAST_GLADES.some(([a, b]) => Math.hypot(a - x, b - z) < 13) || Math.hypot(x - THIEVES.x, z - THIEVES.z) < 11.5 || HOLES.some((h) => Math.abs(x - h.x) < 9 && z > h.z - 3 && z < h.z + 9);
  for (const list of [TREES, ROCKS] as { x: number; z: number }[][]) for (let i = list.length - 1; i >= 0; i--) if (list[i].x > EAST && kept(list[i].x, list[i].z)) list.splice(i, 1);
  for (const t of TREES) if (t.x > 200) { const k = at(t.x, t.z); near.set(k, [...(near.get(k) ?? []), t]); }
  for (let i = 0; i < 5200; i++) {
    const a = r() * Math.PI * 2, d = Math.sqrt(r()) * (V.r + 40), x = V.x + Math.sin(a) * d, z = V.z + Math.cos(a) * d, roll = r(), size = 0.8 + r() * 0.65, turn = r() * 6.28, n = Math.floor(r() * 4), luck = r(), home = Math.hypot(x - TOLL.x, z - TOLL.z);
    if (x < 262 || home < 60 || taken(x, z, 0.8) || kept(x, z)) continue;
    // Farmland near the walls, and woods further off.
    const wood = noise(x * 0.018 + 50, z * 0.018 + 20), high = ground(x, z), wet = shore(x, z) < 26, out = beyond(x, z) > 0; if (luck > (smooth(0.36, 0.64, wood) * 0.75 + 0.05) * smooth(56, 112, home) + 0.025 + (out ? 0.3 : 0)) continue;
    if (roll < 0.05) { ROCKS.push(p('rock', x, z, turn, n)); continue; } if (crowded(x, z, 3)) continue;
    const t: Tree = { kind: roll < 0.15 ? 'bush' : roll < (wet ? 0.26 : 0.17) ? 'dead' : wet ? (roll < 0.8 ? 'birch' : 'oak') : roll < (high > 13 ? 0.88 : 0.4) ? 'pine' : roll < 0.66 ? 'birch' : 'oak', x, z, size, turn, n }, k = at(x, z); TREES.push(t); near.set(k, [...(near.get(k) ?? []), t]);
  }
  furnishEast((kind, x, z, turn = 0, n = 0) => FAR_PROPS.push(p(kind, x, z, turn, n)));
}
/** Walls that still stand, or nearly. */
const ruins = OUT.filter((q) => q.kind === 'ruin').flatMap((q): (Block & { tall: boolean })[] => {
  const along = q.turn === 0, at = (a: number, b: number, h?: number) => (along ? { x0: q.x + a, x1: q.x + b, z0: q.z - 0.42, z1: q.z + 0.42, h, tall: !h } : { x0: q.x - 0.42, x1: q.x + 0.42, z0: q.z + a, z1: q.z + b, h, tall: !h });
  return q.n === 5 ? [at(-2.1, -1), at(1, 2.1)] : [at(-2.25, 2.25, q.n === 1 ? 1.05 : undefined)];
});
for (const { tall, ...b } of ruins) { if (b.h === undefined) delete b.h; BLOCKS.push(b); if (tall) TALL.push(b); }
PROPS.push(...LATE, ...OUT, ...FAR_PROPS); BLOCKS.push(...FAR_PROPS.filter((q) => q.kind === 'stall').map((q) => ({ x0: q.x - 1.7, x1: q.x + 1.7, z0: q.z - 0.9, z1: q.z + 0.9, h: 1.05 }))); BLOCKS.push({ x0: 17.3, x1: 20.7, z0: -10.4, z1: -8.6, h: 1.05 });
{ const c = CLAIM, b = { x0: c.x - c.w / 2, x1: c.x + c.w / 2, z0: c.z - c.d / 2, z1: c.z + c.d / 2 }; BLOCKS.push(b); TALL.push(b); }

export const POSTS: Post[] = [
  ...[...PROPS, ...ROCKS].filter((q) => RADIUS[q.kind]).map((q) => ({ x: q.x, z: q.z, r: RADIUS[q.kind]!, h: q.kind === 'pillar' && q.n === 1 ? 1 : q.kind === 'menhir' && q.n === 8 ? 0.95 : LOW[q.kind], ...(SCREENS.includes(q.kind) && !(q.kind === 'pillar' && q.n === 1) && !(q.kind === 'menhir' && q.n === 8) ? { tall: true } : {}) })),
  ...PROPS.filter((q) => q.kind === 'tower').flatMap((q) => [[-1.3, -1.3], [1.3, -1.3], [-1.3, 1.3], [1.3, 1.3]].map(([a, b]) => ({ x: q.x + a, z: q.z + b, r: 0.25 }))),
  ...PROPS.filter((q) => q.kind === 'fence').flatMap((q) => [-0.7, 0, 0.7].map((o) => ({ x: q.x + Math.cos(q.turn) * o, z: q.z - Math.sin(q.turn) * o, r: 0.35, h: LOW.fence }))),
  ...PROPS.filter((q) => q.kind === 'hitch' || q.kind === 'washing').flatMap((q) => [-1.4, 1.4].map((o) => ({ x: q.x + Math.cos(q.turn) * o, z: q.z - Math.sin(q.turn) * o, r: 0.15, h: LOW[q.kind] }))),
  ...TOWERS.map((t) => ({ ...t, tall: true })),
  ...TREES.filter((t) => t.kind !== 'bush').map((t) => ({ x: t.x, z: t.z, r: (t.kind === 'oak' ? 0.55 : 0.32) * t.size, tall: true })),
];

/** Somewhere to be, and what one does there. `seat` is where the body goes once it has walked up. `dry` is out of the rain. */
export interface Spot { id: string; x: number; z: number; face: number; act: Act; inside?: boolean; dry?: boolean; loose?: boolean; seat?: P }
const S = Math.PI, tents = PROPS.filter((q) => q.kind === 'tent' && Math.hypot(q.x, q.z) < 74), sluices = PROPS.filter((q) => q.kind === 'sluice');
const seat = (id: string, x: number, z: number, face: number): Spot => ({ id, x: x + Math.sin(face) * 1.05, z: z + Math.cos(face) * 1.05, face, act: 'sit', seat: [x + Math.sin(face) * 0.05, z + Math.cos(face) * 0.05] });
const way = (b: Building, i: number): Spot => { const [x, z] = facing(b), o = b.kind === 'smithy' || b.kind === 'stable' ? 1.2 : 0.75; return { id: `in${i}`, x: b.x + x * (b.d / 2 + o), z: b.z + z * (b.d / 2 + o), face: b.face * Q + S, act: 'none', inside: true, dry: true }; };
export const SPOTS: Spot[] = [
  ...BUILDINGS.slice(0, OLD_HOUSES).map(way),
  ...tents.map((t, i): Spot => ({ id: `tent${i}`, x: t.x + Math.sin(t.turn) * 2.4, z: t.z + Math.cos(t.turn) * 2.4, face: t.turn + S, act: 'none', inside: true, dry: true })),
  ...sluices.map((q, i): Spot => ({ id: `sluice${i}`, x: q.x - 1, z: q.z + 0.6, face: Q, act: 'stoop' })),
  ...sluices.map((q, i): Spot => ({ id: `shovel${i}`, x: q.x + 1.05, z: q.z + 3.2, face: -Q, act: 'swing' })),
  { id: 'mine', x: MINE.x, z: MINE.z + 0.4, face: 0, act: 'none', inside: true, dry: true },
  { id: 'spoilA', x: 66.9, z: 48.6, face: 2.3, act: 'swing' }, { id: 'spoilB', x: 51.8, z: 50.2, face: -2.4, act: 'swing' },
  { id: 'anvil', x: -54, z: -13.35, face: S, act: 'swing', dry: true }, { id: 'staves', x: 61, z: 9, face: 0, act: 'swing', dry: true },
  { id: 'stall0', x: -21, z: -10.7, face: 0, act: 'none', dry: true }, { id: 'stall1', x: -15.6, z: -10.7, face: 0, act: 'none', dry: true }, { id: 'stall2', x: -4.6, z: -11.7, face: 0, act: 'none', dry: true },
  { id: 'stall3', x: 19, z: -11, face: 0, act: 'none', dry: true },
  { id: 'shopA', x: -21, z: -7.6, face: S, act: 'talk', loose: true }, { id: 'shopB', x: -15.6, z: -7.6, face: S, act: 'talk', loose: true }, { id: 'shopC', x: -4.6, z: -8.6, face: S, act: 'talk', loose: true },
  { id: 'well', x: -4.5, z: -17.85, face: S, act: 'stoop' }, { id: 'wash0', x: -1.5, z: creekZ(-1.5) + 4, face: S, act: 'stoop' }, { id: 'wash1', x: 0.6, z: creekZ(0.6) + 4, face: S, act: 'stoop' },
  { id: 'ale0', x: -13.4, z: 9.1, face: S, act: 'drink', dry: true }, { id: 'ale1', x: -4.4, z: 9.1, face: S - 0.5, act: 'drink', dry: true }, { id: 'ale2', x: -3, z: 9, face: S + 0.6, act: 'drink', dry: true }, { id: 'ale3', x: -11.8, z: 9, face: S + 0.8, act: 'drink', dry: true },
  { id: 'porchA', x: -28.4, z: 9, face: S, act: 'none', dry: true, loose: true }, { id: 'porchB', x: 38.2, z: 9, face: S, act: 'none', dry: true, loose: true }, { id: 'porchC', x: 55.5, z: 9, face: S, act: 'none', dry: true, loose: true }, { id: 'stableDry', x: -38.9, z: -13, face: 0, act: 'none', dry: true, loose: true },
  seat('bench0', -1.2, -14.5, -Q), seat('bench1', 19.6, 9.2, S), seat('fire0', 25.6, -20.3, 2.1), seat('fire1', 29.6, -20.6, -2.2), seat('fire2', 44, -20.4, 2.6),
  { id: 'fireA', x: 27.6, z: -19.6, face: S, act: 'talk' }, { id: 'fireB', x: 46.9, z: -22.4, face: -Q, act: 'talk' }, { id: 'fireC', x: 45.6, z: -23.6, face: 0, act: 'drink' },
  { id: 'square0', x: -10.4, z: -10, face: S, act: 'talk', loose: true }, { id: 'square1', x: -13.4, z: -14.6, face: 1, act: 'talk', loose: true }, { id: 'square2', x: -7.2, z: -15.4, face: -0.6, act: 'talk', loose: true },
  { id: 'watchA', x: -39.4, z: 8.6, face: S, act: 'none' }, { id: 'watchB', x: -14.4, z: -18.6, face: -0.4, act: 'none' }, { id: 'watchC', x: 9, z: 5.6, face: S, act: 'none' }, { id: 'watchD', x: 34.6, z: 4.6, face: S, act: 'none' }, { id: 'watchE', x: -60, z: 4.6, face: Q, act: 'none' }, { id: 'watchF', x: 57, z: 45.6, face: 0, act: 'none' }, { id: 'watchG', x: 7.6, z: -33.6, face: 0, act: 'none' }, { id: 'watchH', x: 60, z: 4.2, face: S, act: 'none' },
  { id: 'graves', x: -71.6, z: 14.4, face: 0, act: 'none' }, { id: 'chapel', x: -58, z: 9.6, face: S, act: 'talk', loose: true }, { id: 'assay', x: 12.6, z: 8.4, face: 0, act: 'talk', loose: true },
  { id: 'hay', x: -28.7, z: -11, face: 2.7, act: 'stoop' }, { id: 'stalls', x: -39.6, z: -10.3, face: S, act: 'swing' }, { id: 'yard', x: -34, z: -10.2, face: S, act: 'none', loose: true }, { id: 'line', x: 24.4, z: 24.6, face: 0.4, act: 'swing' },
  seat('hermit0', -93.2, -198.6, 1), { id: 'hermit1', x: -96.7, z: -201.4, face: -Q, act: 'swing' }, { id: 'hermit2', x: -86, z: -194, face: Q, act: 'none' },
  { id: 'jetty', x: JETTY.x, z: JETTY.z0 + 1.4, face: S, act: 'stoop' }, seat('lakeseat', -206.4, -32.4, S), { id: 'lakeline', x: -198.4, z: -31.9, face: 0.3, act: 'swing' },
  // Newer places go at the end, because people remember where they are by number.
  ...BUILDINGS.slice(OLD_HOUSES).map((b, i) => way(b, i + OLD_HOUSES)), ...EAST_STANDS.map(({ sit, ...q }): Spot => (sit ? seat(q.id, q.x, q.z, q.face) : q)),
  // Where the fences wait: by the water at the old shaft, and between the two caves.
  { id: 'fence0', x: PLACES[3].x - 4.6, z: PLACES[3].z - 9.4, face: S, act: 'none' }, { id: 'fence1', x: 585.4, z: 53.4, face: S, act: 'none' },
];
const INDEX = new Map(SPOTS.map((q, i) => [q.id, i]));
export const spotOf = (id: string) => { const i = INDEX.get(id); if (i === undefined) throw new Error(`No spot called ${id}`); return i; };

/** Where the stocks hold you in each town, and which way you look out of them. */
export const STOCKS = [{ x: -10.55, z: -12.95, facing: 0.15 }, { x: 418.4, z: -2.45, facing: 0 }];
/** Loose gold, for those who look. Height is above the ground. The first `OLD_GOLD` of it is this side of the river. */
export const OLD_GOLD = 9 + LEFT.length;
export const NUGGETS: [number, number, number][] = [[9.2, 8.3, 0.76], [62.8, 48.8, 0.1], [54.4, 52.6, 0.1], [23.4, -36, 0.1], [45.9, -37.6, 0.1], [-69.55, 22.4, 0.1], ...CAMPS.slice(0, 2).map((c): [number, number, number] => [c.x + 2.6, c.z - 3.4, 0.1]), [2.2, -64.4, 0.1], ...LEFT, ...EAST_LEFT];
/** Stolen from the front of a stall. */
export const COUNTERS = PROPS.filter((q) => q.kind === 'stall').map((q) => ({ x: q.x, z: q.z + 1.35 }));
/** The one that sells arrows, in each town. And who stands behind each. */
export const FLETCHER = 3, FLETCHERS = [FLETCHER, 6];
export const BEHIND = COUNTERS.map((_, i) => spotOf(i < 4 ? `stall${i}` : `tstall${i - 4}`));
/** Names of places, for the corner of the screen. */
function farPlace(x: number, z: number): string {
  if (x > WALL.x0 && x < WALL.x1 && z > WALL.z0 && z < WALL.z1) return Math.hypot(x - 441, z - 3) < 15 ? 'Tollmere market' : Math.abs(z - 2) < 6 ? 'Bell Street' : 'Tollmere';
  if (Math.hypot(x - THIEVES.x, z - THIEVES.z) < 17) return THIEVES.name; if (onArch(x, z)) return 'Saint Tolliver\'s Bridge'; if (Math.hypot((x - SLOUGH.x) / SLOUGH.rx, (z - SLOUGH.z) / SLOUGH.rz) < 1.1) return 'Ebbing Slough';
  if (Math.abs(x - riverX(z)) < 16) return 'The Toll river'; if (Math.hypot(x - TOLL.x, z - TOLL.z) < 68) return 'Under the walls'; return x < 312 ? 'The pass' : z > 70 ? 'The barley fields' : z < -50 ? 'The low pastures' : x > 500 ? 'The far hills' : 'The toll road';
}
const CALLED: Partial<Record<BuildingKind, string>> = { cottage: 'A cottage', farm: 'A farmhouse', mill: 'Goose Mill', town: 'A house in Tollmere' };
export function placeAt(x: number, z: number): string {
  if (z > NORTH) { const b = BUILDINGS[roomAt(x, z)]; return b ? b.name || (CALLED[b.kind] ?? 'Somebody\'s house') : ''; }
  for (const s of PLACES) if (Math.hypot(x - s.x, z - s.z) < s.flat + 8 || (s.id === 'lake' && Math.hypot((x - LAKE.x) / (LAKE.rx + 8), (z - LAKE.z) / (LAKE.rz + 8)) < 1)) return s.name;
  if (Math.hypot(x - CLAIM.x, z - CLAIM.z) < 8) return 'The claim'; let best = '', near = 13; for (const b of BUILDINGS) if (b.name) { const d = Math.hypot(b.x - x, b.z - z) - b.w / 2; if (d < near - 7) { near = d + 7; best = b.name; } }
  if (best) return best; if (x > EAST) return farPlace(x, z); for (const c of CAMPS) if (Math.hypot(x - c.x, z - c.z) < 17) return c.name; if (Math.hypot(x + 12, z + 15) < 12) return 'The square'; if (Math.hypot(x - MINE.x, z - MINE.z) < 18) return 'The Saint Ore mine'; if (onBridge(x, z)) return 'Penny Bridge';
  if (x > 10 && x < 60 && z < -12 && z > -34) return 'Tent row'; if (Math.abs(z - creekZ(x)) < 9) return 'Cutpurse Creek'; const r = Math.hypot(x, z); if (r > 124) return z > 95 ? 'The north woods' : z < -110 ? 'The south woods' : x < 0 ? 'The west meadows' : 'The east hills'; return r > 74 ? 'The ring trail' : Math.abs(z) < 7 ? 'Penny Street' : 'Back of town';
}

/** Where horses are tied, noses to the rail. */
export const STANDS: { name: string; x: number; z: number; coat: number; whose: 'you' | 'reeve' | 'street' }[] = [
  { name: 'Farthing', x: -10.4, z: 4.75, coat: 0, whose: 'you' }, { name: 'Writ', x: -46.4, z: 6.45, coat: 1, whose: 'reeve' }, { name: 'Bailiff', x: -44.8, z: 6.45, coat: 2, whose: 'reeve' },
  { name: "Hamo's cob", x: -3.6, z: 4.75, coat: 3, whose: 'street' }, { name: "the widow's mare", x: 43.4, z: 4.75, coat: 4, whose: 'street' },
];

/** And in the far valley. `whose` is one of the people there, counted from the first of them all, or nobody. */
export const FAR_STANDS: { name: string; x: number; z: number; face: number; coat: number; whose: number }[] = [
  { name: 'Dumpling', x: 460, z: 3.4, face: -Q, coat: 5, whose: 48 }, { name: 'Magpie', x: 33.6, z: 2.6, face: Q, coat: 2, whose: 49 }, { name: 'Hurry', x: 463.6, z: 3.4, face: -Q, coat: 1, whose: 50 },
  { name: 'Statute', x: 407, z: -1.3, face: S, coat: 1, whose: 44 }, { name: 'the inn\'s grey', x: 467.6, z: 5.4, face: 0, coat: 4, whose: -1 },
];

/** Where new arrivals step down. */
export const START = { x: -13, z: 1.5, facing: 0.9 };
