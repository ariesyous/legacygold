import { JETTY } from '../../sim/country';
import { ARCH } from '../../sim/east';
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
const PALE: Paint = { c: 0x928e86, t: T.stone }, MOSS: Paint = { c: 0x5f6b5c, t: T.stone }, ROCK: Paint = { c: 0x827d78, t: T.rock };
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
  brazier(g, n) {
    for (let i = 0; i < 3; i++) { const a = i * 2.1; g.pole([Math.sin(a) * 0.42, 0, Math.cos(a) * 0.42], [Math.sin(a) * 0.2, 0.75, Math.cos(a) * 0.2], 0.035, IRON); }
    g.cyl(0, 0.82, 0, 0.26, 0.42, 0.34, 8, IRON); if (n) { g.cyl(0, 0.96, 0, 0.36, 0.3, 0.06, 7, { c: 0x2a2628, t: T.rock }); return; } g.cyl(0, 0.98, 0, 0.36, 0.3, 0.1, 7, FIRE); g.mark('flame', 0, 1.05, 0, 0); g.mark('lamp', 0, 1.6, 0, 2);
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
  mine(g, old) {
    // The mouth looks out at +z. Rock is piled round and over it.
    const R: Paint = { c: 0x7d756e, t: T.rock }, D: Paint = { c: 0x5f5650, t: T.rock };
    g.box(0, 1.6, -1.9, 3.1, 3.2, 0.3, { c: 0x0b0a10 }); g.box(0, 0.05, -0.6, 3, 0.1, 3, SOIL);
    for (const s of [-1, 1]) { g.box(s * 1.45, 1.5, 0.5, 0.34, 3, 0.34, BEAM); g.box(s * 1.45, 1.5, -1.2, 0.3, 3, 0.3, BEAM); g.ball(s * 3.7, 1.2, -1.6, 2.3, 3.4, 2.5, R, { n: 9, rough: 0.4 }); g.ball(s * 6.4, 0.6, -3, 2.6, 2.8, 2.9, D, { n: 8, rough: 0.45 }); g.ball(s * 2.6, 4.6, -3, 2.6, 2.4, 2.7, D, { n: 8, rough: 0.4 }); }
    g.ball(0, 5, -2.6, 3, 2, 2.4, R, { n: 9, rough: 0.4 }); g.box(0, 3.15, 0.5, 3.9, 0.36, 0.4, BEAM, { turn: true }); g.box(0, 3.15, -1.2, 3.6, 0.3, 0.3, BEAM, { turn: true });
    if (old) { for (const [x, r] of [[-0.6, 0.7], [0.7, -0.5]]) g.box(x, 1.7, 0.9, 0.2, 3.1, 0.07, OLD, { rz: r }); return; }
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
  // ---- Out in the valley
  ruin(g, n) {
    if (n === 5) { // The west door, the only part anybody still draws.
      for (const s of [-1, 1]) { g.box(s * 1.55, 2.3, 0, 1.1, 4.6, 0.84, PALE); g.box(s * 1.55, 0.15, 0, 1.3, 0.3, 1.05, MOSS); g.box(s * 1.55, 3.1, 0, 1.24, 0.18, 0.98, PALE); for (const [x, y, r] of [[0.86, 3.6, 0.5], [0.42, 4.1, 1]]) g.box(s * x, y, 0, 0.52, 0.72, 0.8, PALE, { rz: s * r }); } g.box(0, 4.75, 0, 1.9, 0.5, 0.8, PALE); g.box(0.5, 5.15, 0, 0.8, 0.45, 0.7, MOSS); return;
    }
    const high = [[3.6, 4.3, -1, 3.5, 2.5], [0.9, 0.75, 0.5, 0.85, 1], [5, 4.6, 3.8, 2.8, 2], [2.2, 3, -1, 4.1, 4.7], [3, 2.3, 1.9, 2.7, 3.6]][n];
    high.forEach((h, i) => { const x = (i - 2) * 0.9, P = i % 2 ? PALE : { ...PALE, c: tone(PALE.c, 0.93) };
      if (h < 0) { g.box(x, 0.75, 0, 0.92, 1.5, 0.72, P); g.box(x, 3.55, 0, 0.92, 0.6, 0.72, P); g.box(x, 1.55, 0, 1.05, 0.12, 0.9, MOSS); for (const s of [-1, 1]) g.box(x + s * 0.3, 3.1, 0, 0.3, 0.5, 0.7, P, { rz: s * 0.6 }); }
      else { g.box(x, h / 2, 0, 0.92, h, 0.72, P); if (rand(n * 9 + i) > 0.35) g.box(x + 0.1, h + 0.1, 0.05, 0.5, 0.28, 0.5, MOSS, { ry: 0.3 }); } });
    g.box(0, 0.14, 0, 4.6, 0.28, 0.98, MOSS); for (let i = 0; i < 4; i++) g.box((rand(n + i) - 0.5) * 4, 0.14, (i % 2 ? 1 : -1) * (0.8 + rand(n * 3 + i) * 0.7), 0.4, 0.3, 0.34, PALE, { ry: i * 1.3, rz: 0.2 });
  },
  pillar(g, n) {
    const h = n === 1 ? 0.7 : n === 2 ? 3 : 4.8; g.box(0, 0.16, 0, 1.1, 0.32, 1.1, MOSS); g.cyl(0, 0.32 + h / 2, 0, 0.42, 0.38, h, 8, PALE);
    if (n === 2) g.box(0.06, 3.4, 0, 0.5, 0.4, 0.5, PALE, { rz: 0.5, ry: 0.4 }); if (n === 1) { g.cyl(1.4, 0.4, 0.5, 0.4, 0.4, 1.3, 8, PALE, { rx: Math.PI / 2, ry: 0.7 }); } if (!n) { g.cyl(0, 5.2, 0, 0.4, 0.62, 0.3, 8, PALE); g.box(0, 5.5, 0, 1.15, 0.34, 1.15, PALE); g.box(0.15, 5.95, 0.1, 0.7, 0.7, 0.6, MOSS, { rz: 0.15 }); }
  },
  altar(g, n) { if (n) { g.ball(-0.5, 0.2, 0, 0.35, 0.42, 0.45, ROCK, { n: 7, rough: 0.4 }); g.ball(0.5, 0.2, 0.05, 0.35, 0.42, 0.42, ROCK, { n: 7, rough: 0.4 }); g.box(0, 0.58, 0, 1.7, 0.2, 1, ROCK, { taper: 0.9 }); } else { g.box(0, 0.1, 0, 2.6, 0.2, 1.7, MOSS); g.box(0, 0.55, 0, 1.7, 0.8, 0.8, PALE); g.box(0, 1, 0, 2.1, 0.16, 1.05, PALE); } },
  menhir(g, n) {
    if (n === 8) { g.box(0, 0.42, 0, 1, 0.8, 3.2, ROCK, { rx: 0.05, rz: 0.12, taper: 0.86 }); return; }
    const h = 2.7 + rand(n * 5) * 1.3, w = 0.9 + rand(n * 3) * 0.4; g.box(0, h / 2 - 0.2, 0, w, h, 0.62, { ...ROCK, c: tone(ROCK.c, 0.86 + rand(n) * 0.24) }, { taper: 0.62 + rand(n * 7) * 0.2, rx: (rand(n) - 0.5) * 0.24, rz: (rand(n + 2) - 0.5) * 0.2 }); g.ball(0, 0, 0.1, w * 0.8, 0.2, 0.6, { c: 0x5a6040, t: T.dirt }, { n: 7, rough: 0.4 });
    g.box(w * 0.1, h * 0.55, 0.3, 0.3, 0.05, 0.05, { c: 0xb8b2a6, t: T.rock }, { rz: 0.8 }); g.box(-w * 0.05, h * 0.5, 0.3, 0.05, 0.34, 0.05, { c: 0xb8b2a6, t: T.rock });
  },
  jetty(g, _, p) {
    const y = JETTY.y - ground(p.x, p.z), l = JETTY.z1 - JETTY.z0; for (let i = 0; i < 29; i++) g.box((rand(i) - 0.5) * 0.12, y - 0.05, -l / 2 + (i + 0.5) * (l / 29), 1.95, 0.09, l / 29 - 0.05, { ...FLAT, c: tone(0x86715a, 0.8 + rand(i * 3) * 0.35) });
    for (let i = 0; i < 5; i++) for (const s of [-1, 1]) g.box(s * 0.92, y - 0.7 + (i ? 0 : 0.4), -l / 2 + 0.3 + i * 3.4, 0.17, 2.4 + (i ? 0 : 0.8), 0.17, BEAM); for (const s of [-1, 1]) g.box(s * 0.8, y - 0.17, 0, 0.12, 0.16, l, BEAM); g.mark('lamp', 0.92, y + 1.5, -l / 2 + 0.3, 1); g.box(0.92, y + 1.35, -l / 2 + 0.3, 0.2, 0.28, 0.2, FIRE);
  },
  boat(g) { g.box(0, 0.12, 0, 0.9, 0.1, 2.8, FLAT); for (const s of [-1, 1]) { g.box(s * 0.56, 0.36, 0, 0.09, 0.52, 2.6, FLAT, { rz: -s * 0.32, turn: true }); g.box(s * 0.3, 0.36, 1.62, 0.09, 0.5, 0.95, FLAT, { ry: -s * 0.72, turn: true }); } g.box(0, 0.36, -1.35, 1.1, 0.5, 0.09, FLAT); for (const z of [-0.6, 0.5]) g.box(0, 0.42, z, 1.1, 0.06, 0.26, OLD); g.pole([-0.2, 0.5, -1.2], [0.3, 0.6, 1.4], 0.03, OLD); },
  stake(g, n) { for (let i = -1; i <= 1; i++) { const h = 2.9 + rand(n * 3 + i) * 0.6, P = { c: tone(0x6d5643, 0.82 + rand(n + i * 7) * 0.34), t: T.bark }; g.cyl(i * 0.74, h / 2 - 0.4, 0, 0.2, 0.18, h, 6, P); g.cyl(i * 0.74, h - 0.4 + 0.22, 0, 0.18, 0.02, 0.44, 6, { ...P, c: 0xa88c68 }); } g.box(0, 1.5, -0.2, 2.25, 0.13, 0.1, BEAM); },
  tower(g) {
    for (const a of [-1, 1]) for (const b of [-1, 1]) g.pole([a * 1.35, -0.3, b * 1.35], [a * 1.05, 6.8, b * 1.05], 0.13, BEAM); g.box(0, 4.6, 0, 2.7, 0.14, 2.7, FLAT); for (const [x, z, w, d] of [[0, 1.3, 2.7, 0.1], [0, -1.3, 2.7, 0.1], [1.3, 0, 0.1, 2.7], [-1.3, 0, 0.1, 2.7]]) g.box(x, 5.15, z, w, 0.8, d, FLAT, { turn: true });
    for (const s of [-1, 1]) { g.box(0, 7.2, s * 0.68, 3.1, 0.1, 1.7, { c: 0x6b5444, t: T.shingle }, { rx: s * 0.6 }); g.pole([-1.3, 0.4, s * 1.3], [1.2, 3.8, s * 1.16], 0.06, OLD); g.pole([1.6, 0, s * 0.22], [1.25, 4.6, s * 0.22], 0.045, OLD); } for (let i = 0; i < 9; i++) g.box(1.57 - i * 0.036, 0.4 + i * 0.5, 0, 0.05, 0.05, 0.44, OLD); g.box(0, 6.1, 0, 0.2, 0.3, 0.2, FIRE); g.mark('lamp', 0, 6, 0, 0);
  },
  // ---- The far valley
  cross(g) { // Where Tollmere does its shouting.
    for (let i = 0; i < 3; i++) g.cyl(0, 0.13 + i * 0.26, 0, 1.65 - i * 0.42, 1.65 - i * 0.42, 0.26, 8, { ...PALE, c: tone(PALE.c, 0.84 + i * 0.08) }); g.box(0, 1.1, 0, 0.62, 0.7, 0.62, STONE); g.cyl(0, 2.7, 0, 0.2, 0.15, 2.8, 8, PALE); g.box(0, 4.15, 0, 0.62, 0.26, 0.62, STONE); g.box(0, 4.75, 0, 0.16, 1.1, 0.16, PALE); g.box(0, 4.85, 0, 0.72, 0.16, 0.16, PALE);
  },
  gibbet(g, n) {
    g.box(0, 2.4, 0, 0.24, 5, 0.24, BEAM); g.box(0.8, 4.7, 0, 2, 0.2, 0.2, BEAM); g.box(0.5, 4.2, 0, 0.12, 1.1, 0.12, BEAM, { rz: -0.8 }); g.box(1.6, 4.3, 0, 0.05, 0.7, 0.05, IRON);
    for (const y of [1.95, 2.7, 3.4]) g.cyl(1.6, y, 0, 0.36, 0.36, 0.06, 8, IRON); for (let i = 0; i < 6; i++) { const a = (i / 6) * 6.283; g.pole([1.6 + Math.sin(a) * 0.36, 1.92, Math.cos(a) * 0.36], [1.6 + Math.sin(a) * 0.2, 3.95, Math.cos(a) * 0.2], 0.025, IRON); }
    if (!n) { const B: Paint = { c: 0xc9bfa6 }, R: Paint = { c: 0x5c5148, t: T.cloth }; g.ball(1.62, 3.55, 0.03, 0.14, 0.17, 0.15, B, { n: 7 }); g.box(1.6, 3.02, 0, 0.4, 0.66, 0.24, R, { taper: 0.8 }); for (const s of [-1, 1]) { g.box(1.6 + s * 0.11, 2.35, 0.02, 0.12, 0.75, 0.13, R); g.box(1.6 + s * 0.24, 2.95, 0.05, 0.08, 0.7, 0.08, B, { rz: s * 0.12 }); } }
  },
  arch(g) { // A stone bridge on three legs, along x.
    const y = -ground(ARCH.x, ARCH.z), L = ARCH.reach, W = ARCH.half, up = (x: number) => 0.1 + 1.5 * (1 - (x / L) ** 2), n = 14;
    for (let i = 0; i < n; i++) { const a = -L + (i * 2 * L) / n, b = a + (2 * L) / n, m = (a + b) / 2, h = up(m), t = Math.atan2(up(b) - up(a), b - a); g.box(m, y + h - 0.17, 0, (2 * L) / n + 0.05, 0.34, W * 2 + 0.7, { c: 0x857f78, t: T.cobble }, { rz: t }); for (const s of [-1, 1]) { g.box(m, y + h + 0.42, s * (W + 0.22), (2 * L) / n + 0.05, 0.86, 0.36, { ...STONE, c: tone(STONE.c, 0.92 + rand(i * 3 + s) * 0.16) }, { rz: t }); g.box(m, y + h + 0.9, s * (W + 0.22), (2 * L) / n + 0.06, 0.12, 0.5, PALE, { rz: t }); } }
    for (const x of [-4.6, 4.6]) { g.box(x, y - 0.6, 0, 1.7, 3.2, W * 2 + 0.6, STONE); for (const s of [-1, 1]) g.box(x, y - 0.9, s * (W + 0.5), 1.2, 2.6, 1.2, STONE, { ry: 0.785 }); }
    for (const x of [-9.2, 0, 9.2]) for (const s of [-1, 1]) for (const k of [-1, 1]) g.box(x + k * 2.9, y + up(x) - 0.75, s * (W + 0.1), 1.7, 0.7, 0.34, STONE, { rz: k * -0.62 });
    for (const x of [-1, 1]) for (const s of [-1, 1]) { g.box(x * (L - 0.1), y + 0.75, s * (W + 0.25), 0.8, 2, 0.8, STONE); g.box(x * (L - 0.1), y + 1.85, s * (W + 0.25), 0.95, 0.22, 0.95, PALE); }
    for (const s of [-1, 1]) { g.box(-s * (L - 0.1), y + 2.2, s * (W + 0.25), 0.22, 0.36, 0.22, FIRE); g.mark('lamp', -s * (L - 0.1), y + 2.3, s * (W + 0.25), 0); }
  },
  stook(g, n) { const P: Paint = { c: tone(0xa8926a, 0.86 + rand(n) * 0.2), t: T.straw }; for (let i = 0; i < 5; i++) { const a = (i / 5) * 6.283 + n; g.box(Math.sin(a) * 0.24, 0.55, Math.cos(a) * 0.24, 0.3, 1.15, 0.3, P, { rx: -Math.cos(a) * 0.24, rz: Math.sin(a) * 0.24, ry: a, taper: 0.6 }); } g.cyl(0, 0.82, 0, 0.3, 0.3, 0.1, 7, { c: 0x7a6546, t: T.straw }); g.ball(0, 1.18, 0, 0.36, 0.22, 0.36, P, { n: 7, rough: 0.4 }); },
  rows(g, n, p) { // A bed of cabbages, or of barley.
    const y0 = ground(p.x, p.z); for (let j = 0; j < 4; j++) { const z = -1.65 + j * 1.1; for (let i = 0; i < 6; i++) { const x = -2.3 + i * 0.92, y = ground(p.x + x, p.z + z) - y0; if (n) { for (let k = 0; k < 3; k++) g.box(x - 0.25 + k * 0.28, y + 0.38, z + (rand(i * 7 + k + j) - 0.5) * 0.3, 0.14, 0.8, 0.14, { c: tone(0x9c8a5c, 0.85 + rand(i + k * 5 + j * 11) * 0.3), t: T.straw }, { rx: (rand(i + k) - 0.5) * 0.3, rz: 0.12 }); } else { const s = 0.2 + rand(i * 5 + j) * 0.08; g.ball(x, y + 0.12, z, s, s * 0.8, s, { c: tone(0x7f9a68, 0.85 + rand(i + j * 7) * 0.3), t: T.leaves }, { n: 6, rough: 0.3 }); g.box(x, y + 0.08, z, 0.62, 0.04, 0.2, { c: 0x55734e, t: T.leaves }, { ry: i }); g.box(x, y + 0.09, z, 0.2, 0.04, 0.62, { c: 0x5d7c54, t: T.leaves }, { ry: i }); } } }
  },
  scarecrow(g, n) { const C: Paint = { c: n ? 0x6a5a72 : 0x7a4a3a, t: T.cloth }; g.pole([0, 0, 0], [0.04, 2.1, 0], 0.05, BEAM); g.pole([-0.85, 1.45, 0], [0.85, 1.52, 0], 0.04, BEAM); g.box(0, 1.25, 0, 0.5, 0.75, 0.24, C, { taper: 0.85 }); for (const s of [-1, 1]) { g.box(s * 0.5, 1.4, 0, 0.5, 0.26, 0.18, C); g.box(s * 0.82, 1.4, 0, 0.16, 0.34, 0.1, { c: 0xa8926a, t: T.straw }, { rz: s * 0.3 }); } g.ball(0.03, 1.95, 0, 0.2, 0.22, 0.2, { c: 0xa8926a, t: T.cloth }, { n: 7 }); g.cyl(0.03, 2.1, 0, 0.36, 0.34, 0.05, 9, BEAM); g.cyl(0.03, 2.22, 0, 0.2, 0.15, 0.24, 9, BEAM); },
  reed(g, n, p) {
    const y0 = ground(p.x, p.z); for (let i = 0; i < 5; i++) { const x = (rand(n * 3 + i) - 0.5) * 2.4, z = (rand(n * 5 + i * 2) - 0.5) * 2.4, y = Math.max(WATER, ground(p.x + x, p.z + z)) - y0, h = 1.1 + rand(n + i * 7) * 0.8, l = (rand(n * 7 + i) - 0.5) * 0.24, P: Paint = { c: tone(0x7d8558, 0.8 + rand(n + i) * 0.35), t: T.straw };
      for (let k = 0; k < 4; k++) g.box(x + (rand(i + k * 9 + n) - 0.5) * 0.5, y + h * 0.42, z + (rand(i * 2 + k * 7 + n) - 0.5) * 0.5, 0.05, h * (0.7 + rand(k + i + n) * 0.4), 0.05, P, { rz: l + (k - 1.5) * 0.09, rx: (rand(k + n) - 0.5) * 0.3 }); if (i % 2) g.box(x, y + h, z, 0.1, 0.26, 0.1, { c: 0x5d4030, t: T.bark }, { rz: l }); }
  },
  chest(g) { g.box(0, 0.26, 0, 1.05, 0.52, 0.62, FLAT); g.place(0, 0.52, -0.31, 0, () => g.box(0, 0.32, -0.12, 1.07, 0.62, 0.16, FLAT, { rx: -0.35, turn: true })); for (const x of [-0.44, 0, 0.44]) g.box(x, 0.26, 0, 0.09, 0.55, 0.66, IRON); for (let i = 0; i < 9; i++) g.box((rand(i) - 0.5) * 0.8, 0.54, (rand(i + 4) - 0.5) * 0.44, 0.13, 0.07, 0.11, GOLD, { ry: i }); },
};

export function prop(g: Geo, p: Prop) {
  const high = p.kind === 'bridge' ? 0 : p.kind === 'mine' ? ground(p.x, p.z - 2) : ground(p.x, p.z);
  g.place(p.x, high, p.z, p.turn, () => MAKE[p.kind](g, p.n, p));
}

/** The same cart that stands about in both towns, for one that does not stand about. */
export const wagon = (g: Geo) => MAKE.cart(g, 0, {} as Prop);

/** The plot by the creek: a tent somebody gave up on, the same tent put right, or a cabin. Its door looks along +z. */
export function claim(g: Geo, stage: number) {
  const LOG: Paint = { c: 0x7a5d48, t: T.bark }, W = 4.8, D = 4;
  for (const s of [-1, 1]) { g.box(0, 0, (s * (D - 0.3)) / 2, W, 0.9, 0.3, LOG, { turn: true }); g.box((s * (W - 0.3)) / 2, 0, 0, 0.3, 0.9, D, LOG); }
  if (stage < 2) {
    g.box(0, 0.1, 0, W - 0.5, 0.4, D - 0.5, { c: 0x5a4636, t: T.mud });
    if (stage) { g.place(-0.4, 0.3, 0.1, 0, (q) => MAKE.tent(q, 0, {} as Prop), 1.02); g.box(1.75, 0.65, 0.8, 0.7, 0.7, 0.7, FLAT, { ry: 0.2 }); g.cyl(1.7, 0.7, -0.9, 0.3, 0.3, 0.8, 9, FLAT); }
    else { const C: Paint = { c: 0x8c8674, t: T.cloth }; g.box(-0.3, 0.5, 0, 3.2, 0.08, 2.9, C, { rz: 0.09, rx: 0.08 }); g.box(0.9, 0.72, 0.3, 1.5, 0.07, 2.1, C, { rz: -0.42, ry: 0.4 }); g.pole([-1.8, 0.3, -1.4], [0.6, 1.9, 0.7], 0.06, BEAM); g.pole([1.6, 0.3, 1.2], [-0.9, 0.8, -0.6], 0.05, OLD); }
    return;
  }
  for (let i = 0; i < 8; i++) { const y = 0.5 + i * 0.29, P = { ...LOG, c: tone(LOG.c, 0.86 + rand(i * 3) * 0.26) }; g.box(0, y, -D / 2 + 0.15, W + 0.3, 0.27, 0.27, P, { turn: true }); g.box(-1.62, y, D / 2 - 0.15, 1.86, 0.27, 0.27, P, { turn: true }); if (i > 5) g.box(0, y, D / 2 - 0.15, W + 0.3, 0.27, 0.27, P, { turn: true }); else g.box(i < 2 || i > 4 ? 1.62 : 2.2, y, D / 2 - 0.15, i < 2 || i > 4 ? 1.86 : 0.7, 0.27, 0.27, P, { turn: true }); for (const s of [-1, 1]) g.box(s * (W / 2 - 0.15), y + 0.13, 0, 0.27, 0.27, D + 0.3, P); }
  g.box(0, 1.3, D / 2 - 0.12, 1.2, 1.8, 0.1, { c: 0x5d4034, t: T.beam }); g.box(0.42, 1.25, D / 2, 0.08, 0.16, 0.1, IRON); g.box(1.25, 1.52, D / 2 - 0.12, 1, 0.8, 0.08, { c: 0x2c3a4c, t: T.skin, k: Kind.window }); g.box(1.25, 1.52, D / 2 - 0.02, 0.06, 0.8, 0.08, BEAM); g.box(1.25, 1.52, D / 2 - 0.02, 1, 0.06, 0.08, BEAM);
  for (const s of [-1, 1]) g.box(0, 3.6, s * 1.2, W + 1, 0.16, 3, { c: 0x6b5444, t: T.shingle }, { rx: s * 0.66 });
  for (const s of [-1, 1]) g.convex([[s * 2.2, 2.7, -1.95], [s * 2.2, 2.7, 1.95], [s * 2.2, 4.2, 0], [s * 2.35, 2.7, -1.95], [s * 2.35, 2.7, 1.95], [s * 2.35, 4.2, 0]], [[0, 1, 2], [3, 4, 5], [0, 1, 4, 3], [1, 2, 5, 4], [2, 0, 3, 5]], [0, 0, 0], FLAT);
  g.box(-1.7, 3.4, -1.1, 0.7, 3, 0.7, PALE); g.box(-0.95, 1.9, D / 2 + 0.2, 0.18, 0.26, 0.18, FIRE); g.mark('lamp', -0.95, 1.85, D / 2 + 0.5, 0); g.place(2.95, 0, 0.2, Math.PI / 2, (q) => MAKE.woodpile(q, 1, {} as Prop), 0.7);
}
