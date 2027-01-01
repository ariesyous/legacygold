/** Insides. The shell is flat sheets that only show from within, so the camera can back through a wall and still see the room. Furniture is solid, and throws shadows. */
import type { Building } from '../../sim/town';
import type { Hall, Piece, PieceKind } from '../../sim/halls';
import { WARES } from '../../sim/halls';
import { Geo, Kind, type Paint, rand, tone, type V } from '../geo';
import { T, TILE } from '../textures';

const WOOD: Paint = { c: 0x7a6048, t: T.boards }, FLAT: Paint = { c: 0x7d6349, t: T.planks }, BEAM: Paint = { c: 0x553e30, t: T.beam }, PALE: Paint = { c: 0x8a7258, t: T.beam }, STONE: Paint = { c: 0x7f7c78, t: T.stone }, IRON: Paint = { c: 0x4b4e58, k: Kind.metal }, DARK: Paint = { c: 0x1b1718, t: T.rock };
const FIRE: Paint = { c: 0xff7e36, k: Kind.flame }, LINEN: Paint = { c: 0xc9bfa8, t: T.cloth }, GLASS: Paint = { c: 0xffffff, k: Kind.pane }, CLAY: Paint = { c: 0xa56a4a, t: T.skin }, PEWTER: Paint = { c: 0x8d929c, k: Kind.metal };
const BLANKETS = [0x8a4438, 0x47626c, 0x5f6e4a, 0x7c5a72, 0x86683f], BOOKS = [0x7a3a34, 0x3f5560, 0x5c6446, 0x6e5340, 0x54435c];

interface Style { wall: Paint; low: Paint | null; floor: Paint; over: Paint; frame: boolean }
const plaster = (c: number): Paint => ({ c, t: T.plaster }), P = (wall: Paint, low: Paint | null, floor: Paint, frame = true, over: Paint = { c: 0x5c4736, t: T.planks }): Style => ({ wall, low, floor, over, frame });
const PLANKS: Paint = { c: 0x735a44, t: T.boards }, FLAGS: Paint = { c: 0x77726c, t: T.stone };
const STYLE: Partial<Record<Building['kind'], Style>> = {
  tavern: P(plaster(0xa08a68), { c: 0x6a4c38, t: T.boards }, PLANKS), inn: P(plaster(0xa39272), { c: 0x5d5a48, t: T.boards }, PLANKS), lodging: P(plaster(0x9a9078), null, PLANKS), store: P({ c: 0x84694f, t: T.boards }, null, PLANKS), gunsmith: P({ c: 0x716a64, t: T.stone }, null, PLANKS),
  reeve: P({ c: 0x7a756e, t: T.stone }, null, FLAGS), watch: P({ c: 0x76736f, t: T.stone }, null, FLAGS), chapel: P(plaster(0xa9a08c), STONE, FLAGS), church: P({ c: 0x8a867e, t: T.stone }, null, FLAGS, true), assay: P(plaster(0x94897a), { c: 0x50483e, t: T.boards }, PLANKS), guild: P(plaster(0x9c7f68), { c: 0x5c3f30, t: T.boards }, { c: 0x65493a, t: T.boards }),
  bath: P(plaster(0x8f9c98), STONE, FLAGS), cooper: P({ c: 0x7c634b, t: T.boards }, null, PLANKS), mill: P({ c: 0x857660, t: T.boards }, null, PLANKS), farm: P(plaster(0xa69674), null, { c: 0x84705a, t: T.dirt }), cottage: P(plaster(0xa4937a), null, { c: 0x84705a, t: T.dirt }), town: P(plaster(0xa8987c), { c: 0x6b5340, t: T.boards }, PLANKS),
};
/** Anything that stands against a wall and would cover a window. */
const TALL = new Set<PieceKind>(['shelf', 'hearth', 'rack', 'wardrobe', 'stairs', 'vault', 'bars', 'safe', 'altar', 'ware', 'bench2']);

/** Work on one wall from the inside: u runs along it, y is up, and z comes out into the room. */
function sides(g: Geo, w: number, d: number, f: (long: number, side: number) => void) { for (let s = 0; s < 4; s++) { const a = s * (Math.PI / 2), r = s % 2 ? w / 2 : d / 2; g.place(-Math.sin(a) * r, 0, -Math.cos(a) * r, a, () => f(s % 2 ? d : w, s)); } }
const sheet = (g: Geo, x: number, y: number, z: number, w: number, h: number, p: Paint) => g.card([x, y, z], [-w / 2, 0, 0], [0, h / 2, 0], [0, 0, 1], p, [0, 0, w / TILE, h / TILE]);

