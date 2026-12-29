/** Cutpurse Creek as data: the lie of the land, what stands on it, and what you bump into. Units are metres; +x is east, +z is north. */
import { nextRandom } from './rng';
import { clamp, smooth } from './types';

export type P = [number, number];
export const EDGE = 138;

export type BuildingKind = 'tavern' | 'assay' | 'reeve' | 'chapel' | 'store' | 'lodging' | 'bath' | 'cooper' | 'smithy' | 'stable' | 'cottage';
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
];

export type PropKind =
  | 'lamp' | 'brazier' | 'barrel' | 'crate' | 'well' | 'gallows' | 'stocks' | 'stall' | 'cart' | 'trough' | 'hitch' | 'tent' | 'fence' | 'woodpile'
  | 'hay' | 'sluice' | 'wheel' | 'bridge' | 'mine' | 'spoil' | 'barrow' | 'bench' | 'sign' | 'grave' | 'rock' | 'stump' | 'nugget' | 'orecart' | 'washing';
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
  p('hitch', -11, 6.6), p('hitch', -3, 6.6), p('hitch', 43, 6.6), p('trough', -14.6, 6.9, 0), p('trough', -30.4, -8.8, 0),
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
  p('mine', MINE.x, MINE.z, Math.PI), p('orecart', 58.6, 48.5, 0.1), p('spoil', 69, 47, 0, 4), p('spoil', 72.5, 43.5, 0, 5), p('spoil', 49.5, 48.5, 0, 6), p('brazier', 55, 50.5), p('lamp', 64.6, 50.6, Q), p('barrow', 65, 45.6, 1.2), p('crate', 53, 47.4, 0.4), p('nugget', 62.8, 48.8, 0, 1),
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

