/** The far valley, as data: Tollmere behind its walls, the river, the farms, and the roads that join it to the first one. Added after everything else, so nothing older has moved. */
import { bend, type Site } from './country';
import type { BuildingKind, P, PropKind } from './town';
import type { Act } from './types';

const Q = Math.PI / 2;
/** The circles the world is made of: the first valley, the second, and the pass between them. */
export const VALES = [{ x: 0, z: 0, r: 268 }, { x: 440, z: 10, r: 190 }, { x: 265, z: 95, r: 75 }] as const;
/** East of here, the land is this file's business. */
export const EAST = 230;
export const TOLL = { id: 'toll', name: 'Tollmere', x: 440, z: 4, flat: 62, edge: 46, y: 1.6, word: 'Walls, bells, and somebody counting' };

/** The river comes down from the north and leaves by the south. `BREADTH` is half of it. */
export const riverX = (z: number) => 322 + 9 * Math.sin(z * 0.021 + 0.4) + 3 * Math.sin(z * 0.06);
export const BREADTH = 9;
/** Where the creek leaves the river, on its way to be panned. */
export const FORK = 312;
export const SLOUGH = { x: 350, z: -106, rx: 40, rz: 30 };
/** The stone bridge. It runs along x. */
export const ARCH = { x: riverX(70), z: 70, half: 2.3, reach: 14 };

export const EAST_SITES: Site[] = [
  { id: 'gibbet', name: 'Gibbet Cross', x: 366, z: 8, flat: 8, edge: 12, lift: 0, word: 'He was asked to pay the toll as well' },
  { id: 'mill', name: 'Goose Mill', x: 446, z: 122, flat: 14, edge: 24, lift: 3, word: 'It has been turning since before the war' },
  { id: 'honeycott', name: 'Honeycott Farm', x: 522, z: 88, flat: 22, edge: 18, lift: 0, word: 'Barley, geese, and one bad dog, retired' },
  { id: 'sorrel', name: 'Sorrel Farm', x: 440, z: -108, flat: 20, edge: 24, lift: -7, word: 'Cabbages as far as anybody cares to look' },
  { id: 'slough', name: 'Ebbing Slough', x: 392, z: -96, flat: 7, edge: 24, lift: 1.4, word: 'It takes boots first' },
  { id: 'holes', name: 'The Whistling Holes', x: 590, z: 48, flat: 14, edge: 12, lift: 0, word: 'Brandy, by the smell. A great deal of it' },
];
const site = (id: string) => EAST_SITES.find((s) => s.id === id)!;
const G = site('gibbet'), M = site('mill'), H = site('honeycott'), R = site('sorrel'), B = site('slough'), C = site('holes');
/** Two ways into the same hill. Both of them stop. */
export const HOLES: readonly { x: number; z: number }[] = [{ x: 581, z: 58 }, { x: 598, z: 58 }];
export const THIEVES = { name: 'Magpie Wood', x: 548, z: -92 };

