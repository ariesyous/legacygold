/** Horses, built the same way as people: a dozen bones, facing +z, hooves at 0. The withers are about 1.5 m up. */
import { clamp } from '../../sim/types';
import { type Geo, Kind, type Paint, tone } from '../geo';
import { T } from '../textures';
import type { Pose } from './people';

const [BODY, NECK, HEAD, TAIL, FL, FL2, FR, FR2, BL, BL2, BR, BR2] = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11];
export const HORSE_JOINTS: [number, number, number, number][] = [
  [-1, 0, 1.17, 0], [BODY, 0, 0.12, 0.6], [NECK, 0, 0.5, 0.38], [BODY, 0, 0.24, -0.8],
  [BODY, -0.16, -0.06, 0.5], [FL, 0, -0.5, 0], [BODY, 0.16, -0.06, 0.5], [FR, 0, -0.5, 0], [BODY, -0.17, -0.02, -0.58], [BL, 0, -0.54, 0], [BODY, 0.17, -0.02, -0.58], [BR, 0, -0.54, 0],
];
/** How far up a rider's hips are, and how far back they sit. */
export const SEAT = { y: 1.56, z: -0.08 };
interface Coat { c: number; mane: number; sock: number; cloth: number; blaze?: boolean }
const COATS: Coat[] = [
  { c: 0x85583a, mane: 0xd2bd98, sock: 0xcbbca4, cloth: 0xa23a2a, blaze: true }, { c: 0x8f9098, mane: 0x4a4a54, sock: 0x5a5a62, cloth: 0x2f4666 }, { c: 0x3d3536, mane: 0x211d22, sock: 0x2c2628, cloth: 0x2f4666 },
  { c: 0x6b4630, mane: 0x2a2020, sock: 0x33272a, cloth: 0x6a6048 }, { c: 0xb3a590, mane: 0x6a5a4c, sock: 0x7a6a5a, cloth: 0x5a4a66, blaze: true },
];

