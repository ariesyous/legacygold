/** The valley beyond the ring trail, as data: six places to find, the water, and the tracks between them. Nothing here depends on the town. */
import type { P } from './town';
import type { PropKind } from './town';

/** Somewhere worth the ride. The ground is level for `flat` metres, and eases back to the hills over `edge`. `lift` raises it. */
export interface Site { id: string; name: string; x: number; z: number; flat: number; edge: number; lift: number; /** What the note says the first time. */ word: string }
export const SITES: Site[] = [
  { id: 'abbey', name: 'Wexcombe Abbey', x: -118, z: 188, flat: 20, edge: 16, lift: 1.5, word: 'Nobody has sung here for a hundred years' },
  { id: 'lake', name: 'Stillwater', x: -195, z: -24, flat: 10, edge: 18, lift: 0, word: 'The creek stops here for a rest' },
  { id: 'hermit', name: "Hermit's Hollow", x: -92, z: -196, flat: 10, edge: 14, lift: -1, word: 'Smoke, and somebody humming' },
  { id: 'shaft', name: 'The Drowned Shaft', x: 148, z: 168, flat: 15, edge: 14, lift: 0, word: 'They dug until the water came in' },
  { id: 'stones', name: 'The Nine Sisters', x: 122, z: -182, flat: 12, edge: 26, lift: 7, word: 'Eight stand. One got tired' },
  { id: 'fort', name: 'Wolf Crown', x: 212, z: 34, flat: 20, edge: 24, lift: 7, word: 'Somebody is keeping the fires lit' },
];
export const siteOf = (id: string) => SITES.find((s) => s.id === id)!;
/** The fort's gate looks west, down its own road. */
export const FORT = siteOf('fort'), GATE = -Math.PI / 2, RING = 17;
export const LAKE = { x: -208, z: -58, rx: 36, rz: 22 };
const S = siteOf('shaft'), A = siteOf('abbey'), H = siteOf('hermit'), N = siteOf('stones'), F = FORT;
/** Water that came up the old shaft and stayed. It lies half a metre below the ground round it. */
export const POND = { x: S.x, z: S.z + 1.5, r: 8 };
/** The dead end you can wade into. */
export const SHAFT = { x: S.x, z: S.z + 7 };
export const JETTY = { x: -203, z0: -50, z1: -35.5, half: 0.95, y: 0.12 };

