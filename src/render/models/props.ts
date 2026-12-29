import type { Prop } from '../../sim/town';
import { ground, WATER } from '../../sim/town';
import { type Geo, Kind, type Paint, rand, tone, type V } from '../geo';
import { T } from '../textures';

const WOOD: Paint = { c: 0x7a6048, t: T.boards }, FLAT: Paint = { c: 0x7a6048, t: T.planks }, BEAM: Paint = { c: 0x5a4333, t: T.beam }, OLD: Paint = { c: 0x8c7a66, t: T.beam }, IRON: Paint = { c: 0x4b4e58, k: Kind.metal }, STONE: Paint = { c: 0x7f7c78, t: T.stone };
const FIRE: Paint = { c: 0xff7e36, k: Kind.flame }, GOLD: Paint = { c: 0xf6b81c, k: Kind.gold }, SOIL: Paint = { c: 0x7c5f48, t: T.dirt }, WATERY: Paint = { c: 0x33505a, t: T.skin, k: Kind.metal };

const barrel = (g: Geo, x: number, y: number, z: number, k = 1, lid = true) => {
  g.cyl(x, y + 0.24 * k, z, 0.33 * k, 0.4 * k, 0.48 * k, 9, WOOD); g.cyl(x, y + 0.72 * k, z, 0.4 * k, 0.33 * k, 0.48 * k, 9, WOOD);
  for (const h of [0.16, 0.48, 0.82]) g.cyl(x, y + h * k, z, (h === 0.48 ? 0.415 : 0.375) * k, (h === 0.48 ? 0.415 : 0.375) * k, 0.07 * k, 9, IRON);
  if (lid) g.cyl(x, y + 0.965 * k, z, 0.3 * k, 0.3 * k, 0.04, 9, { ...FLAT, c: 0x94795a });
};
const crate = (g: Geo, x: number, y: number, z: number, s: number) => { g.box(x, y + s / 2, z, s, s, s, { ...FLAT, c: 0x92775a }); for (const a of [-1, 1]) for (const b of [-1, 1]) g.box(x + (a * s) / 2, y + s / 2, z + (b * s) / 2, 0.1, s + 0.04, 0.1, BEAM); for (const h of [0.05, s - 0.05]) { g.box(x, y + h, z, s + 0.08, 0.09, s + 0.02, BEAM, { turn: true }); g.box(x, y + h, z, s + 0.02, 0.09, s + 0.08, BEAM, { turn: true }); } };
const wheel = (g: Geo, x: number, y: number, z: number, r: number, yaw = 0) => g.place(x, y, z, yaw, () => {
  const n = 10; for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2; g.box(0, Math.cos(a) * r, Math.sin(a) * r, 0.09, 0.11, (r * 2 * Math.PI) / n + 0.05, BEAM, { rx: -a }); if (i % 2) g.box(0, (Math.cos(a) * r) / 2, (Math.sin(a) * r) / 2, 0.06, r, 0.07, BEAM, { rx: -a + Math.PI }); }
  g.cyl(0, 0, 0, 0.13, 0.13, 0.2, 6, IRON, { rz: Math.PI / 2 });
});
const heap = (g: Geo, x: number, z: number, r: number, h: number, p: Paint, seed: number) => {
  g.ball(x, 0, z, r, h, r * 0.9, p, { n: 9, rough: 0.35 }); g.ball(x + r * 0.55, 0, z + r * 0.3, r * 0.6, h * 0.62, r * 0.6, p, { n: 8, rough: 0.35 });
  for (let i = 0; i < 7; i++) { const a = rand(seed + i) * 6.28, d = r * (0.7 + rand(seed + i * 3) * 0.6), s = 0.12 + rand(seed + i * 5) * 0.2; g.ball(x + Math.sin(a) * d, s * 0.4, z + Math.cos(a) * d, s, s * 0.8, s, { c: 0x86807a, t: T.rock }, { n: 6, rough: 0.4 }); }
};