/** Trodden ground: a line and how wide it is. */
export const ROADS: { pts: P[]; w: number }[] = [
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

/** Metres from a point to the nearest road's edge. Below zero is on the road. */
export function offRoad(x: number, z: number): number {
  let best = 1e9;
  for (const r of ROADS) for (let i = 1; i < r.pts.length; i++) {
    const [ax, az] = r.pts[i - 1], [bx, bz] = r.pts[i], dx = bx - ax, dz = bz - az;
    const t = clamp(((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz), 0, 1);
    best = Math.min(best, Math.hypot(x - ax - dx * t, z - az - dz * t) - r.w);
  }
  return best;
}

const hash = (x: number, z: number) => { const s = Math.sin(x * 127.1 + z * 311.7) * 43758.5453; return s - Math.floor(s); };
export function noise(x: number, z: number): number {
  const ix = Math.floor(x), iz = Math.floor(z), fx = x - ix, fz = z - iz, u = fx * fx * (3 - 2 * fx), v = fz * fz * (3 - 2 * fz);
  return (hash(ix, iz) * (1 - u) + hash(ix + 1, iz) * u) * (1 - v) + (hash(ix, iz + 1) * (1 - u) + hash(ix + 1, iz + 1) * u) * v;
}

/** Height of the ground. Flat in town, hills all round, and a bed cut for the creek. */
export function ground(x: number, z: number): number {
  const r = Math.hypot(x, z * 1.05), off = Math.abs(z - creekZ(x));
  let h = smooth(74, 150, r) * 30 * (0.35 + 0.9 * noise(x * 0.022 + 9, z * 0.022 + 4));
  // The hill the gold came out of. It rises sharply behind the mouth of the mine.
  const mx = x - 66, mz = z - 80;
  h += 17 * Math.exp(-(mx * mx) / 620 - (mz * mz) / 260) * smooth(MINE.z - 2, MINE.z + 9, z);
  h += (noise(x * 0.09, z * 0.09) - 0.5) * 0.7 * smooth(40, 78, r);
  h *= smooth(6, 30, off);
  return h - 1.35 * (1 - smooth(CREEK - 1.4, CREEK + 1.6, off));
}
export const onBridge = (x: number, z: number) => Math.abs(x - BRIDGE.x) < BRIDGE.half && Math.abs(z - creekZ(BRIDGE.x)) < 6.6;
export const wading = (x: number, z: number) => Math.abs(z - creekZ(x)) < CREEK && !onBridge(x, z);
/** Height someone's feet are at. The bridge has a slight hump. */
export function footing(x: number, z: number): number {
  if (!onBridge(x, z)) return ground(x, z);
  const t = (z - creekZ(BRIDGE.x)) / 6.6;
  return Math.max(ground(x, z), 0.05 + 0.5 * (1 - t * t));
}

export type TreeKind = 'pine' | 'birch' | 'oak' | 'bush' | 'dead';
export interface Tree { kind: TreeKind; x: number; z: number; size: number; turn: number; n: number }

/** Boxes and circles that stop people. */
export interface Block { x0: number; x1: number; z0: number; z1: number }
export interface Post { x: number; z: number; r: number }

const RADIUS: Partial<Record<PropKind, number>> = {
  lamp: 0.2, brazier: 0.45, barrel: 0.45, crate: 0.55, well: 1.15, trough: 0.8, cart: 1.3, hay: 0.8, woodpile: 0.9, spoil: 1.7, barrow: 0.6, sign: 0.2, grave: 0.35, rock: 0.9, stump: 0.4, orecart: 0.9, tent: 1.5, stocks: 0.8, bench: 0.5,
};

export const footprint = (b: Building): Block => {
  const w = b.face % 2 ? b.d : b.w, d = b.face % 2 ? b.w : b.d;
  return { x0: b.x - w / 2, x1: b.x + w / 2, z0: b.z - d / 2, z1: b.z + d / 2 };
};
/** The way a front door looks. */
export const facing = (b: Building): P => [Math.round(Math.sin(b.face * Q)), Math.round(Math.cos(b.face * Q))];
/** Where you stand to knock. */
export const doorstep = (b: Building): P => { const [x, z] = facing(b); return [b.x + x * (b.d / 2 + 1.7), b.z + z * (b.d / 2 + 1.7)]; };

export const BLOCKS: Block[] = [
  ...BUILDINGS.map(footprint),
  // The mine mouth: rock either side, and a dark end you cannot pass yet.
  { x0: MINE.x - 7, x1: MINE.x - 1.5, z0: MINE.z - 0.5, z1: MINE.z + 7 }, { x0: MINE.x + 1.5, x1: MINE.x + 7, z0: MINE.z - 0.5, z1: MINE.z + 7 }, { x0: MINE.x - 2, x1: MINE.x + 2, z0: MINE.z + 1.2, z1: MINE.z + 7 },
  // Bridge rails.
  ...[-1, 1].map((s) => ({ x0: BRIDGE.x + s * (BRIDGE.half + 0.12) - 0.12, x1: BRIDGE.x + s * (BRIDGE.half + 0.12) + 0.12, z0: creekZ(BRIDGE.x) - 6.4, z1: creekZ(BRIDGE.x) + 6.4 })),
  { x0: -20.6, x1: -16.4, z0: -18.8, z1: -15.2 }, // gallows
  { x0: -11.6, x1: -6.4, z0: creekZ(-9) + 2.6, z1: creekZ(-9) + 5.2 }, // water wheel
  ...PROPS.filter((q) => q.kind === 'stall').map((q) => ({ x0: q.x - 1.7, x1: q.x + 1.7, z0: q.z - 0.9, z1: q.z + 0.9 })),
  ...PROPS.filter((q) => q.kind === 'sluice').map((q) => ({ x0: q.x - 0.5, x1: q.x + 0.5, z0: q.z - 3.6, z1: q.z + 3.6 })),
];

export const TREES: Tree[] = [], ROCKS: Prop[] = [];
{
  const s = { rng: 1849 }, r = () => nextRandom(s);
  const clear = (x: number, z: number, gap: number) =>
    offRoad(x, z) > gap && BLOCKS.every((b) => x < b.x0 - gap - 1 || x > b.x1 + gap + 1 || z < b.z0 - gap - 1 || z > b.z1 + gap + 1) && PROPS.every((q) => Math.hypot(q.x - x, q.z - z) > gap + 1.8);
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

export const POSTS: Post[] = [
  ...[...PROPS, ...ROCKS].filter((q) => RADIUS[q.kind]).map((q) => ({ x: q.x, z: q.z, r: RADIUS[q.kind]! })),
  ...PROPS.filter((q) => q.kind === 'fence').flatMap((q) => [-0.7, 0, 0.7].map((o) => ({ x: q.x + Math.cos(q.turn) * o, z: q.z - Math.sin(q.turn) * o, r: 0.35 }))),
  ...PROPS.filter((q) => q.kind === 'hitch' || q.kind === 'washing').flatMap((q) => [-1.4, 1.4].map((o) => ({ x: q.x + Math.cos(q.turn) * o, z: q.z - Math.sin(q.turn) * o, r: 0.15 }))),
  ...TREES.filter((t) => t.kind !== 'bush').map((t) => ({ x: t.x, z: t.z, r: (t.kind === 'oak' ? 0.55 : 0.32) * t.size })),
];

/** Strolls for the first few townsfolk. Each is a loop of places to stop. */
export const STROLLS: P[][] = [
  [[-60, 5], [-42, 5.2], [-26, 5], [-7, 5.4], [11, 5], [26, 4.8], [26, -3], [-8, -3.4], [-40, -3]],
  [[-21, -6.6], [-15, -6.4], [-4.5, -7], [5, -12], [4.6, -24], [5, -8], [-9, -4]],
  // In and out between the tents to look at each sluice, because the boxes themselves are in the way.
  [[4.6, -28], [13, -25.2], [21, -25.6], [21, -31.4], [21, -25.6], [29.6, -25.4], [29.6, -31.4], [29.6, -25.4], [47, -25.2], [28, -25.2], [12, -25]],
  [[31, 5], [32, 20], [42, 35], [56, 43], [59, 50], [50, 42], [34, 24], [31, -2]],
  [[-13, -15], [-7, -17], [-2.6, -17.6], [1.5, -10], [-8, -6]],
  [[45, 4.5], [58, 5], [66, 2], [58, -8], [46, -10], [38, -4]],
  [[-55, -7], [-37, -7.6], [-20, -5], [-24, 4.6], [-44, 5]],
  [[5.5, -34], [5.5, -56], [2, -66], [5.5, -56]],
];
/** Where new arrivals step down. */
export const START = { x: -13, z: 1.5, facing: 0.9 };