/** The floor and the ceiling if `only` is 4, and otherwise one wall with what hangs on it. Side 0 has the door, then left, back and right as you come in. Each is a mesh of its own, so that one you are looking through can be left out. */
export function shell(g: Geo, r: Hall, only: number) {
  const { w, d, h } = r, s = STYLE[r.b.kind] ?? STYLE.cottage!, low = s.low ? 1.05 : 0, holy = r.b.kind === 'chapel' || r.b.kind === 'church';
  if (only === 4) {
    g.card([0, 0, 0], [w / 2, 0, 0], [0, 0, d / 2], [0, 1, 0], s.floor, [0, 0, w / TILE, d / TILE]); g.card([0, h, 0], [-w / 2, 0, 0], [0, 0, d / 2], [0, -1, 0], s.over, [0, 0, w / TILE, d / TILE]);
    const n = Math.max(2, Math.round(d / 2.4)); for (let i = 0; i < n; i++) { const z = -d / 2 + ((i + 0.5) * d) / n; g.box(0, h - 0.12, z, w, 0.24, 0.22, BEAM, { turn: true }); if (holy) for (const e of [-1, 1]) g.box(e * (w / 2 - 0.75), h - 0.85, z, 0.18, 2, 0.18, BEAM, { rz: e * -0.85 }); }
    return;
  }
  sides(g, w, d, (long, side) => {
    if (side !== only) return;
    // Across this wall, from the middle of it, where things stand against it.
    const against = r.pieces.filter((p) => TALL.has(p.kind)).flatMap((p) => { const x = p.u, z = p.v - d / 2, wide = p.turn % 2 ? p.d : p.w, deep = p.turn % 2 ? p.w : p.d; const off = [z + d / 2 - deep / 2, x + w / 2 - wide / 2, d / 2 - z - deep / 2, w / 2 - x - wide / 2][side]; return off > 0.8 ? [] : [[[x, -z, -x, z][side], (side % 2 ? deep : wide) / 2]]; });
    const free = (u: number, half: number) => Math.abs(u) + half < long / 2 - 0.2 && against.every(([a, b]) => Math.abs(a - u) > b + half) && (side !== 0 || Math.abs(u - r.door) > 1.05 + half);
    if (low) { sheet(g, 0, low / 2, 0, long, low, s.low!); g.box(0, low, 0.03, long, 0.1, 0.1, BEAM, { turn: true }); } sheet(g, 0, (h + low) / 2, 0, long, h - low, s.wall);
    if (s.frame) { const k = Math.max(2, Math.round(long / 2.6)); for (let i = 0; i <= k; i++) g.box(-long / 2 + (long * i) / k, h / 2, 0.02, 0.18, h, 0.14, BEAM); g.box(0, h - 0.32, 0.03, long, 0.2, 0.16, BEAM, { turn: true }); }
    g.box(0, 0.07, 0.03, long, 0.14, 0.08, BEAM, { turn: true });
    if (side === 0) { // The way out.
      const u = r.door, c = [0x6a4a34, 0x5a5a48, 0x74483a, 0x4f5a60][r.i % 4]; g.box(u, 1.12, 0.05, 1.5, 2.34, 0.16, BEAM); g.box(u, 1.05, 0.12, 1.12, 2.1, 0.08, { c, t: T.boards }); for (const y of [0.45, 1.65]) g.box(u - 0.12, y, 0.17, 0.8, 0.09, 0.03, IRON); g.box(u + 0.4, 1.05, 0.19, 0.1, 0.12, 0.08, IRON); g.card([u, 0.012, 0.8], [0.75, 0, 0], [0, 0, 0.42], [0, 1, 0], { c: 0x6c5a40, t: T.straw });
    }
    const tall = holy ? 2.6 : 1.05, wide = holy ? 0.8 : 0.85, y = holy ? 2.9 : Math.min(1.75, h - 0.95), spots = Math.max(1, Math.floor(long / 3.1));
    if (side !== 2 || holy) for (let i = 0; i < spots; i++) { const u = spots === 1 ? (side === 0 ? (r.door > 0 ? -1 : 1) * long * 0.24 : 0) : -long / 2 + ((i + 0.5) * long) / spots; if (!free(u, wide / 2 + 0.15)) continue; pane(g, u, y, wide, tall); }
  });
}
function pane(g: Geo, u: number, y: number, w: number, h: number) {
  g.box(u, y, 0.03, w + 0.22, h + 0.22, 0.14, BEAM); g.box(u, y, 0.08, w, h, 0.07, GLASS); g.box(u, y, 0.13, 0.05, h, 0.04, BEAM); for (let k = 1; k < Math.round(h / 0.5); k++) g.box(u, y - h / 2 + (k * h) / Math.round(h / 0.5), 0.13, w, 0.05, 0.04, BEAM);
  g.box(u, y - h / 2 - 0.13, 0.14, w + 0.34, 0.08, 0.3, PALE); g.mark('window', u, y, 0.7);
}