export const EAST_LANES: { pts: P[]; w: number }[] = [
  // The long way round, dry shod.
  { pts: bend([[189, 114], [222, 118], [258, 106], [286, 84], [302, 72], [ARCH.x - 14, 70]]), w: 2.1 },
  { pts: [[ARCH.x - 14, 70], [ARCH.x + 14, 70]], w: 2 },
  { pts: bend([[ARCH.x + 14, 70], [352, 64], [364, 48], [367, 28], [366, 8]]), w: 2.1 },
  // The short way, past the fort and through the ford.
  { pts: bend([[170, 23], [184, 4], [212, -9], [244, -6], [276, 4], [304, 8], [346, 9], [366, 8]]), w: 1.8 },
  { pts: [[366, 8], [380, 4], [398, 2]], w: 2.6 },
  // Bell Street, gate to gate, and the market in the middle.
  { pts: [[398, 2], [482, 2]], w: 3.4 }, { pts: [[434, 3], [449, 3]], w: 11 }, { pts: [[440, 2], [440, -17]], w: 2 }, { pts: [[416, 4], [416, 25.5], [431, 26.5], [431, 32.6], [451, 32.6], [452, 27], [464, 26.5], [477, 24], [477.6, 4]], w: 1.4 }, { pts: [[415.5, 0], [415.5, -19], [432, -19.5]], w: 1.4 }, { pts: [[449, -19.5], [465.5, -20], [465.5, 0]], w: 1.4 },
  // Out of the east gate and round.
  { pts: bend([[482, 2], [500, 6], [514, 24], [518, 48], [520, 66], [521, 78]]), w: 1.8 },
  { pts: bend([[519, 62], [506, 66], [496, 80], [488, 100], [470, 112], [448, 108], [414, 100], [384, 82], [354, 62]]), w: 1.4 },
  { pts: bend([[500, 6], [532, 12], [560, 24], [580, 38], [589, 46]]), w: 1.3 },
  { pts: bend([[500, 6], [518, -20], [530, -56], [542, -80], [547, -88]]), w: 1.1 },
  { pts: bend([[530, -56], [506, -84], [476, -98], [450, -98], [420, -92], [398, -92]]), w: 1.5 },
  { pts: bend([[394, -92], [386, -66], [374, -34], [367, -8], [366, 8]]), w: 1.4 },
];
/** Up in the hills behind both farms, and by the pass. */
export const EAST_GLADES: P[] = [[262, 128], [576, -24], [474, 158], [490, -142]];

/** The wall, as boxes with a gate at either end of the street. */
export const WALL = { x0: 398, x1: 482, z0: -36, z1: 44, thick: 1.3, gate: 2, gap: 3.6, high: 4.4 };
export const RAMPARTS: { x0: number; x1: number; z0: number; z1: number }[] = (() => {
  const { x0, x1, z0, z1, thick: t, gate: g, gap } = WALL;
  return [...[x0 - t, x1].flatMap((x) => [{ x0: x, x1: x + t, z0: z0 - t, z1: g - gap }, { x0: x, x1: x + t, z0: g + gap, z1: z1 + t }]), { x0, x1, z0: z0 - t, z1: z0 }, { x0, x1, z0: z1, z1: z1 + t }];
})();
/** Round towers at the corners and square ones either side of the gates. */
export const TOWERS: { x: number; z: number; r: number }[] = [[WALL.x0 - 0.6, WALL.z0 - 0.6], [WALL.x1 + 0.6, WALL.z0 - 0.6], [WALL.x0 - 0.6, WALL.z1 + 0.6], [WALL.x1 + 0.6, WALL.z1 + 0.6]].map(([x, z]) => ({ x, z, r: 2.2 }));

type House = [BuildingKind, string, number, number, number, number, number];
/** Kind, name, x, z, width along the front, depth, and the way the door looks. */
export const EAST_BUILDINGS: House[] = [
  ['guild', 'The Guildhall', 441, 25, 16, 11, 2], ['inn', 'The Weary Goose', 466.5, 14, 13, 10, 2], ['church', 'Saint Tolliver', 440, -27, 9, 15, 0], ['gunsmith', 'Fenn, locks and barrels', 407.5, 12.5, 10, 9, 2], ['watch', 'The watch house', 407, -8.5, 10, 8, 0],
  ['town', '', 424, 13.5, 9, 8, 2], ['town', 'Crumb & Son, bread', 424, -9, 9, 8, 0], ['town', 'Doctor Lisle, teeth', 457.5, -9.5, 8.5, 8, 0], ['town', '', 473, -9, 9, 8, 0],
  ['town', '', 408, 33, 9, 7.5, 2], ['town', '', 423, 34, 9, 7.5, 2], ['town', '', 459, 35, 9, 7.5, 2], ['town', '', 473, 34.5, 9, 7.5, 2],
  ['town', '', 407, -27.5, 9, 7.5, 0], ['town', '', 423, -28, 9, 7.5, 0], ['town', '', 457, -28.5, 9, 7.5, 0], ['town', '', 473, -27.5, 9, 7.5, 0],
  ['mill', '', M.x + 2, M.z + 3, 6, 6, 2], ['farm', '', H.x + 8, H.z + 9, 10, 7, 2], ['stable', '', H.x - 8, H.z + 10, 13, 8, 2], ['farm', '', R.x - 9, R.z - 8, 10, 7, 0], ['stable', '', R.x + 8, R.z - 9, 13, 8, 0],
];
/** The first of them, counting everything built before. */
export const OLD_HOUSES = 20;