/** Builds one prop at the origin facing +z. The caller has already put it in its place. */
const MAKE: Record<Prop['kind'], (g: Geo, n: number, p: Prop) => void> = {
  lamp(g) { // A bracket lamp on a crooked post, leaning over the street (-z).
    g.box(0, 0.2, 0, 0.36, 0.4, 0.36, STONE); g.box(0, 1.7, 0, 0.17, 3.2, 0.17, BEAM); g.box(0, 3.15, -0.45, 0.12, 0.12, 1.1, BEAM); g.box(0, 2.8, -0.28, 0.09, 0.8, 0.09, BEAM, { rx: -0.75 });
    g.box(0, 2.98, -0.85, 0.05, 0.2, 0.05, IRON); g.box(0, 2.84, -0.85, 0.36, 0.1, 0.36, IRON, { taper: 0.5 }); g.box(0, 2.58, -0.85, 0.25, 0.4, 0.25, FIRE); g.box(0, 2.35, -0.85, 0.32, 0.07, 0.32, IRON);
    g.mark('lamp', 0, 2.5, -0.85, 0);
  },
  brazier(g) {
    for (let i = 0; i < 3; i++) { const a = i * 2.1; g.pole([Math.sin(a) * 0.42, 0, Math.cos(a) * 0.42], [Math.sin(a) * 0.2, 0.75, Math.cos(a) * 0.2], 0.035, IRON); }
    g.cyl(0, 0.82, 0, 0.26, 0.42, 0.34, 8, IRON); g.cyl(0, 0.98, 0, 0.36, 0.3, 0.1, 7, FIRE); g.mark('flame', 0, 1.05, 0, 0); g.mark('lamp', 0, 1.6, 0, 2);
  },
  barrel: (g, n) => { if (n) { barrel(g, 0, 0, 0, 0.92, false); g.cyl(0, 0.84, 0, 0.28, 0.28, 0.04, 9, WATERY); } else barrel(g, 0, 0, 0); },
  crate: (g) => { crate(g, 0, 0, 0, 0.85); g.place(0.12, 0.88, -0.05, 0.5, () => crate(g, 0, 0, 0, 0.5)); },
  well(g) {
    for (let i = 0; i < 10; i++) { const a = (i / 10) * 6.283; g.box(Math.sin(a) * 0.95, 0.42, Math.cos(a) * 0.95, 0.66, 0.84, 0.34, { ...STONE, c: tone(0x86827c, 0.85 + rand(i) * 0.3) }, { ry: a }); }
    g.cyl(0, 0.35, 0, 0.8, 0.8, 0.1, 10, WATERY); for (const s of [-1, 1]) g.box(s * 1.02, 1.35, 0, 0.17, 2.7, 0.17, BEAM);
    g.cyl(0, 2, 0, 0.1, 0.1, 2.1, 6, OLD, { rz: Math.PI / 2 }); g.box(0.1, 1.55, 0, 0.03, 0.9, 0.03, OLD); g.cyl(0.1, 1.05, 0, 0.13, 0.17, 0.3, 7, WOOD);
    for (const s of [-1, 1]) g.box(0, 2.95, s * 0.5, 2.7, 0.1, 1.2, { c: 0x6b5444, t: T.shingle }, { rx: s * 0.62 });
  },
  gallows(g) {
    g.box(0, 1, 0, 4, 0.16, 3, { ...FLAT, c: 0x776654 }); for (const x of [-1.8, 0, 1.8]) for (const z of [-1.3, 1.3]) g.box(x, 0.48, z, 0.2, 0.96, 0.2, BEAM);
    g.box(0, 0.5, 1.42, 3.9, 0.14, 0.08, OLD, { rz: 0.24 }); for (let i = 0; i < 4; i++) g.box(-2.25 - i * 0.28, 0.88 - i * 0.24, 0, 0.32, 0.1, 1.1, FLAT);
    g.box(1.3, 2.9, 0, 0.24, 3.8, 0.24, BEAM); g.box(0.3, 4.7, 0, 2.6, 0.22, 0.22, BEAM, { turn: true }); g.box(0.85, 4.25, 0, 0.13, 1.25, 0.13, BEAM, { rz: -0.8 });
    g.box(-0.5, 3.9, 0, 0.05, 1.4, 0.05, { c: 0xb8a684 }); const n = 8; for (let i = 0; i < n; i++) { const a = (i / n) * 6.283; g.box(-0.5 + Math.sin(a) * 0.19, 3 + Math.cos(a) * 0.25, 0, 0.17, 0.055, 0.055, { c: 0xb8a684 }, { rz: -a }); }
  },
  stocks(g) {
    g.box(0, 0.08, 0, 2.2, 0.16, 1.4, FLAT); for (const s of [-1, 1]) g.box(s * 0.85, 0.85, 0, 0.18, 1.6, 0.18, BEAM);
    g.box(0, 0.98, 0, 1.6, 0.26, 0.12, WOOD, { turn: true }); g.box(0, 1.27, 0, 1.6, 0.26, 0.12, WOOD, { turn: true }); for (const [x, r] of [[0, 0.14], [-0.45, 0.075], [0.45, 0.075]]) g.cyl(x, 1.125, 0, r, r, 0.15, 8, { c: 0x1d1a20 }, { rx: Math.PI / 2 });
    g.ball(0.7, 0.24, 0.5, 0.12, 0.1, 0.12, { c: 0x7d9a52 }, { n: 6 }); g.ball(-0.6, 0.22, 0.55, 0.1, 0.09, 0.1, { c: 0xa8402e }, { n: 6 });
  },
  stall(g, n) {
    const A = [0xa8483a, 0x3f6f70, 0x8a5a78, 0x5a6b45][n % 4], B = 0xcbbd9d;
    g.box(0, 0.5, 0.1, 3, 0.9, 1.1, { ...WOOD, c: 0x6f5642 }); g.box(0, 0.98, 0.1, 3.3, 0.1, 1.4, FLAT);
    for (const s of [-1, 1]) { g.box(s * 1.55, 1.3, 0.75, 0.11, 2.6, 0.11, OLD); g.box(s * 1.55, 1.15, -0.75, 0.11, 2.3, 0.11, OLD); }
    for (let i = 0; i < 6; i++) { g.box(-1.5 + i * 0.6, 2.52, 0, 0.6, 0.06, 2.1, { c: i % 2 ? A : B, t: T.cloth }, { rx: -0.16 }); g.box(-1.5 + i * 0.6, 2.58, 1.08, 0.6, 0.26, 0.05, { c: tone(i % 2 ? A : B, 0.9), t: T.cloth }); }
    if (n === 3) { // The fletcher: sheaves of arrows on the board, and bows hung from the posts.
      for (let t = 0; t < 4; t++) for (let i = 0; i < 6; i++) { const x = -1.15 + t * 0.76 + (i % 3) * 0.1, y = 1.09 + Math.floor(i / 3) * 0.08; g.pole([x, y, -0.35], [x, y, 0.5], 0.022, { c: 0x9a7a54, t: T.beam }); g.box(x, y, 0.5, 0.07, 0.07, 0.2, { c: [0xd8ccb0, 0xa8483a, 0xd8ccb0, 0x6a7a86][t], t: T.cloth }); g.box(x, y, -0.38, 0.05, 0.05, 0.09, IRON); }
      for (const s of [-1, 1]) { g.pole([s * 1.55, 1.15, 0.86], [s * 1.38, 1.65, 0.9], 0.03, BEAM); g.pole([s * 1.38, 1.65, 0.9], [s * 1.55, 2.15, 0.86], 0.03, BEAM); } return;
    }
    const goods = [[0xa8402e, 0xc06a30, 0x7d9a52], [0x9c9488, 0x6a7a86, 0x7a5a40], [0x7a8f4a, 0xb0603a, 0xd0c090]][n % 3];
    for (let t = 0; t < 3; t++) { g.box(-1 + t, 1.1, 0.25, 0.8, 0.16, 0.8, BEAM); for (let i = 0; i < 9; i++) g.ball(-1.24 + t + (i % 3) * 0.24, 1.23 + rand(i + t) * 0.06, 0.02 + Math.floor(i / 3) * 0.23, 0.12, 0.11, 0.12, { c: tone(goods[t], 0.85 + rand(i * 3 + t) * 0.35) }, { n: 5 }); }
  },
  cart(g) {
    g.box(0, 0.86, 0, 1.4, 0.12, 2.5, WOOD); for (const s of [-1, 1]) { g.box(s * 0.72, 1.16, 0, 0.09, 0.5, 2.5, FLAT); wheel(g, s * 0.88, 0.62, -0.1, 0.58); g.pole([s * 0.5, 0.84, 1.2], [s * 0.46, 0.32, 3], 0.05, OLD); }
    g.box(0, 1.16, -1.22, 1.4, 0.5, 0.09, FLAT); g.cyl(0, 0.62, -0.1, 0.07, 0.07, 1.8, 6, IRON, { rz: Math.PI / 2 }); g.ball(0, 1.15, -0.2, 0.6, 0.35, 0.95, { c: 0x7d7770, t: T.rock }, { n: 8, rough: 0.4 });
  },
  trough: (g) => { g.box(0, 0.35, 0, 2, 0.6, 0.75, FLAT); g.box(0, 0.62, 0, 1.76, 0.08, 0.5, WATERY); for (const s of [-1, 1]) g.box(s * 0.98, 0.38, 0, 0.12, 0.72, 0.84, BEAM); },
  hitch: (g) => { for (const s of [-1, 1]) g.box(s * 1.4, 0.6, 0, 0.15, 1.2, 0.15, BEAM); g.cyl(0, 1.05, 0, 0.07, 0.07, 3.3, 5, OLD, { rz: Math.PI / 2 }); },
  tent(g, n) {
    const p: Paint = { c: [0xb3a78c, 0x9c9a8c, 0xa88f74][n % 3], t: T.cloth }, w = 1.6, h = 2.2, d = 1.9, t = 0.05;
    for (const s of [-1, 1]) g.box((s * w) / 2, h / 2, 0, t, Math.hypot(w, h), d * 2, p, { rz: s * Math.atan2(w, h) });
    g.convex([[-w, 0, -t], [w, 0, -t], [0, h, -t], [-w, 0, t], [w, 0, t], [0, h, t]], [[0, 1, 2], [3, 4, 5], [0, 1, 4, 3], [1, 2, 5, 4], [2, 0, 3, 5]], [0, 0, -d + 0.1], p);
    g.convex([[-w, 0, -t], [-0.35, 0, -t], [0, h, -t], [-w, 0, t], [-0.35, 0, t], [0, h, t]], [[0, 1, 2], [3, 4, 5], [0, 1, 4, 3], [1, 2, 5, 4], [2, 0, 3, 5]], [0, 0, d - 0.1], p);
    g.pole([0, 0, d], [0, h + 0.35, d], 0.05, BEAM); g.pole([0, 0, -d], [0, h + 0.35, -d], 0.05, BEAM); g.pole([0, h, -d - 0.2], [0, h, d + 0.2], 0.05, BEAM);
    g.box(-0.5, 0.14, -0.4, 0.75, 0.2, 1.8, { c: [0x6a4a3a, 0x4c5b70, 0x5d6a58][n % 3], t: T.cloth }); for (const s of [-1, 1]) g.pole([s * w * 0.8, h * 0.25, d], [s * 2.3, 0, d + 0.6], 0.02, { c: 0xb8a684 });
  },
  fence: (g, n) => { g.box(-1.1, 0.55, 0, 0.14, 1.15, 0.14, BEAM, { rz: (rand(n + 0.3) - 0.5) * 0.14 }); for (const y of [0.42, 0.85]) g.box(0, y, 0.03, 2.3, 0.12, 0.08, OLD, { rz: (rand(n + y) - 0.5) * 0.08, turn: true }); },
  woodpile: (g) => { for (let r = 0; r < 4; r++) for (let i = 0; i < 6 - (r % 2); i++) { const x = -0.8 + i * 0.32 + (r % 2) * 0.16; g.cyl(x, 0.17 + r * 0.28, 0, 0.16, 0.16, 1.1, 6, { c: tone(0x6d5643, 0.85 + rand(i + r * 9) * 0.35), t: T.bark }, { rx: Math.PI / 2 }); g.cyl(x, 0.17 + r * 0.28, 0, 0.12, 0.12, 1.14, 6, { c: 0xa88c68 }, { rx: Math.PI / 2 }); } },
  hay: (g) => { g.ball(0, 0.2, 0, 0.95, 0.85, 0.85, { c: 0x9c8850, t: T.straw }, { n: 9, rough: 0.25 }); g.pole([0.3, 0.5, 0.2], [0.75, 1.7, 0.5], 0.03, OLD); },
  sluice(g, n, p) {
    // A long box on legs that water runs down. The gold, such as it is, stays behind.
    const lift = 0.75 - ground(p.x, p.z);
    for (const s of [-1, 1]) { g.box(s * 0.36, lift + 0.18, 0, 0.07, 0.4, 7, FLAT, { rx: 0.09, turn: true }); for (const z of [-3, -1, 1, 3]) g.pole([s * 0.4, lift - z * 0.09, z], [s * 0.62, -0.6, z], 0.05, BEAM); }
    g.box(0, lift, 0, 0.72, 0.07, 7, FLAT, { rx: 0.09, turn: true }); g.box(0, lift + 0.07, 0, 0.6, 0.05, 6.9, WATERY, { rx: 0.09 });
    for (let i = 0; i < 9; i++) g.box(0, lift + 0.11 - (i - 4) * 0.066, (i - 4) * 0.74, 0.66, 0.08, 0.07, OLD);
    if (n % 2 === 0) for (let i = 0; i < 3; i++) g.box((rand(i + n) - 0.5) * 0.4, lift + 0.2 - (i - 1) * 0.14, (i - 1) * 1.5 + 0.13, 0.09, 0.07, 0.08, GOLD);
    g.box(0, lift + 0.62, -3.3, 1, 0.5, 0.8, WOOD);
  },
  wheel(g, _, p) {
    const y = WATER - ground(p.x, p.z) + 1.7, r = 2; g.box(0, 1.7, 1.3, 3.4, 3.4, 2, { ...WOOD, c: 0x6d5a4a }); g.box(0, 3.65, 1.2, 3.9, 0.14, 1.6, { c: 0x6b5444, t: T.shingle }, { rx: -0.32 }); g.box(0, 3.65, 2.4, 3.9, 0.14, 1.4, { c: 0x6b5444, t: T.shingle }, { rx: 0.4 });
    g.cyl(0, y, 0, 0.13, 0.13, 1.8, 6, IRON, { rx: Math.PI / 2 });
    g.place(0, y, -0.65, Math.PI / 2, () => { for (const o of [-0.38, 0.38]) wheel(g, o, 0, 0, r); for (let i = 0; i < 12; i++) { const a = (i / 12) * 6.283; g.box(0, Math.cos(a) * r * 1.04, Math.sin(a) * r * 1.04, 0.9, 0.5, 0.06, FLAT, { rx: -a }); } });
  },
  bridge(g) {
    const L = 13, n = 26;
    for (let i = 0; i < n; i++) { const t = ((i + 0.5) / n) * 2 - 1, y = 0.05 + 0.5 * (1 - t * t) - 0.08; g.box(0, y, (t * L) / 2, 3.5, 0.14, L / n - 0.04, { c: tone(0x86715a, 0.85 + rand(i) * 0.3), t: T.planks }, { rx: Math.atan((2 * t) / L) }); }
    for (const s of [-1, 1]) { for (let i = 0; i <= 5; i++) { const t = (i / 5) * 2 - 1, y = 0.5 * (1 - t * t); g.box(s * 1.75, y - 0.1, (t * (L - 0.6)) / 2, 0.17, 2.1, 0.17, BEAM); } for (let i = 0; i < 5; i++) { const a = (i / 5) * 2 - 1, b = ((i + 1) / 5) * 2 - 1, f = (t: number): V => [s * 1.75, 0.95 + 0.5 * (1 - t * t), (t * (L - 0.6)) / 2]; g.pole(f(a), f(b), 0.07, OLD); } }
    for (const z of [-2.6, 2.6]) g.box(0, -0.9, z, 3, 1.9, 0.4, BEAM);
  },
  mine(g) {
    // The mouth looks out at +z. Rock is piled round and over it.
    const R: Paint = { c: 0x7d756e, t: T.rock }, D: Paint = { c: 0x5f5650, t: T.rock };
    g.box(0, 1.6, -1.9, 3.1, 3.2, 0.3, { c: 0x0b0a10 }); g.box(0, 0.05, -0.6, 3, 0.1, 3, SOIL);
    for (const s of [-1, 1]) { g.box(s * 1.45, 1.5, 0.5, 0.34, 3, 0.34, BEAM); g.box(s * 1.45, 1.5, -1.2, 0.3, 3, 0.3, BEAM); g.ball(s * 3.7, 1.2, -1.6, 2.3, 3.4, 2.5, R, { n: 9, rough: 0.4 }); g.ball(s * 6.4, 0.6, -3, 2.6, 2.8, 2.9, D, { n: 8, rough: 0.45 }); g.ball(s * 2.6, 4.6, -3, 2.6, 2.4, 2.7, D, { n: 8, rough: 0.4 }); }
    g.ball(0, 5, -2.6, 3, 2, 2.4, R, { n: 9, rough: 0.4 }); g.box(0, 3.15, 0.5, 3.9, 0.36, 0.4, BEAM, { turn: true }); g.box(0, 3.15, -1.2, 3.6, 0.3, 0.3, BEAM, { turn: true });
    for (const x of [-0.42, 0.42]) g.box(x, 0.12, 5, 0.08, 0.08, 14, IRON); for (let i = 0; i < 16; i++) g.box(0, 0.07, -1.5 + i * 0.84, 1.3, 0.08, 0.22, BEAM);
    // One bright seam, just inside.
    for (let i = 0; i < 6; i++) g.box(1.22 - (i % 2) * 0.05, 1 + i * 0.26, -0.5 + rand(i) * 0.5, 0.14, 0.12 + rand(i + 9) * 0.1, 0.16, GOLD, { rx: i });
    g.box(-1.1, 2.3, 0.75, 0.2, 0.34, 0.2, FIRE); g.mark('lamp', -1, 2.3, 1.1, 2);
  },
  spoil: (g, n) => heap(g, 0, 0, 1.7, 1.25, { ...SOIL, c: n > 3 ? 0x756a60 : 0x7c5f48 }, n * 11),
  barrow: (g) => { g.box(0, 0.55, 0, 0.75, 0.36, 1, WOOD, { taper: 1.2 }); wheel(g, 0, 0.26, 0.75, 0.25); for (const s of [-1, 1]) { g.pole([s * 0.3, 0.5, 0.5], [s * 0.36, 0.62, -1.15], 0.035, OLD); g.pole([s * 0.32, 0.5, -0.4], [s * 0.34, 0, -0.5], 0.035, OLD); } g.ball(0, 0.72, 0, 0.36, 0.2, 0.44, SOIL, { n: 7, rough: 0.3 }); },
  bench: (g) => { g.box(0, 0.46, 0, 1.7, 0.09, 0.42, { ...FLAT, c: 0x8a735a }); for (const s of [-1, 1]) g.box(s * 0.65, 0.22, 0, 0.12, 0.44, 0.36, BEAM); },
  sign: (g) => { g.box(0, 1.2, 0, 0.14, 2.4, 0.14, BEAM); g.box(0.3, 2.05, 0.09, 1.2, 0.3, 0.08, { ...FLAT, c: 0x94795a }, { rz: 0.05 }); g.box(-0.25, 1.65, 0.09, 1.1, 0.28, 0.08, { ...FLAT, c: 0x94795a }, { rz: -0.06 }); },
  grave: (g, n) => { const S: Paint = { c: tone(0x85827f, 0.8 + rand(n) * 0.35), t: T.rock }; if (n % 3) { g.box(0, 0.42, 0, 0.62, 0.85, 0.16, S, { taper: 0.86, rz: (rand(n + 4) - 0.5) * 0.2 }); } else { g.box(0, 0.5, 0, 0.12, 1, 0.1, OLD); g.box(0, 0.68, 0, 0.6, 0.12, 0.1, OLD, { turn: true }); } g.ball(0, 0, 0.95, 0.42, 0.2, 0.9, SOIL, { n: 7 }); },
  rock: (g, n) => { g.ball(0, 0.25, 0, 0.9, 0.75, 0.75, { c: 0x827c76, t: T.rock }, { n: 8, rough: 0.5 }); g.ball(0.7, 0.1, 0.4, 0.45, 0.4, 0.42, { c: 0x767069, t: T.rock }, { n: 7, rough: 0.5 }); if (n % 2) g.ball(-0.6, 0.1, 0.5, 0.35, 0.28, 0.3, { c: 0x8a847c, t: T.rock }, { n: 6, rough: 0.5 }); },
  stump: (g, n) => { const h = 0.35 + (n % 3) * 0.12; g.cyl(0, h / 2, 0, 0.36, 0.28, h, 8, { c: 0x5f4a3a, t: T.bark }); g.cyl(0, h + 0.01, 0, 0.25, 0.25, 0.04, 8, { c: 0xa88c68 }); },
  nugget(g, n) { if (!n) { barrel(g, 0, 0, 0, 0.8, false); g.cyl(0, 0.68, 0, 0.26, 0.26, 0.04, 9, SOIL); } },
  orecart: (g) => { g.box(0, 0.75, 0, 1.05, 0.75, 1.5, { ...IRON, c: 0x5a5048 }, { taper: 1.14 }); for (const s of [-1, 1]) for (const z of [-0.45, 0.45]) g.cyl(s * 0.45, 0.28, z, 0.2, 0.2, 0.1, 8, IRON, { rz: Math.PI / 2 }); g.ball(0, 1.1, 0, 0.5, 0.3, 0.7, { c: 0x7d756e, t: T.rock }, { n: 8, rough: 0.5 }); for (let i = 0; i < 4; i++) g.box(-0.3 + i * 0.2, 1.33, -0.3 + rand(i) * 0.6, 0.12, 0.1, 0.12, GOLD, { ry: i }); },
  washing: (g) => { for (const s of [-1, 1]) g.box(s * 1.9, 1.1, 0, 0.12, 2.2, 0.12, BEAM); g.box(0, 2.05, 0, 3.8, 0.03, 0.03, { c: 0xb8a684 }); [0xcbbd9d, 0x7a5a6a, 0xb8b2a4, 0x5f7a78].forEach((c, i) => g.box(-1.3 + i * 0.86, 1.55, 0.03, 0.62, 0.95 - (i % 2) * 0.25, 0.04, { c, t: T.cloth }, { rx: 0.08 * (i % 2 ? 1 : -1) })); },
};

export function prop(g: Geo, p: Prop) {
  const high = p.kind === 'bridge' ? 0 : p.kind === 'mine' ? ground(p.x, p.z - 2) : ground(p.x, p.z);
  g.place(p.x, high, p.z, p.turn, () => MAKE[p.kind](g, p.n, p));
}