export function horse(g: Geo, row: number, n: number) {
  g.row = row; const q = COATS[n % COATS.length], C = (k = 1): Paint => ({ c: tone(q.c, k), t: T.skin }), M: Paint = { c: q.mane, t: T.straw }, S: Paint = { c: 0x4a3024, t: T.skin }, I: Paint = { c: 0x9aa0ac, t: T.skin, k: Kind.metal }, on = (b: number) => { g.bone = b; return g; };
  on(BODY).ball(0, -0.02, -0.04, 0.31, 0.35, 0.68, C(), { n: 10 }); g.ball(0, 0.02, 0.45, 0.275, 0.36, 0.33, C(1.04), { n: 9 }); g.ball(0, 0.07, -0.52, 0.315, 0.37, 0.37, C(1.02), { n: 9 }); g.ball(0, 0.22, 0.38, 0.13, 0.16, 0.24, C(), { n: 7 });
  // Blanket, saddle and girth.
  g.tube(0, 0.03, -0.06, 0.33, 0.62, 0.32, 0.6, 0.02, 9, { c: q.cloth, t: T.cloth }); g.box(0, 0.3, -0.08, 0.5, 0.07, 0.66, { c: q.cloth, t: T.cloth }, { taper: 0.75 }); for (const s of [-1, 1]) g.box(s * 0.305, 0.12, -0.08, 0.05, 0.36, 0.62, { c: q.cloth, t: T.cloth }, { rz: s * 0.16 });
  g.box(0, 0.37, -0.08, 0.32, 0.09, 0.46, S, { taper: 0.8 }); g.box(0, 0.44, -0.3, 0.32, 0.15, 0.08, S); g.box(0, 0.45, 0.14, 0.11, 0.15, 0.08, S); g.tube(0, -0.03, 0.1, 0.305, 0.05, 0.305, 0.05, 0.7, 8, S);
  for (const s of [-1, 1]) { g.box(s * 0.33, -0.06, 0.03, 0.03, 0.42, 0.05, S); g.box(s * 0.34, -0.28, 0.03, 0.09, 0.05, 0.13, I); }
  on(NECK).tube(0, 0.22, 0.16, 0.17, 0.3, 0.105, 0.175, 0.74, 8, C(1.03), { rx: 0.65 });
  for (let i = 0; i < 6; i++) g.box(i % 2 ? 0.035 : -0.035, 0.12 + i * 0.09, -0.12 + i * 0.075, 0.1, 0.17, 0.15, M, { rx: 0.65 });
  on(HEAD).ball(0, 0, 0.02, 0.105, 0.16, 0.15, C(1.05), { n: 8 }); g.box(0, -0.13, 0.2, 0.15, 0.4, 0.17, C(1.02), { rx: -1.02, taper: 1.18 }); g.ball(0, -0.24, 0.37, 0.085, 0.085, 0.1, C(0.72), { n: 7 });
  if (q.blaze) g.box(0, -0.055, 0.24, 0.05, 0.36, 0.03, { c: 0xe0d6c4, t: T.skin }, { rx: -1.02 });
  for (const s of [-1, 1]) { g.box(s * 0.06, 0.19, -0.02, 0.05, 0.15, 0.05, C(0.9), { taper: 0.2, rz: -s * 0.15 }); g.box(s * 0.1, 0.02, 0.1, 0.03, 0.045, 0.05, { c: 0x17141a }); g.box(s * 0.088, -0.13, 0.2, 0.025, 0.42, 0.035, S, { rx: -1.02 }); }
  g.box(0, 0.16, 0.08, 0.09, 0.14, 0.1, M, { rx: 0.7 }); g.tube(0, -0.19, 0.29, 0.1, 0.1, 0.1, 0.1, 0.035, 7, S, { rx: 0.55 });
  on(TAIL).tube(0, -0.32, -0.06, 0.05, 0.06, 0.07, 0.07, 0.66, 6, M, { rx: 0.12 }); g.tube(0, -0.62, -0.1, 0.03, 0.03, 0.055, 0.065, 0.3, 6, { ...M, c: tone(q.mane, 0.85) }, { rx: 0.1 });
  for (const [a, b] of [[FL, FL2], [FR, FR2]]) {
    on(a).tube(0, -0.2, 0, 0.068, 0.085, 0.115, 0.15, 0.58, 7, C(0.97)); on(b).tube(0, -0.22, 0, 0.05, 0.056, 0.062, 0.068, 0.46, 6, C(0.86)); g.tube(0, -0.42, 0, 0.062, 0.066, 0.054, 0.058, 0.12, 6, { c: q.sock, t: T.skin }); g.tube(0, -0.555, 0.015, 0.085, 0.1, 0.062, 0.07, 0.11, 7, { c: 0x2a2324, t: T.skin });
  }
  for (const [a, b] of [[BL, BL2], [BR, BR2]]) {
    on(a).tube(0, -0.16, 0, 0.1, 0.13, 0.135, 0.21, 0.42, 7, C(0.98)); g.tube(0, -0.43, -0.03, 0.062, 0.075, 0.09, 0.12, 0.28, 7, C(0.92)); on(b).tube(0, -0.24, 0, 0.05, 0.058, 0.066, 0.076, 0.5, 6, C(0.86)); g.tube(0, -0.44, 0, 0.062, 0.066, 0.054, 0.058, 0.12, 6, { c: q.sock, t: T.skin }); g.tube(0, -0.555, 0.015, 0.085, 0.1, 0.062, 0.07, 0.11, 7, { c: 0x2a2324, t: T.skin });
  }
}

/** A deer hangs on the same bones as a horse, and is drawn at `DEER_TALL` times the size. */
export const DEER_TALL = 0.66;
export function deer(g: Geo, row: number, stag: boolean, n: number) {
  g.row = row; const c = [0x8a5f42, 0x94694a, 0x7f583e][n % 3], C = (k = 1): Paint => ({ c: tone(c, k), t: T.skin }), P: Paint = { c: 0xcabfa8, t: T.skin }, D: Paint = { c: 0x2a2324, t: T.skin }, on = (b: number) => { g.bone = b; return g; };
  on(BODY).ball(0, 0, -0.02, 0.25, 0.3, 0.68, C(), { n: 9 }); g.ball(0, 0.03, 0.46, 0.22, 0.32, 0.3, C(1.05), { n: 8 }); g.ball(0, 0.05, -0.52, 0.25, 0.32, 0.33, C(0.96), { n: 8 }); g.ball(0, -0.2, -0.05, 0.17, 0.16, 0.5, P, { n: 7 }); g.ball(0, 0.04, -0.82, 0.15, 0.2, 0.08, P, { n: 7 });
  if (!stag) for (let i = 0; i < 10; i++) g.box((i % 2 ? 1 : -1) * 0.2, 0.17 + (i % 3) * 0.03, -0.55 + i * 0.11, 0.07, 0.05, 0.06, P);
  on(NECK).tube(0, 0.24, 0.14, 0.125, 0.2, 0.085, 0.12, 0.78, 8, C(stag ? 0.88 : 1.03), { rx: 0.5 });
  on(HEAD).ball(0, 0.02, 0.03, 0.095, 0.13, 0.13, C(1.04), { n: 8 }); g.box(0, -0.08, 0.2, 0.11, 0.32, 0.13, C(1.02), { rx: -1.1, taper: 1.2 }); g.ball(0, -0.15, 0.35, 0.055, 0.055, 0.06, D, { n: 6 });
  for (const s of [-1, 1]) {
    g.box(s * 0.19, 0.17, -0.03, 0.26, 0.11, 0.05, C(0.92), { rz: s * 0.45, taper: 0.7 }); g.box(s * 0.092, 0.04, 0.09, 0.03, 0.05, 0.05, D);
    if (stag) { const A: Paint = { c: 0xb09c7c, t: T.beam }; g.pole([s * 0.05, 0.12, -0.02], [s * 0.3, 0.52, -0.2], 0.032, A); g.pole([s * 0.3, 0.52, -0.2], [s * 0.36, 0.98, -0.02], 0.028, A); g.pole([s * 0.16, 0.3, -0.1], [s * 0.2, 0.55, 0.16], 0.024, A); g.pole([s * 0.32, 0.66, -0.15], [s * 0.46, 0.86, 0.14], 0.022, A); g.pole([s * 0.35, 0.82, -0.09], [s * 0.22, 1.08, -0.16], 0.02, A); }
  }
  on(TAIL).tube(0, -0.09, -0.04, 0.05, 0.03, 0.06, 0.04, 0.22, 6, P);
  for (const [a, b, back] of [[FL, FL2, 0], [FR, FR2, 0], [BL, BL2, 1], [BR, BR2, 1]]) { on(a).tube(0, back ? -0.18 : -0.22, 0, 0.05, 0.06, back ? 0.12 : 0.085, back ? 0.18 : 0.11, 0.6, 7, C(0.96)); on(b).tube(0, -0.24, 0, 0.034, 0.036, 0.046, 0.05, 0.52, 6, C(0.82)); g.tube(0, -0.555, 0.015, 0.05, 0.065, 0.038, 0.045, 0.11, 6, D); }
}