const mug = (g: Geo, x: number, y: number, z: number) => { g.cyl(x, y + 0.08, z, 0.055, 0.06, 0.16, 7, PEWTER); };
const candle = (g: Geo, x: number, y: number, z: number, lit = true) => { g.cyl(x, y + 0.02, z, 0.07, 0.07, 0.04, 7, IRON); g.cyl(x, y + 0.11, z, 0.03, 0.03, 0.16, 6, LINEN); if (lit) { g.box(x, y + 0.24, z, 0.035, 0.09, 0.035, FIRE); g.mark('lamp', x, y + 0.45, z, 1); } };
const barrel = (g: Geo, k: number) => { g.cyl(0, 0.24 * k, 0, 0.33 * k, 0.4 * k, 0.48 * k, 9, WOOD); g.cyl(0, 0.72 * k, 0, 0.4 * k, 0.33 * k, 0.48 * k, 9, WOOD); for (const h of [0.16, 0.48, 0.82]) g.cyl(0, h * k, 0, (h === 0.48 ? 0.415 : 0.375) * k, (h === 0.48 ? 0.415 : 0.375) * k, 0.07 * k, 9, IRON); g.cyl(0, 0.965 * k, 0, 0.3 * k, 0.3 * k, 0.04, 9, FLAT); };
const legs = (g: Geo, w: number, d: number, h: number, t = 0.1) => { for (const x of [-1, 1]) for (const z of [-1, 1]) g.box((x * (w - t * 1.6)) / 2, h / 2, (z * (d - t * 1.6)) / 2, t, h, t, BEAM); };