type Put = (kind: PropKind, x: number, z: number, turn?: number, n?: number) => void;
export const EAST_SIGNS: { x: number; z: number; turn: number; text: string }[] = [
  { x: 184.6, z: 116.6, turn: -1.3, text: 'Tollmere, east, by the bridge. Dry feet' }, { x: 176, z: 17.6, turn: -1.6, text: 'Tollmere, east, by the ford. Quicker, if you live' },
  { x: 361.4, z: 13.6, turn: 2.2, text: 'North road and bridge. West to the ford. East to Tollmere' }, { x: 394, z: 7.6, turn: 1.5, text: 'Tollmere. All goods to be declared' }, { x: 488.6, z: 7.4, turn: -1.4, text: 'Honeycott north, Sorrel south, nothing at all east' }, { x: 390, z: -88, turn: 0.6, text: 'No footing beyond this post' },
];
export function furnishEast(p: Put) {
  for (const s of EAST_SIGNS) p('sign', s.x, s.z, s.turn, 1);
  // The market.
  p('cross', 441.5, 8); p('stall', 430.5, -8.6, 0, 4); p('stall', 435.4, -8.6, 0, 5); p('stall', 447.6, -8.6, 0, 6); p('well', 452.6, 11.2); p('bench', 432.4, 15.4, Math.PI); p('bench', 448.6, 15.6, Math.PI); p('stocks', 418.4, -2.6, 0); p('cart', 428.6, 13.8, 1.3); p('trough', 459.6, 7); p('hitch', 467, 7); p('hitch', 407, -2.9);
  for (const x of [404, 420, 429.5, 452.5, 464, 473]) p('lamp', x, 6.9); for (const x of [402.6, 414, 428, 454, 462, 478]) p('lamp', x, -3.2, Math.PI);
  p('barrel', 474, 8); p('barrel', 474.8, 8.6, 0, 1); p('barrel', 459.4, 9.6, 0, 1); p('crate', 401.4, 9.4, 0.2); p('crate', 413.4, 7.4, 0.5); p('barrel', 418.4, 8.6); p('crate', 428.2, -5.6, 0.3); p('crate', 452.4, -6.4, 0.8); p('barrel', 452.2, -7.6); p('woodpile', 415, 32, Q); p('woodpile', 465.8, 35, Q); p('washing', 414.8, -26, Q); p('washing', 466, -29.4, Q); p('hay', 480.6, 12.4); p('hay', 480.4, 14.6, 0.5); p('brazier', 401.2, -2.2, 0, 1); p('brazier', 480.6, 7, 0, 1);
  for (let i = 0; i < 9; i++) p('grave', 446.8 + (i % 3) * 1.9 + (i % 2) * 0.3, -33.4 + Math.floor(i / 3) * 2.9, (i % 3 - 1) * 0.08, i + 1);
  // The crossroads, and somebody who used to use it.
  p('gibbet', G.x + 4.6, G.z + 4.4, 0.5); p('gibbet', G.x - 5, G.z - 4.8, -2.2, 1); p('rock', G.x + 5, G.z - 4.6, 1, 2); p('stump', G.x - 4.2, G.z + 9, 0, 1);
  p('arch', ARCH.x, ARCH.z);
  // The mill.
  p('cart', M.x - 6, M.z - 2, 0.7); p('crate', M.x - 2.6, M.z + 1, 0.2); p('crate', M.x - 2.8, M.z + 2.4, 0.7); p('barrel', M.x + 6.6, M.z + 1); p('stook', M.x + 8, M.z - 4); p('stook', M.x + 9.6, M.z - 2.6, 0, 1); p('bench', M.x + 5.4, M.z - 1.2, Math.PI);
  // Two farms: one grows barley, and one grows cabbages.
  for (let i = 0; i < 5; i++) for (let j = 0; j < 3; j++) p('stook', H.x + 5 + i * 3.1 + (j % 2), H.z - 15 + j * 4, 0, i + j);
  for (const [x, z] of [[-14, -14], [-7, -14], [-14, -8], [-7, -8]]) p('rows', H.x + x, H.z + z, 0, 1);
  p('cart', H.x + 0.4, H.z + 13, 0.4); p('hay', H.x - 15.6, H.z + 5, 0.4); p('hay', H.x - 1.6, H.z + 5.6, 0.9); p('well', H.x + 1.4, H.z + 3); p('trough', H.x - 8, H.z + 2.8); p('barrel', H.x + 14, H.z + 4.6); p('washing', H.x + 16.4, H.z + 11, Q);
  for (let i = 0; i < 4; i++) for (const j of [0, 1]) p('rows', R.x - 12 + i * 7, R.z + 7 + j * 6, 0, 0);
  p('hay', R.x + 16.2, R.z - 4, 0.2); p('well', R.x - 0.6, R.z - 5); p('trough', R.x + 9, R.z - 2.2); p('woodpile', R.x - 16, R.z - 9, Q); p('barrow', R.x - 2.6, R.z + 2.6, 0.9); p('scarecrow', R.x - 8.6, R.z + 10, 0.4); p('scarecrow', H.x - 10.5, H.z - 11, -0.5, 1);
  // The slough. Reeds stand where the water is shallow.
  p('boat', B.x - 4.4, B.z + 3.4, 2.2); p('altar', B.x + 4, B.z - 3.4, 0.3, 1); p('barrel', B.x + 1.2, B.z - 5); p('crate', B.x + 2.6, B.z - 5.4, 0.7);
  for (let i = 0; i < 96; i++) { const a = i * 2.39996, d = Math.sqrt((i + 0.5) / 96) * 1.02; p('reed', SLOUGH.x + Math.sin(a) * SLOUGH.rx * d, SLOUGH.z + Math.cos(a) * SLOUGH.rz * d, a, i); }
  // What the smugglers have not moved yet.
  for (const h of HOLES) p('mine', h.x, h.z, Math.PI, 2);
  p('crate', C.x - 1.6, C.z + 6.4, 0.2); p('crate', C.x - 0.4, C.z + 7, 0.6); p('barrel', C.x + 0.8, C.z + 6.2); p('barrel', C.x + 1.7, C.z + 6.8, 0, 1); p('barrel', C.x + 1, C.z + 7.6); p('chest', C.x - 0.8, C.z + 4.6, Math.PI); p('brazier', C.x - 3, C.z + 0.6, 0, 1); p('cart', C.x + 9, C.z - 4, 2); p('tent', C.x - 10, C.z - 2, 1.2, 2);
  // Magpie Wood.
  const at = (kind: PropKind, a: number, d: number, n = 0, turn = a + Math.PI) => p(kind, THIEVES.x + Math.sin(a) * d, THIEVES.z + Math.cos(a) * d, turn, n);
  at('brazier', 0, 0); at('tent', 1.2, 6.4, 1); at('tent', 2.5, 6.6, 0); at('tent', 4, 6.3, 2); at('crate', 1.85, 5.8); at('crate', 1.7, 6.7, 1); at('barrel', 3.2, 6.2); at('woodpile', 4.9, 6.7); at('hitch', 0.4, 8.2);
}
/** More gold that somebody left behind. */
export const EAST_LEFT: [number, number, number][] = [[G.x + 4.3, G.z + 5.4, 0.1], [M.x + 5.6, M.z + 7.4, 0.1], [H.x - 15.4, H.z + 6.6, 0.1], [R.x + 15, R.z - 3, 0.1], [B.x + 4, B.z - 3, 0.72], [HOLES[0].x + 0.3, HOLES[0].z - 0.2, 0.1], [C.x - 0.8, C.z + 4.6, 0.86], [THIEVES.x + 2.6, THIEVES.z - 3.4, 0.1], [479.6, -33.8, 0.1], [ARCH.x + 15.4, ARCH.z - 3.4, 0.1]];