/** A line through some points, with the corners taken off. */
export function bend(pts: P[], n = 5): P[] {
  const out: P[] = [pts[0]];
  for (let i = 0; i < pts.length - 1; i++) {
    const a = pts[Math.max(0, i - 1)], b = pts[i], c = pts[i + 1], d = pts[Math.min(pts.length - 1, i + 2)];
    for (let k = 1; k <= n; k++) { const t = k / n, q = (j: 0 | 1) => 0.5 * (2 * b[j] + (c[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t * t + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * t * t * t); out.push([q(0), q(1)]); }
  } return out;
}
/** Rough roads out to each place, and one long track that joins them all up. */
export const LANES: { pts: P[]; w: number }[] = [
  { pts: bend([[-48.6, 79.3], [-62, 108], [-92, 130], [-104, 152], [-116, 171], [-118, 182]]), w: 1.6 },
  { pts: bend([[-100, -3], [-113, -15], [-130, -27], [-150, -27], [-172, -19], [-190, -26], [-203, -33]]), w: 1.8 },
  { pts: bend([[-41, -87], [-52, -118], [-78, -140], [-80, -172], [-90, -188], [-92, -194]]), w: 1.2 },
  { pts: bend([[36.5, 100], [52, 128], [92, 138], [120, 150], [140, 156], [148, 158]]), w: 1.6 },
  { pts: bend([[6, -94], [16, -118], [52, -136], [84, -158], [108, -174], [122, -182]]), w: 1.4 },
  { pts: bend([[102, 6], [128, 2], [156, 14], [176, 28], [194, 34], [208, 34]]), w: 1.9 },
  { pts: bend([[-112, 168], [-60, 192], [-6, 178], [44, 198], [100, 186], [140, 160]]), w: 1 },
  { pts: bend([[150, 156], [184, 136], [192, 104], [178, 66], [170, 24]]), w: 1 },
  { pts: bend([[168, 20], [186, -20], [182, -62], [176, -108], [152, -150], [128, -176]]), w: 1 },
  { pts: bend([[116, -186], [66, -212], [10, -194], [-40, -212], [-86, -198]]), w: 1 },
  { pts: bend([[-98, -192], [-140, -172], [-162, -126], [-156, -84], [-154, -44], [-160, -24]]), w: 1 },
  { pts: bend([[-198, -22], [-214, 24], [-190, 72], [-184, 120], [-150, 162], [-124, 172]]), w: 1 },
];
/** A plot by the creek that nobody wants. The tent and the cabin stand on the same ground, so no wall ever appears while the game is running. */
export const CLAIM = { x: -42, z: -36.8, w: 4.8, d: 4, sign: [-45.4, -40.4], dig: [-38.2, -41.2], door: [-42, -39.6] } as const;
/** Clearings where deer graze. */
export const GLADES: P[] = [[-62, 158], [96, 114], [160, -92], [24, -150], [-132, -132]];
/** Which way things are, for those who can read. */
export const SIGNS: { x: number; z: number; turn: number; text: string }[] = [
  { x: -51.6, z: 82.4, turn: 0.6, text: 'Wexcombe Abbey, north. Bring your own candles' }, { x: -103.6, z: 1.8, turn: 1.4, text: 'Stillwater, west. Fish' }, { x: -44.6, z: -91.4, turn: 0.2, text: 'No road. Go away' },
  { x: 40.6, z: 102.8, turn: -0.4, text: 'Old shaft, north and east. Closed. Drowned' }, { x: 9.8, z: -96.6, turn: 2.6, text: 'The Nine Sisters, south and east' }, { x: 104.6, z: 9.6, turn: -1.4, text: 'Wolf Crown, east. Turn back' },
  { x: 125, z: 5, turn: -1.2, text: 'We did say turn back' }, { x: -172, z: -10, turn: 0.8, text: 'Hermit south, abbey north' }, { x: 144, z: 152.6, turn: 2.4, text: 'Abbey west, Wolf Crown south' },
];

type Put = (kind: PropKind, x: number, z: number, turn?: number, n?: number) => void;
/** What stands at each place. */
export function furnish(p: Put) {
  const Q = Math.PI / 2;
  for (const s of SIGNS) p('sign', s.x, s.z, s.turn, 1);
  // The abbey: a nave without a roof, its door to the south, and a yard of old graves.
  for (const [i, z] of [-9, -4.5, 0, 4.5, 9].entries()) for (const s of [-1, 1]) if (!(i === 1 && s > 0)) p('ruin', A.x + s * 6, A.z + z, Q, (i * 3 + (s > 0 ? 1 : 0)) % 5);
  p('ruin', A.x - 4, A.z + 11.6, 0, 1); p('ruin', A.x + 0.2, A.z + 11.7, 0, 5); p('ruin', A.x + 4.2, A.z + 11.6, 0, 3); p('ruin', A.x - 4.2, A.z - 11.4, 0, 2); p('ruin', A.x + 4.2, A.z - 11.4, 0, 4);
  for (const z of [-6, -1.5, 3]) for (const s of [-1, 1]) p('pillar', A.x + s * 2.9, A.z + z, 0, z === 3 && s < 0 ? 1 : z < 0 && s > 0 ? 2 : 0);
  p('altar', A.x, A.z + 8.4); for (let i = 0; i < 7; i++) p('grave', A.x + 10.5 + (i % 3) * 2.2, A.z - 5 + Math.floor(i / 3) * 3.2 + (i % 2) * 0.4, Math.PI + (i % 3 - 1) * 0.09, i + 3);
  // Stillwater: a hut, a jetty and a boat that has given up.
  p('jetty', JETTY.x, (JETTY.z0 + JETTY.z1) / 2); p('boat', -207.6, -36.6, 0.9); p('washing', -197.6, -30.6, 0.3, 1); p('barrel', -200.4, -27.4); p('crate', -199.6, -28.6, 0.4); p('bench', -206.4, -32.4, Math.PI); p('rock', LAKE.x - 20, LAKE.z - 15, 0, 0);
  // The hermit has a fire, a woodpile and strong opinions.
  p('brazier', H.x + 1, H.z - 1.2); p('woodpile', H.x - 6, H.z - 5.4, Q); p('stump', H.x + 2.8, H.z - 0.6, 0, 1); p('barrel', H.x - 2.8, H.z + 5.1, 0, 1); p('altar', H.x + 7.4, H.z + 2, 0.4, 1); p('bench', H.x - 1.2, H.z - 2.6, 1);
  // The drowned shaft.
  p('mine', SHAFT.x, SHAFT.z, Math.PI, 1); p('spoil', S.x + 10.5, S.z - 2, 0, 7); p('spoil', S.x - 10.4, S.z + 1, 0, 8); p('orecart', S.x + 8.4, S.z - 7, 0.7); p('barrow', S.x - 7.8, S.z - 8, 2.2); p('crate', S.x - 9.4, S.z - 5.4, 0.3); p('brazier', S.x - 6.6, S.z - 10.6, 0, 1);
  // The sisters.
  for (let i = 0; i < 9; i++) { const a = (i / 9) * Math.PI * 2 + 0.2; p('menhir', N.x + Math.sin(a) * 8.4, N.z + Math.cos(a) * 8.4, a, i); } p('altar', N.x, N.z, 0.3, 1);
  // Wolf Crown: a ring of sharpened logs with one way in.
  const n = 48; for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2, off = Math.abs(Math.atan2(Math.sin(a - GATE), Math.cos(a - GATE))); if (off > 0.19) p('stake', F.x + Math.sin(a) * RING, F.z + Math.cos(a) * RING, a, i); }
  p('tower', F.x - 9.6, F.z + 9.4); p('brazier', F.x, F.z); p('brazier', F.x - 15, F.z - 4.6); p('brazier', F.x - 15, F.z + 4.6);
  for (const [a, d, k] of [[0.5, 11, 0], [1.5, 11.6, 2], [2.4, 11.2, 1], [3.3, 11.4, 0]]) p('tent', F.x + Math.sin(a) * d, F.z + Math.cos(a) * d, a + Math.PI, k);
  p('chest', F.x + 7.4, F.z + 0.4, -Q); p('crate', F.x + 6.4, F.z + 3.6, 0.2); p('crate', F.x + 7.4, F.z + 4.4, 0.6); p('barrel', F.x + 6.2, F.z - 3.4); p('barrel', F.x + 7.2, F.z - 4, 0, 1); p('woodpile', F.x - 3.6, F.z - 12.6, 0.3); p('hitch', F.x - 5, F.z + 13, 0.4); p('cart', F.x - 9, F.z - 9, 0.8);
}
/** Gold that somebody left behind. Height is above the ground. */
export const LEFT: [number, number, number][] = [
  [A.x, A.z + 7.95, 1.16], [A.x - 4.9, A.z - 9.8, 0.1], [-207.2, -36.1, 0.55], [LAKE.x - 20, LAKE.z - 15, 0.9], [H.x + 7, H.z + 2, 0.72], [SHAFT.x + 0.2, SHAFT.z - 0.3, 0.9], [S.x + 9.4, S.z - 4.4, 0.1], [N.x, N.z - 0.35, 0.72], [F.x + 7.4, F.z + 0.4, 0.86], [F.x + 6.7, F.z + 0.4, 0.1],
];