/** Each piece at the origin, looking along +z, `w` wide and `d` deep. */
const MAKE: Record<PieceKind, (g: Geo, p: Piece, r: Hall) => void> = {
  bar(g, p) { g.box(0, 0.5, 0, p.w, 1, p.d * 0.8, { ...WOOD, c: 0x6a4f3b }); g.box(0, 1.06, 0.02, p.w + 0.14, 0.1, p.d + 0.1, { ...FLAT, c: 0x8d6d4e }); const n = Math.round(p.w / 1.2); for (let i = 0; i <= n; i++) g.box(-p.w / 2 + 0.06 + ((p.w - 0.12) * i) / n, 0.5, p.d * 0.41, 0.12, 1, 0.06, BEAM); mug(g, p.w * 0.3, 1.11, 0.05); mug(g, p.w * 0.36, 1.11, -0.1); candle(g, -p.w * 0.38, 1.11, 0); },
  table(g, p) { legs(g, p.w, p.d, 0.74, 0.14); g.box(0, 0.78, 0, p.w, 0.09, p.d, { ...FLAT, c: 0x86664a }); g.box(0, 0.25, 0, p.w - 0.4, 0.08, 0.1, BEAM, { turn: true }); candle(g, -p.w * 0.22, 0.83, 0); candle(g, p.w * 0.22, 0.83, 0); g.box(0.1, 0.84, 0.1, 0.6, 0.015, 0.42, LINEN, { ry: 0.2 }); g.box(-0.55, 0.86, -0.15, 0.3, 0.07, 0.24, { c: BOOKS[0], t: T.cloth }, { ry: -0.3 }); for (const x of [-1.9, 1.8]) mug(g, x, 0.83, 0.35); },
  round(g, p) { g.cyl(0, 0.36, 0, 0.09, 0.07, 0.72, 7, BEAM); for (let i = 0; i < 3; i++) { const a = i * 2.1 + 0.5; g.pole([0, 0.16, 0], [Math.sin(a) * 0.36, 0.02, Math.cos(a) * 0.36], 0.045, BEAM); } g.cyl(0, 0.76, 0, 0.56, 0.56, 0.08, 12, { ...FLAT, c: 0x8a6a4c }); mug(g, -0.3, 0.8, 0.12); mug(g, 0.28, 0.8, -0.16); if (p.n % 2) g.cyl(0.05, 0.815, 0.24, 0.13, 0.15, 0.03, 9, CLAY); candle(g, 0, 0.8, -0.05); },
  stool(g) { for (let i = 0; i < 3; i++) { const a = i * 2.1; g.pole([Math.sin(a) * 0.1, 0.44, Math.cos(a) * 0.1], [Math.sin(a) * 0.19, 0, Math.cos(a) * 0.19], 0.03, BEAM); } g.cyl(0, 0.46, 0, 0.2, 0.2, 0.06, 9, FLAT); },
  bench(g, p) { for (const x of [-1, 1]) g.box(x * (p.w / 2 - 0.2), 0.21, 0, 0.1, 0.42, p.d * 0.8, BEAM); g.box(0, 0.45, 0, p.w, 0.07, p.d, FLAT); },
  bed(g, p) { const c = BLANKETS[(p.n * 3 + 1) % 5], z = p.d / 2; for (const e of [-1, 1]) for (const x of [-1, 1]) g.box(x * (p.w / 2 - 0.06), e < 0 ? 0.48 : 0.32, e * (z - 0.06), 0.12, e < 0 ? 0.96 : 0.64, 0.12, BEAM); g.box(0, 0.68, -z + 0.06, p.w - 0.1, 0.46, 0.07, WOOD); g.box(0, 0.42, z - 0.06, p.w - 0.1, 0.3, 0.07, WOOD); g.box(0, 0.24, 0, p.w, 0.16, p.d - 0.1, BEAM, { turn: true }); g.box(0, 0.39, 0, p.w - 0.1, 0.18, p.d - 0.16, LINEN); g.box(0, 0.51, -z + 0.36, p.w - 0.34, 0.12, 0.36, { ...LINEN, c: 0xd9d0ba }, { taper: 0.9 }); g.box(0, 0.42, 0.28, p.w - 0.02, 0.18, p.d - 0.8, { c, t: T.cloth }); g.box(0, 0.46, -0.28, p.w, 0.13, 0.16, { c: tone(c, 1.25), t: T.cloth }); },
  chest(g, p) { g.box(0, 0.19, 0, p.w, 0.38, p.d, { ...FLAT, c: 0x6f5138 }); g.cyl(0, 0.38, 0, p.d / 2, p.d / 2, p.w, 10, { ...WOOD, c: 0x7c5b3f }, { rz: Math.PI / 2 }); for (const x of [-0.32, 0.32]) { g.cyl(x, 0.38, 0, p.d / 2 + 0.02, p.d / 2 + 0.02, 0.08, 10, IRON, { rz: Math.PI / 2 }); g.box(x, 0.19, 0, 0.08, 0.39, p.d + 0.04, IRON); } g.box(0, 0.36, p.d / 2 + 0.02, 0.14, 0.17, 0.05, IRON); },
  shelf(g, p, r) {
    const shop = r.b.kind !== 'reeve' && r.b.kind !== 'watch' && r.b.kind !== 'guild' && r.b.kind !== 'assay', tall = Math.min(2.2, r.h - 0.6); for (const x of [-1, 1]) g.box(x * (p.w / 2 - 0.04), tall / 2, 0, 0.08, tall, p.d, BEAM); const n = Math.max(1, Math.round(p.w / 1.8)); for (let i = 1; i < n; i++) g.box(-p.w / 2 + (p.w * i) / n, tall / 2, 0, 0.06, tall, p.d * 0.9, BEAM);
    g.box(0, tall / 2, -p.d / 2 + 0.03, p.w, tall, 0.04, { ...WOOD, c: 0x5c4535 });
    for (let k = 0; k < 4; k++) { const y = 0.1 + (k * (tall - 0.16)) / 3; g.box(0, y, 0, p.w, 0.06, p.d, FLAT); if (k === 3) break; for (let x = -p.w / 2 + 0.22, i = 0; x < p.w / 2 - 0.15; i++) { const e = rand(i * 3.1 + k * 7.7 + r.i), t = y + 0.03; if (e > 0.86) { x += 0.3; continue; } if (shop) { const wide = 0.09 + e * 0.07; if (i % 4 === 3) g.box(x, t + 0.12, 0, 0.24, 0.24, 0.24, { ...FLAT, c: 0x8d7152 }); else g.cyl(x, t + 0.1 + e * 0.08, 0, wide, wide * 0.72, 0.2 + e * 0.16, 7, { ...CLAY, c: [0xa56a4a, 0x6f7a62, 0x8c7c64, 0x5d6a78][(i + k + r.i) % 4] }); x += 0.3; } else if (i % 7 === 5) { g.cyl(x + 0.05, t + 0.06, 0, 0.05, 0.05, 0.28, 6, LINEN, { rx: Math.PI / 2 }); x += 0.17; } else { const q = 0.2 + e * 0.12; g.box(x, t + q / 2, 0.02, 0.06 + e * 0.04, q, 0.24, { c: BOOKS[(i * 3 + k) % 5], t: T.cloth }, { rz: e > 0.7 ? 0.14 : 0 }); x += 0.125; } } }
  },
  hearth(g, p, r) {
    const w = p.w, d = p.d, b = -d / 2; for (const x of [-1, 1]) g.box(x * (w / 2 - 0.17), 0.62, 0, 0.34, 1.24, d, STONE); g.box(0, 0.62, b + 0.06, w - 0.5, 1.24, 0.1, DARK); g.box(0, 1.34, 0.04, w + 0.16, 0.24, d + 0.12, BEAM, { turn: true }); g.box(0, (r.h + 1.46) / 2, b + d * 0.36, w * 0.82, r.h - 1.46, d * 0.72, STONE); g.box(0, 0.04, 0.16, w - 0.2, 0.08, d + 0.32, STONE);
    for (const [x, z, a] of [[-0.1, 0.02, 0.5], [0.12, -0.02, -0.6], [0, 0.1, 1.5]]) g.cyl(x, 0.2, z, 0.075, 0.075, 0.68, 6, { c: 0x4a3428, t: T.bark }, { rz: Math.PI / 2, ry: a }); g.cyl(0, 0.27, 0, 0.3, 0.16, 0.14, 7, FIRE); for (const [x, y] of [[-0.14, 0.42], [0.03, 0.52], [0.17, 0.4]]) g.cyl(x, y, 0, 0.09, 0.01, 0.34, 5, FIRE); g.mark('lamp', 0, 0.75, d / 2 + 0.35, 2);
    g.cyl(-w * 0.3, 1.55, 0.08, 0.07, 0.1, 0.18, 7, CLAY); g.cyl(w * 0.26, 1.52, 0.08, 0.06, 0.06, 0.13, 7, PEWTER); if (r.b.kind !== 'bath') { g.pole([0, 1.2, 0.05], [0, 0.95, 0.05], 0.015, IRON); g.cyl(0, 0.83, 0.05, 0.13, 0.17, 0.2, 8, IRON); }
  },
  barrel: (g) => barrel(g, 0.95), crate(g, p) { const s = p.w * 0.9; g.box(0, s / 2, 0, s, s, s, { ...FLAT, c: 0x92775a }); for (const a of [-1, 1]) for (const b of [-1, 1]) g.box((a * s) / 2, s / 2, (b * s) / 2, 0.1, s + 0.04, 0.1, BEAM); },
  desk(g, p) { for (const x of [-1, 1]) g.box(x * (p.w / 2 - 0.24), 0.38, 0, 0.44, 0.76, p.d - 0.1, { ...WOOD, c: 0x664a38 }); g.box(0, 0.45, p.d / 2 - 0.1, p.w - 0.3, 0.6, 0.05, WOOD); g.box(0, 0.79, 0, p.w + 0.08, 0.07, p.d + 0.06, { ...FLAT, c: 0x866549 }); g.box(0.05, 0.84, -0.08, 0.5, 0.05, 0.34, LINEN); g.box(-0.5, 0.87, 0.06, 0.26, 0.09, 0.2, { c: BOOKS[1], t: T.cloth }, { ry: 0.3 }); candle(g, p.w * 0.4, 0.83, 0.1); },
  altar(g, p) { g.box(0, 0.06, 0.1, p.w + 1.6, 0.12, p.d + 1.1, STONE); g.box(0, 0.55, 0, p.w, 0.9, p.d, STONE); g.box(0, 1.02, 0, p.w + 0.1, 0.06, p.d + 0.1, { ...LINEN, c: 0xd9d0ba }); g.box(0, 0.78, p.d / 2 + 0.04, 0.9, 0.5, 0.03, { c: 0x6a2f34, t: T.cloth }); g.box(0, 1.55, -0.12, 0.11, 1, 0.09, { ...PALE, c: 0xa08458 }); g.box(0, 1.72, -0.12, 0.56, 0.11, 0.09, { ...PALE, c: 0xa08458 }, { turn: true }); candle(g, -0.85, 1.05, 0.1); candle(g, 0.85, 1.05, 0.1); },
  pew(g, p) { g.box(0, 0.46, 0.02, p.w, 0.07, p.d * 0.9, FLAT); g.box(0, 0.72, -p.d / 2 + 0.05, p.w, 0.5, 0.07, WOOD); for (const x of [-1, 1]) g.box(x * (p.w / 2 - 0.04), 0.5, 0, 0.09, 1, p.d, BEAM); },
  candles(g) { g.cyl(0, 0.04, 0, 0.2, 0.2, 0.06, 8, IRON); g.pole([0, 0, 0], [0, 1.3, 0], 0.025, IRON); g.cyl(0, 1.3, 0, 0.24, 0.24, 0.04, 8, IRON); for (let i = 0; i < 4; i++) { const a = i * 1.57; g.cyl(Math.sin(a) * 0.17, 1.42, Math.cos(a) * 0.17, 0.028, 0.028, 0.2, 6, LINEN); g.box(Math.sin(a) * 0.17, 1.57, Math.cos(a) * 0.17, 0.035, 0.09, 0.035, FIRE); } g.mark('lamp', 0, 1.75, 0, 1); },
  tub(g, p) { const r = p.w / 2; for (let i = 0; i < 14; i++) { const a = (i / 14) * 6.283; g.box(Math.sin(a) * (r - 0.06), 0.38, Math.cos(a) * (r - 0.06), 0.42, 0.76, 0.08, { ...WOOD, c: tone(0x86694c, 0.88 + rand(i) * 0.24) }, { ry: a }); } g.cyl(0, 0.54, 0, r - 0.1, r - 0.1, 0.03, 14, { c: 0x7fa0a4, t: T.skin, k: Kind.metal }); for (const [x, z, s] of [[0.3, 0.35, 0.16], [0.45, 0.1, 0.11], [-0.4, 0.4, 0.13], [-0.1, 0.6, 0.1]]) g.ball(x, 0.56, z, s, s * 0.6, s, { c: 0xd8dcd6, t: T.skin }, { n: 6 }); g.box(r - 0.1, 0.8, 0.2, 0.34, 0.05, 0.5, LINEN); },
  rack(g, p, r) { for (const y of [0.9, 1.75]) g.box(0, y, 0, p.w, 0.1, p.d * 0.6, BEAM, { turn: true }); g.box(0, 1.33, -p.d / 2 + 0.02, p.w, 1.3, 0.04, { ...WOOD, c: 0x5c4535 }); const gun = r.b.kind === 'gunsmith', n = Math.floor(p.w / 0.52); for (let i = 0; i < n; i++) { const x = -p.w / 2 + 0.3 + i * 0.52; if (gun || i % 3 === 2) { g.pole([x, 0.85, 0.12], [x, 2.05, 0.12], 0.03, IRON, 6); g.box(x, 0.86, 0.13, 0.07, 0.42, 0.13, { ...BEAM, c: 0x7c5338 }); } else if (i % 3 === 1) { g.pole([x, 0.6, 0.12], [x, 2.1, 0.12], 0.025, PALE); g.box(x, 2.16, 0.12, 0.09, 0.26, 0.03, IRON, { taper: 0.2 }); } else { g.box(x, 1.35, 0.12, 0.07, 0.9, 0.02, PEWTER); g.box(x, 1.84, 0.12, 0.26, 0.05, 0.06, IRON); g.box(x, 1.95, 0.12, 0.05, 0.2, 0.05, BEAM); } } },
  sacks(g, p) { const c: Paint = { c: 0xa08f6c, t: T.cloth }; for (const [x, y, z] of [[-0.3, 0.26, -0.15], [0.32, 0.26, -0.1], [0, 0.26, 0.24], [0.02, 0.62, -0.04]]) { g.ball(x * (p.w / 1.2), y, z, 0.34, 0.28, 0.28, c, { n: 8, rough: 0.16 }); g.cyl(x * (p.w / 1.2), y + 0.27, z, 0.06, 0.11, 0.12, 6, c); } },
  stairs(g, p, r) { const n = 9, run = p.w / n, rise = (r.h - 0.2) / n; for (let i = 0; i < n; i++) { const x = -p.w / 2 + (i + 0.5) * run; g.box(x, ((i + 1) * rise) / 2, 0, run + 0.02, (i + 1) * rise, p.d, { ...WOOD, c: 0x684d3a }); g.box(x, (i + 1) * rise, 0.02, run + 0.08, 0.06, p.d + 0.06, FLAT); if (i % 2 === 0) g.box(x, (i + 1) * rise + 0.45, p.d / 2, 0.06, 0.9, 0.06, PALE); } const a = Math.atan2(rise * (n - 1), run * (n - 1)); g.box(0, (r.h - 0.2) / 2 + rise / 2 + 0.9, p.d / 2, Math.hypot(run * n, rise * n) * 0.94, 0.09, 0.1, BEAM, { rz: a, turn: true }); },
  bars(g, p, r) { const n = Math.round(p.w / 0.2); for (let i = 0; i <= n; i++) g.pole([-p.w / 2 + (p.w * i) / n, 0, 0], [-p.w / 2 + (p.w * i) / n, r.h, 0], 0.025, IRON); for (const y of [0.12, 1.3, 2.4]) g.box(0, y, 0, p.w, 0.08, 0.09, IRON); },
  wardrobe(g, p) { g.box(0, 1, 0, p.w, 1.9, p.d, { ...WOOD, c: 0x6c4d39 }); g.box(0, 1.98, 0.02, p.w + 0.14, 0.12, p.d + 0.1, BEAM, { turn: true }); g.box(0, 1, p.d / 2 + 0.01, 0.05, 1.8, 0.04, BEAM); for (const x of [-1, 1]) { g.box(x * p.w * 0.25, 1.02, p.d / 2 + 0.015, p.w * 0.36, 1.5, 0.03, { ...FLAT, c: 0x7c5b43 }); g.box(x * 0.1, 1.05, p.d / 2 + 0.05, 0.04, 0.12, 0.04, IRON); } },
  millstone(g, p, r) { const s = p.w / 2; g.cyl(0, 0.28, 0, s, s, 0.56, 14, { ...WOOD, c: 0x6a5240 }); g.cyl(0, 0.68, 0, s * 0.86, s * 0.86, 0.24, 14, { c: 0x918c84, t: T.rock }); g.cyl(0, 0.9, 0, s * 0.82, s * 0.82, 0.16, 14, { c: 0xa09a90, t: T.rock }); g.cyl(0, (r.h + 0.9) / 2, 0, 0.14, 0.14, r.h - 0.9, 8, BEAM); g.cyl(0, r.h - 0.75, 0, 0.9, 0.9, 0.14, 12, PALE); for (let i = 0; i < 12; i++) { const a = i * 0.5236; g.box(Math.sin(a) * 0.95, r.h - 0.75, Math.cos(a) * 0.95, 0.1, 0.22, 0.16, BEAM, { ry: a }); } },
  bench2(g, p) { legs(g, p.w, p.d, 0.84, 0.14); g.box(0, 0.88, 0, p.w, 0.1, p.d, { ...FLAT, c: 0x8c6d4e }); g.box(0, 0.3, 0, p.w - 0.2, 0.06, p.d - 0.2, FLAT); g.box(-p.w * 0.3, 1, 0.05, 0.2, 0.16, 0.26, IRON); g.box(0.15, 0.96, 0.1, 0.5, 0.05, 0.06, PALE, { ry: 0.4 }); g.box(0.38, 0.97, 0.02, 0.1, 0.1, 0.16, IRON, { ry: 0.4 }); g.box(0, 1.6, -p.d / 2 + 0.04, p.w, 0.5, 0.05, WOOD); for (let i = 0; i < 5; i++) { g.box(-p.w * 0.36 + i * p.w * 0.18, 1.58, -p.d / 2 + 0.1, 0.05, 0.36, 0.04, PALE); g.box(-p.w * 0.36 + i * p.w * 0.18, 1.72 - (i % 2) * 0.24, -p.d / 2 + 0.11, i % 2 ? 0.07 : 0.2, 0.1, 0.05, IRON); } },
  rug(g, p) { const c = [0x7a3c34, 0x3f5864, 0x5c6344, 0x6e4a5e][Math.round(p.w * 7 + p.v) % 4]; g.box(0, 0.012, 0, p.w, 0.024, p.d, { c: tone(c, 0.72), t: T.cloth }); g.box(0, 0.018, 0, p.w - 0.3, 0.028, p.d - 0.3, { c, t: T.cloth }); g.box(0, 0.022, 0, p.w - 0.7, 0.032, p.d - 0.7, { c: tone(c, 1.3), t: T.cloth }); },
  lamp(g, _p, r) { const y = Math.min(r.h - 0.55, 2.75); g.pole([0, y, 0], [0, r.h, 0], 0.018, IRON); g.cyl(0, y, 0, 0.44, 0.44, 0.06, 12, PALE); for (let i = 0; i < 6; i++) { const a = i * 1.047, q: V = [Math.sin(a) * 0.4, y, Math.cos(a) * 0.4]; g.cyl(q[0], y + 0.1, q[2], 0.03, 0.03, 0.16, 5, LINEN); g.box(q[0], y + 0.22, q[2], 0.04, 0.09, 0.04, FIRE); } g.mark('lamp', 0, y - 0.25, 0, 0); },
  safe(g, p) { g.box(0, 0.55, 0, p.w, 1.1, p.d, { c: 0x3f424c, t: T.skin, k: Kind.metal }); for (const y of [0.1, 0.55, 1]) g.box(0, y, 0.01, p.w + 0.04, 0.08, p.d + 0.03, IRON); g.cyl(0.18, 0.72, p.d / 2 + 0.03, 0.08, 0.08, 0.05, 9, PEWTER, { rx: Math.PI / 2 }); },
  vault(g, p) { g.box(0, 1.2, 0.05, p.w + 0.4, 2.5, 0.2, STONE); g.box(0, 1.12, 0.14, p.w, 2.2, 0.12, { c: 0x454852, t: T.skin, k: Kind.metal }); for (let i = 0; i < 4; i++) { g.box(0, 0.3 + i * 0.56, 0.21, p.w, 0.1, 0.04, IRON); for (const x of [-0.6, -0.2, 0.2, 0.6]) g.ball(x, 0.3 + i * 0.56, 0.24, 0.035, 0.035, 0.03, PEWTER, { n: 6 }); } g.cyl(0, 1.14, 0.24, 0.2, 0.2, 0.06, 10, PEWTER, { rx: Math.PI / 2 }); },
  ware(g, p) {
    const z = -p.d / 2; g.box(0, 0.98, 0, p.w, 0.06, p.d, FLAT); for (const x of [-0.3, 0.3]) g.box(x, 0.8, z + 0.14, 0.06, 0.4, 0.06, BEAM, { rx: -0.7 }); g.box(0, 1.5, z + 0.03, p.w, 0.95, 0.04, { ...WOOD, c: 0x5c4535 });
    switch (WARES[p.n]) {
      case 'lantern': for (const x of [-0.18, 0.2]) { g.box(x, 1.17, 0, 0.17, 0.24, 0.17, FIRE); for (const y of [1.03, 1.31]) g.box(x, y, 0, 0.23, 0.05, 0.23, IRON); } g.mark('lamp', 0, 1.35, 0.3, 1); break;
      case 'quiver': g.cyl(0, 1.5, z + 0.16, 0.1, 0.13, 0.66, 8, { c: 0x744a34, t: T.cloth }, { rz: 0.25 }); for (let i = 0; i < 5; i++) g.box(-0.16 + i * 0.045, 1.92, z + 0.14 + (i % 2) * 0.05, 0.05, 0.16, 0.03, { c: [0xd8ccb0, 0xa8483a][i % 2], t: T.cloth }, { rz: 0.25 }); break;
      case 'arrows': for (let t = 0; t < 2; t++) for (let i = 0; i < 5; i++) { const x = -0.26 + t * 0.34 + (i % 3) * 0.07, y = 1.04 + Math.floor(i / 3) * 0.06; g.pole([x, y, -0.22], [x, y, 0.2], 0.018, PALE); g.box(x, y, 0.16, 0.05, 0.05, 0.12, { c: t ? 0xa8483a : 0xd8ccb0, t: T.cloth }); } break;
      case 'shot': for (const x of [-0.2, 0.12]) { g.box(x, 1.06, 0, 0.26, 0.1, 0.26, WOOD); for (let i = 0; i < 9; i++) g.ball(x - 0.08 + (i % 3) * 0.08, 1.13, -0.08 + Math.floor(i / 3) * 0.08, 0.035, 0.035, 0.035, IRON, { n: 5 }); } g.cyl(0.32, 1.1, 0.02, 0.05, 0.03, 0.22, 7, CLAY); break;
      case 'pouch': for (const x of [-0.18, 0.2]) { g.ball(x, 1.14, 0, 0.15, 0.13, 0.1, { c: 0x744a34, t: T.cloth }, { n: 8 }); g.box(x, 1.2, 0.08, 0.2, 0.09, 0.05, { c: 0x5a3828, t: T.cloth }); } break;
      case 'lock': for (const x of [-0.2, 0.16]) { g.box(x, 1.06, 0, 0.28, 0.05, 0.14, PEWTER); g.cyl(x + 0.05, 1.12, 0, 0.06, 0.06, 0.06, 8, IRON, { rx: Math.PI / 2 }); g.box(x - 0.08, 1.14, 0, 0.05, 0.13, 0.04, IRON, { rz: 0.4 }); } break;
      default:
    }
  },
};

/** Everything standing in a room, and everything hung up in it. */
export function furnishings(g: Geo, r: Hall) { for (const p of r.pieces) g.place(p.u, 0, p.v - r.d / 2, [Math.PI, Math.PI / 2, 0, -Math.PI / 2][p.turn], () => MAKE[p.kind](g, p, r)); }