export interface Stand { id: string; x: number; z: number; face: number; act: Act; inside?: boolean; dry?: boolean; loose?: boolean; sit?: boolean }
const S = Math.PI;
/** Places to be in the far valley. Doors are worked out from the houses. */
export const EAST_STANDS: Stand[] = [
  { id: 'tstall0', x: 430.5, z: -10.1, face: 0, act: 'none', dry: true }, { id: 'tstall1', x: 435.4, z: -10.1, face: 0, act: 'none', dry: true }, { id: 'tstall2', x: 447.6, z: -10.1, face: 0, act: 'none', dry: true },
  { id: 'tshopA', x: 430.9, z: -7, face: S, act: 'talk', loose: true }, { id: 'tshopB', x: 435, z: -7, face: S, act: 'talk', loose: true }, { id: 'tshopC', x: 447.2, z: -7, face: S, act: 'talk', loose: true },
  { id: 'cross0', x: 439, z: 6.6, face: 1.1, act: 'talk', loose: true }, { id: 'cross1', x: 444, z: 6.4, face: -1, act: 'talk', loose: true }, { id: 'cross2', x: 440.4, z: 0.6, face: 0.8, act: 'talk', loose: true },
  { id: 'tbench0', x: 432.4, z: 15.4, face: S, act: 'sit', sit: true }, { id: 'tbench1', x: 448.6, z: 15.6, face: S, act: 'sit', sit: true }, { id: 'twell', x: 452.6, z: 9.5, face: 0, act: 'stoop' },
  { id: 'crier', x: 445.4, z: 17, face: S, act: 'talk' }, { id: 'guilddoor', x: 437, z: 17.2, face: S, act: 'none', loose: true }, { id: 'churchdoor', x: 442.4, z: -17.4, face: 0, act: 'talk', loose: true }, { id: 'tgraves', x: 453.6, z: -21.6, face: S, act: 'none' },
  { id: 'gunbench', x: 411, z: 6.6, face: S, act: 'swing' }, { id: 'breaddoor', x: 421.6, z: -3.4, face: 0, act: 'none', loose: true }, { id: 'innale0', x: 462, z: 7.6, face: S, act: 'drink', loose: true }, { id: 'innale1', x: 471.4, z: 7.6, face: S - 0.4, act: 'drink', loose: true }, { id: 'innale2', x: 470, z: 6.6, face: 0.6, act: 'drink', loose: true },
  { id: 'gatewest', x: 400.6, z: -0.4, face: -Q, act: 'none' }, { id: 'gateeast', x: 479.6, z: 4.4, face: Q, act: 'none' }, { id: 'beat0', x: 426.6, z: 4.8, face: S, act: 'none' }, { id: 'beat1', x: 456, z: -2.4, face: 0, act: 'none' }, { id: 'beat2', x: 416, z: 26, face: S, act: 'none' },
  { id: 'tline', x: 416.4, z: -24.6, face: -Q, act: 'swing' }, { id: 'milldoor', x: M.x - 1, z: M.z - 3, face: S, act: 'none', loose: true }, { id: 'sacks', x: M.x - 4.2, z: M.z + 2, face: Q, act: 'stoop' },
  { id: 'road0', x: 30, z: 2.6, face: Q, act: 'none', loose: true }, { id: 'road1', x: 460, z: 3.4, face: -Q, act: 'none', loose: true },
  { id: 'reap', x: H.x + 7, z: H.z - 9, face: S, act: 'swing' }, { id: 'hens', x: H.x + 3.6, z: H.z + 0.6, face: 1, act: 'stoop' }, { id: 'hoe', x: R.x - 4.8, z: R.z + 3.6, face: 0, act: 'swing' }, { id: 'pick', x: R.x + 2.6, z: R.z + 10, face: Q, act: 'stoop' }, { id: 'swill', x: R.x + 9, z: R.z - 0.6, face: S, act: 'stoop' },
];