/** A hunting dog, on the same bones again. */
export const DOG_TALL = 0.5;
export function dog(g: Geo, row: number, n: number) {
  g.row = row; const c = [0x3a2f2c, 0x7d6a56][n % 2], C = (k = 1): Paint => ({ c: tone(c, k), t: T.skin }), D: Paint = { c: 0x1a1517, t: T.skin }, R: Paint = { c: 0x8a2a28, t: T.cloth }, on = (b: number) => { g.bone = b; return g; };
  on(BODY).ball(0, 0, 0.02, 0.29, 0.31, 0.66, C(), { n: 8 }); g.ball(0, -0.04, 0.42, 0.31, 0.38, 0.36, C(1.08), { n: 8 }); g.ball(0, 0.03, -0.52, 0.27, 0.3, 0.3, C(0.95), { n: 8 });
  on(NECK).tube(0, 0.16, 0.12, 0.19, 0.24, 0.16, 0.19, 0.5, 7, C(), { rx: 0.8 }); g.tube(0, 0.2, 0.17, 0.2, 0.24, 0.19, 0.23, 0.13, 7, R, { rx: 0.8 });
  on(HEAD).ball(0, 0.02, 0.04, 0.22, 0.22, 0.23, C(1.05), { n: 8 }); g.box(0, -0.05, 0.3, 0.21, 0.36, 0.18, C(0.9), { rx: -1.35, taper: 1.2 }); g.ball(0, -0.02, 0.48, 0.08, 0.07, 0.07, D, { n: 6 });
  for (const s of [-1, 1]) { g.box(s * 0.16, 0.02, -0.02, 0.06, 0.26, 0.14, C(0.7), { rz: s * 0.25 }); g.box(s * 0.1, 0.07, 0.17, 0.04, 0.05, 0.04, D); }
  on(TAIL).pole([0, 0, 0], [0, 0.3, -0.42], 0.065, C(0.85));
  for (const [a, b, back] of [[FL, FL2, 0], [FR, FR2, 0], [BL, BL2, 1], [BR, BR2, 1]]) { on(a).tube(0, back ? -0.18 : -0.22, 0, 0.085, 0.095, back ? 0.17 : 0.13, back ? 0.23 : 0.17, 0.6, 7, C(0.96)); on(b).tube(0, -0.27, 0.01, 0.07, 0.085, 0.075, 0.08, 0.58, 6, C(0.82)); }
}

const TAU = Math.PI * 2;
export type Gait = 'stand' | 'walk' | 'trot' | 'gallop';
export const gait = (speed: number): Gait => (speed < 0.3 ? 'stand' : speed < 2.7 ? 'walk' : speed < 6 ? 'trot' : 'gallop');
const STRIDE = { stand: 1, walk: 1.7, trot: 2.7, gallop: 5.2 }, FRAMES = 8;
/** When each foot comes down, as a part of the stride: front left, front right, back left, back right. */
const BEATS = { stand: [0, 0, 0, 0], walk: [0.25, 0.75, 0, 0.5], trot: [0, 0.5, 0.5, 0], gallop: [0.5, 0.62, 0, 0.13] };
export const beat = (gone: number, speed: number) => { const g = gait(speed); return ((Math.floor((gone / STRIDE[g]) * FRAMES) % FRAMES) + 0.5) / FRAMES; };

/** On its side, or with its nose in the grass. */
export function deerPose(speed: number, at: number, tick: number, dead: number, watching: boolean): Pose {
  const p = horsePose(speed, at, tick, true), set = (b: number, x: number, y = 0, z = 0) => { p.r[b * 3] = x; p.r[b * 3 + 1] = y; p.r[b * 3 + 2] = z; };
  if (dead) { const k = clamp(dead / 0.45, 0, 1); set(BODY, 0, 0, 1.5 * k); set(NECK, 0.9 * k, 0.3); for (const [b, a] of [[FL, -0.5], [FR, -0.2], [BL, 0.4], [BR, 0.1]]) set(b, a * k); return { ...p, y: -0.88 * k * k }; }
  if (gait(speed) === 'stand') { const down = !watching && Math.floor(tick / 45) % 4 !== 0; set(NECK, down ? 1.5 : -0.12, watching ? 0 : Math.floor(tick / 45) % 3 === 1 ? 0.3 : 0); set(HEAD, down ? -0.2 + (tick % 6 < 3 ? 0.08 : 0) : 0.1); }
  return p;
}
export function horsePose(speed: number, at: number, tick: number, led: boolean, air = 0): Pose {
  const r = new Array<number>(36).fill(0), set = (b: number, x: number, y = 0, z = 0) => { r[b * 3] = x; r[b * 3 + 1] = y; r[b * 3 + 2] = z; }, g = gait(speed);
  if (air) { // Gathered and rising, stretched out over the top, then forelegs down first.
    const u = clamp(air, -1, 1); set(BODY, -0.2 * u); set(NECK, 0.3 - u * 0.12); set(HEAD, -0.3); set(TAIL, 0.9);
    for (const [a, b, back] of [[FL, FL2, 0], [FR, FR2, 0], [BL, BL2, 1], [BR, BR2, 1]]) { set(a, back ? 0.35 + u * 0.45 : -0.75 - u * 0.25); set(b, back ? 0.35 - u * 0.2 : u > -0.2 ? 1.5 : 0.35); } return { r, y: 0, z: 0 };
  }
  if (g === 'stand') {
    const mood = Math.floor(tick / 38) % 5, low = !led && mood === 2; // Head down now and then, one hind leg resting.
    set(NECK, low ? 1.05 : 0.08 + (mood === 4 ? 0.1 : 0), mood === 1 ? 0.35 : 0); set(HEAD, low ? -0.3 : 0.05); set(TAIL, 0.1, 0, [0, 0.22, 0.34, 0.1, -0.24, -0.1][Math.floor(tick / 2) % 24] ?? 0);
    if (mood > 2) { set(BL, -0.18); set(BL2, 0.42); } return { r, y: 0, z: 0 };
  }
  const big = g === 'gallop' ? 0.86 : g === 'trot' ? 0.46 : 0.34, fold = g === 'gallop' ? 1.5 : g === 'trot' ? 1.05 : 0.6, s = Math.sin(at * TAU), c = Math.cos(at * TAU);
  [[FL, FL2], [FR, FR2], [BL, BL2], [BR, BR2]].forEach(([a, b], i) => {
    // Down and pushed back for half the stride, then folded and swung forward.
    const t = (at - BEATS[g][i] + 1) % 1, ground = t < 0.5, k = ground ? 1 - t * 4 : -1 + (t - 0.5) * 4, back = i > 1; set(a, -k * big - (back ? -0.04 : 0.02)); set(b, ground ? 0.04 : Math.sin((t - 0.5) * TAU) * fold);
  });
  const roll = g === 'gallop' ? 0.1 : 0; set(BODY, s * roll); set(NECK, (g === 'gallop' ? 0.42 : g === 'trot' ? 0.1 : 0.22) - s * roll * 1.6 + (g === 'walk' ? Math.sin(at * TAU * 2) * 0.05 : 0)); set(HEAD, g === 'gallop' ? -0.42 : -0.08); set(TAIL, g === 'gallop' ? 1.05 + c * 0.12 : g === 'trot' ? 0.5 : 0.2, 0, s * 0.1);
  return { r, y: g === 'gallop' ? c * 0.09 : g === 'trot' ? Math.abs(Math.sin(at * TAU)) * 0.06 : 0, z: 0 };
}
