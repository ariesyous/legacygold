/** Houses, built along the front (x), back from it (z), with the front door at +z and the floor at 0. */
import type { Building } from '../../sim/town';
import { doorU } from '../../sim/town';
import { TOWERS, WALL } from '../../sim/east';
import { type Geo, Kind, type Paint, rand, tone } from '../geo';
import { T } from '../textures';

const BEAM: Paint = { c: 0x4a3528, t: T.beam }, PALE: Paint = { c: 0x8a7258, t: T.beam }, STONE: Paint = { c: 0x7f7c78, t: T.stone }, IRON: Paint = { c: 0x4b4e58, k: Kind.metal };
const THATCH = 0x94825a, SLATE = 0x545a68, WOODROOF = 0x6b5444, TILE = 0x8a4a36;
const GLASS: Paint = { c: 0x2c3a4c, t: T.skin, k: Kind.window };

interface Plan { wall: Paint; roof: Paint; rise: number; ridge: 'x' | 'z'; floors: number; low: Paint; frame: Paint | null; jetty: number; porch: boolean; chimney: number[]; door: number; trim: number }

/** Work on one wall at a time: u runs along it, y is up, and z sticks out from it. */
function walls(g: Geo, w: number, d: number, f: (g: Geo, long: number, side: number) => void) {
  for (let s = 0; s < 4; s++) { const a = (s * Math.PI) / 2, r = s % 2 ? w / 2 : d / 2; g.place(Math.sin(a) * r, 0, Math.cos(a) * r, a, () => f(g, s % 2 ? d : w, s)); }
}

export function window_(g: Geo, u: number, y: number, w = 0.8, h = 1, shutter: number | null = 0x5d6a58) {
  g.box(u, y, 0.02, w + 0.2, h + 0.2, 0.12, BEAM);
  // Panes are only lit when somebody is in, which the shader decides from where they are.
  g.box(u, y, 0.07, w, h, 0.06, GLASS);
  g.box(u, y, 0.11, 0.06, h, 0.05, BEAM); g.box(u, y, 0.11, w, 0.06, 0.05, BEAM);
  g.box(u, y - h / 2 - 0.12, 0.12, w + 0.36, 0.1, 0.28, PALE);
  if (shutter !== null) for (const s of [-1, 1]) g.box(u + s * (w * 0.75 + 0.14), y, 0.08, w / 2, h + 0.1, 0.07, { c: shutter, t: T.boards });
}
function door(g: Geo, u: number, c: number, w = 1.15, h = 2.15) {
  g.box(u, h / 2 + 0.2, 0.03, w + 0.36, h + 0.3, 0.16, BEAM); g.box(u, h / 2 + 0.16, 0.1, w, h, 0.1, { c, t: T.boards });
  for (const y of [0.6, 1.75]) g.box(u - 0.1, y, 0.17, w * 0.7, 0.09, 0.03, IRON);
  g.box(u + w * 0.34, 1.15, 0.19, 0.1, 0.12, 0.08, IRON); g.box(u, 0.09, 0.5, w + 0.7, 0.18, 0.8, STONE);
}
/** Posts, rails and corner braces, on the wall being worked on. */
function timbers(g: Geo, long: number, y: number, h: number, p: Paint, seed: number) {
  const n = Math.max(2, Math.round(long / 1.9)), t = 0.2;
  for (let i = 0; i <= n; i++) g.box(-long / 2 + (long * i) / n, y + h / 2, 0.02, t, h, 0.12, p);
  g.box(0, y + 0.1, 0.03, long + 0.1, 0.22, 0.14, p, { turn: true }); g.box(0, y + h - 0.1, 0.03, long + 0.1, 0.22, 0.14, p, { turn: true });
  const span = long / n, lean = Math.atan2(span, h);
  for (const s of [-1, 1]) if (rand(seed + s) > 0.25) g.box(s * (long / 2 - span / 2), y + h / 2, 0.01, 0.16, Math.hypot(span, h) * 0.94, 0.09, p, { rz: s * lean });
}

/** Two slopes and the triangles under them. The ridge runs along x. */
function gable(g: Geo, w: number, d: number, y: number, rise: number, roof: Paint, wall: Paint, over = 0.55, frame: Paint | null = BEAM) {
  const run = d / 2 + over, slope = Math.atan2(rise, d / 2), drop = over * Math.tan(slope), len = Math.hypot(run, rise + drop), thick = roof.t === T.thatch ? 0.42 : 0.16;
  for (const s of [-1, 1]) {
    g.box(0, y + (rise - drop) / 2 + thick * 0.45, (s * run) / 2, w + over * 1.6, thick, len, roof, { rx: s * slope });
    if (frame) for (const e of [-1, 1]) g.box(e * (w / 2 + over * 0.8), y + (rise - drop) / 2 + thick * 0.2, (s * run) / 2, 0.12, thick + 0.16, len + 0.1, frame, { rx: s * slope });
  }
  g.box(0, y + rise + thick * 0.75, 0, w + over * 1.7, thick * 0.9, roof.t === T.thatch ? 0.7 : 0.4, { ...roof, c: tone(roof.c, 0.8) });
  const t = 0.12;
  for (const e of [-1, 1]) {
    const x = e * (w / 2 - t / 2);
    g.convex([[-t / 2, 0, -d / 2], [-t / 2, 0, d / 2], [-t / 2, rise, 0], [t / 2, 0, -d / 2], [t / 2, 0, d / 2], [t / 2, rise, 0]], [[0, 1, 2], [3, 4, 5], [0, 1, 4, 3], [1, 2, 5, 4], [2, 0, 3, 5]], [x, y, 0], wall);
    if (frame && rise > 1.6) { g.box(e * (w / 2 + 0.02), y + rise * 0.45, 0, 0.1, rise * 0.9, 0.18, frame); g.box(e * (w / 2 + 0.02), y + rise * 0.42, 0, 0.1, 0.18, d * 0.56, frame, { turn: true }); }
  }
}

function chimney(g: Geo, x: number, z: number, top: number, n: number) {
  g.box(x, top / 2, z, 0.95, top, 0.95, STONE); g.box(x, top + 0.08, z, 1.15, 0.22, 1.15, { ...STONE, c: 0x6a6764 }); g.box(x, top + 0.32, z, 0.5, 0.35, 0.5, { c: 0x7a4a3a });
  g.mark('smoke', x, top + 0.5, z, n);
}
/** A boardwalk with posts and a lean-to roof, which is the one frontier thing every shop here copies. */
function porch(g: Geo, w: number, d: number, deep: number, roof: Paint) {
  const z = d / 2 + deep / 2;
  g.box(0, 0.12, z, w + 0.2, 0.24, deep, { c: 0x86715a, t: T.boards });
  const n = Math.max(2, Math.round(w / 3.2));
  for (let i = 0; i <= n; i++) { const x = -w / 2 + 0.15 + ((w - 0.3) * i) / n; g.box(x, 1.45, d / 2 + deep - 0.15, 0.17, 2.6, 0.17, PALE); if (i < n) g.box(x + 0.35, 2.55, d / 2 + deep - 0.15, 0.1, 0.8, 0.1, PALE, { rz: -0.8 }); if (i > 0) g.box(x - 0.35, 2.55, d / 2 + deep - 0.15, 0.1, 0.8, 0.1, PALE, { rz: 0.8 }); }
  g.box(0, 2.98, z, w + 0.6, 0.12, deep + 0.75, roof, { rx: 0.2 });
}
/** A board hung over the street, with a picture on it for those who cannot read. */
function sign(g: Geo, x: number, y: number, z: number, what: string) {
  g.box(x, y + 0.62, z + 0.6, 0.1, 0.1, 1.4, BEAM); g.box(x, y, z + 0.75, 0.1, 0.9, 1.05, { c: 0x6e4a30, t: T.boards });
  for (const s of [-1, 1]) g.place(x + s * 0.06, y, z + 0.75, 0, () => {
    const W: Paint = { c: 0xd8cba8 }, G: Paint = { c: 0xf2b41e, k: Kind.gold }, R: Paint = { c: 0xa8402e }, K: Paint = { c: 0x26242c };
    const b = (y0: number, z0: number, h: number, d: number, p: Paint, rx = 0) => g.box(0, y0, z0, 0.05, h, d, p, { rx });
    if (what === 'tavern') { b(0.1, 0, 0.5, 0.06, W); b(0.28, 0, 0.06, 0.7, W); b(0, -0.3, 0.12, 0.26, G); b(0, 0.3, 0.12, 0.26, W); b(-0.2, 0, 0.08, 0.36, W); }
    else if (what === 'assay') { b(0, 0, 0.44, 0.44, G, 0.785); b(0, 0, 0.2, 0.2, K, 0.785); }
    else if (what === 'store') { b(0, 0, 0.72, 0.08, W, 0.7); b(0.2, 0.18, 0.1, 0.6, K, 0.7); }
    else if (what === 'bath') { b(-0.12, 0, 0.3, 0.6, W); for (const q of [-0.18, 0, 0.18]) b(0.22, q, 0.2, 0.07, W); }
    else if (what === 'inn') { g.box(0, -0.05, -0.05, 0.05, 0.34, 0.5, W, { rx: 0.2 }); b(0.2, 0.22, 0.42, 0.1, W); b(0.38, 0.3, 0.1, 0.2, W); b(0.37, 0.42, 0.07, 0.1, R); b(-0.3, 0, 0.18, 0.06, R); }
    else if (what === 'gunsmith') { b(0.08, 0.08, 0.1, 0.66, K, 0.1); b(-0.08, -0.26, 0.3, 0.14, R, 0.5); b(0.2, -0.14, 0.12, 0.06, K); }
    else if (what === 'town') { b(0, 0, 0.3, 0.62, W); for (const q of [-0.16, 0, 0.16]) b(0.08, q, 0.2, 0.05, K, 0.4); }
    else if (what === 'lodging') { b(-0.1, 0, 0.12, 0.76, W); b(0.05, -0.32, 0.36, 0.08, W); b(0.04, -0.14, 0.14, 0.24, R); }
    else { b(0, 0, 0.62, 0.34, W); b(0.12, 0, 0.08, 0.36, K); b(-0.14, 0, 0.08, 0.36, K); }
  });
}
const lantern = (g: Geo, x: number, y: number, z: number) => { g.box(x, y + 0.24, z, 0.24, 0.08, 0.24, IRON); g.box(x, y, z, 0.18, 0.34, 0.18, { c: 0xff7e36, k: Kind.flame }); g.box(x, y - 0.2, z, 0.22, 0.06, 0.22, IRON); g.mark('lamp', x, y, z + 0.2, 1); };

const PLASTER = [0xc2b194, 0xb5a78f, 0xc4ad88, 0xa99c8a, 0xb8a08a];

function planFor(b: Building, i: number): Plan {
  const pl: Paint = { c: PLASTER[i % PLASTER.length], t: T.plaster }, wood: Paint = { c: [0x7d6550, 0x6f5d50, 0x8a6a4c][i % 3], t: T.boards };
  const base: Plan = { wall: pl, low: pl, roof: { c: THATCH, t: T.thatch }, rise: b.d * 0.52, ridge: 'x', floors: 1, frame: BEAM, jetty: 0, porch: false, chimney: [b.w / 2 - 1.2, -b.d / 5], door: doorU(b, i), trim: 0x5d6a58 };
  const grey = [0x918b84, 0x88837b, 0x99907f][i % 3], ashlar = { wall: { c: grey, t: T.stone } as Paint, low: { c: tone(grey, 0.95), t: T.stone } as Paint, frame: null, roof: { c: SLATE, t: T.shingle } as Paint };
  switch (b.kind) {
    case 'tavern': return { ...base, floors: 2, jetty: 0.55, roof: { c: TILE, t: T.shingle }, rise: 4.6, porch: true, chimney: [b.w / 2 - 1.4, -1.5, -b.w / 2 + 1.6, 1], door: doorU(b, i), trim: 0x7a3b2c, low: { c: 0x8b8378, t: T.stone } };
    case 'reeve': return { ...base, floors: 2, wall: { c: 0x8d8a86, t: T.stone }, low: { c: 0x858280, t: T.stone }, frame: null, roof: { c: SLATE, t: T.shingle }, rise: 4, door: doorU(b, i), trim: 0x33435c };
    case 'assay': return { ...base, floors: 1, wall: { c: 0x989189, t: T.stone }, low: { c: 0x989189, t: T.stone }, frame: null, roof: { c: SLATE, t: T.shingle }, rise: 3.4, ridge: 'z', trim: 0x33435c };
    case 'store': return { ...base, floors: 2, ridge: 'z', rise: 3.9, roof: { c: WOODROOF, t: T.shingle }, wall: wood, low: wood, porch: true, door: doorU(b, i), trim: 0x3f5f5a };
    case 'lodging': return { ...base, floors: 2, jetty: 0.5, ridge: 'x', rise: 4.2, roof: { c: 0x7d5140, t: T.shingle }, porch: true, door: doorU(b, i), trim: 0x57506c };
    case 'bath': return { ...base, ridge: 'z', rise: 3, roof: { c: WOODROOF, t: T.shingle }, wall: wood, low: wood, frame: PALE, trim: 0x48707a, chimney: [2, -2, -2, -2] };
    case 'cooper': return { ...base, floors: 1, ridge: 'x', rise: 3.8, roof: { c: WOODROOF, t: T.shingle }, wall: wood, low: wood, porch: true, door: doorU(b, i), trim: 0x6a4a34 };
    // Tollmere builds in stone, because it has been burned down twice.
    case 'guild': return { ...base, ...ashlar, floors: 2, rise: 5.6, chimney: [b.w / 2 - 1.4, -2, -b.w / 2 + 1.4, -2], trim: 0x6a2f3a };
    case 'inn': return { ...base, floors: 2, jetty: 0.5, low: { c: 0x8b8378, t: T.stone }, wall: { c: 0xbfae93, t: T.plaster }, roof: { c: 0x6b4a40, t: T.shingle }, rise: 4.6, door: doorU(b, i), trim: 0x3e5a4a };
    case 'gunsmith': return { ...base, ...ashlar, floors: 2, ridge: 'z', rise: 3.8, roof: { c: 0x5c5048, t: T.shingle }, door: doorU(b, i), trim: 0x54342c };
    case 'watch': return { ...base, ...ashlar, floors: 2, wall: { c: 0x7c7a78, t: T.stone }, low: { c: 0x74716f, t: T.stone }, rise: 3.4, trim: 0x33435c };
    case 'town': { const top = i % 3 === 0; return { ...base, ...ashlar, floors: 2, jetty: top ? 0 : 0.4, wall: top ? { c: [0x96908a, 0x8d877e, 0xa09684][i % 3 ? 1 : (i >> 1) % 3], t: T.stone } : pl, frame: top ? null : BEAM, ridge: i % 2 ? 'x' : 'z', rise: 3.6 + (i % 3) * 0.5, roof: { c: [SLATE, 0x6b4a40, 0x59606a, 0x75503f][i % 4], t: T.shingle }, door: doorU(b, i), trim: [0x5d6a58, 0x6a2f3a, 0x33435c, 0x57506c][(i * 3) % 4] }; }
    case 'farm': return { ...base, low: { c: 0x8d877e, t: T.stone }, wall: { c: 0x8d877e, t: T.stone }, frame: null, rise: 3.8, door: doorU(b, i), trim: 0x4c5b70 };
    default: return { ...base, ridge: i % 3 ? 'x' : 'z', rise: 2.9, trim: [0x5d6a58, 0x6d4a3a, 0x4c5b70][i % 3] };
  }
}

function house(g: Geo, b: Building, i: number) {
  const q = planFor(b, i), h1 = 2.9, h2 = 2.7, { w, d } = b, top = 0.35 + h1 + (q.floors > 1 ? h2 : 0);
  g.box(0, 0.05, 0, w + 0.2, 0.8, d + 0.2, STONE);
  g.box(0, 0.35 + h1 / 2, 0, w, h1, d, q.low);
  const shop = q.porch || ['assay', 'bath', 'inn', 'gunsmith'].includes(b.kind) || (b.kind === 'town' && !!b.name);
  walls(g, w, d, (_, long, side) => {
    if (q.frame && q.low.t !== T.stone) timbers(g, long, 0.35, h1, q.frame, i * 9 + side);
    const n = Math.max(1, Math.floor(long / 3.1));
    for (let k = 0; k < n; k++) {
      const u = -long / 2 + (long * (k + 0.5)) / n;
      if (side === 0 && Math.abs(u - q.door) < 1.5) continue;
      if (side === 2 && k % 2) continue;
      window_(g, u, 1.95, shop && side === 0 ? 1.25 : 0.75, shop && side === 0 ? 1.15 : 0.95, shop && side === 0 ? null : q.trim);
    }
    if (side === 0) { door(g, q.door, q.trim); if (q.porch || shop) lantern(g, q.door + 1.1, 2.3, 0.25); }
  });
  if (q.floors > 1) {
    const j = q.jetty, y = 0.35 + h1, dd = d + j;
    g.place(0, 0, j / 2, 0, () => {
      g.box(0, y + h2 / 2, 0, w + j * 0.4, h2, dd, q.wall);
      if (j) for (let k = 0; k <= Math.round(w / 1.2); k++) g.box(-w / 2 + (w * k) / Math.round(w / 1.2), y + 0.02, dd / 2 - 0.2, 0.18, 0.24, 0.7, BEAM);
      walls(g, w + j * 0.4, dd, (_, long, side) => {
        if (q.frame) timbers(g, long, y, h2, q.frame, i * 11 + side + 5);
        const n = Math.max(1, Math.floor(long / 2.9));
        for (let k = 0; k < n; k++) window_(g, -long / 2 + (long * (k + 0.5)) / n, y + 1.4, 0.75, 1, side === 0 ? q.trim : null);
      });
    });
  }
  const deep = d + (q.floors > 1 ? q.jetty : 0), wide = w + (q.floors > 1 ? q.jetty * 0.4 : 0);
  g.place(0, 0, q.floors > 1 ? q.jetty / 2 : 0, 0, () => {
    if (q.ridge === 'x') gable(g, wide, deep, top, q.rise, q.roof, q.wall, 0.6, q.frame ?? PALE);
    else g.place(0, 0, 0, Math.PI / 2, () => gable(g, deep, wide, top, q.rise, q.roof, q.wall, 0.6, q.frame ?? PALE));
    if (b.kind === 'tavern' || b.kind === 'lodging') for (const x of b.kind === 'tavern' ? [-5, 0, 5] : [-3, 3]) dormer(g, x, top + 0.9, deep / 2 - 1.1, q);
    if (q.ridge === 'z') g.place(0, 0, deep / 2, 0, () => window_(g, 0, top + q.rise * 0.36, 0.7, 0.9, null));
  });
  for (let k = 0; k < q.chimney.length; k += 2) chimney(g, q.chimney[k], q.chimney[k + 1], top + q.rise + 0.5, i + k);
  if (q.porch) porch(g, w, d, 2.1, { ...q.roof, c: tone(q.roof.c, 0.92) });
  if (b.kind === 'guild') { // A clock with one hand, and an arcade to argue under.
    g.box(0, top + q.rise + 1.2, 0, 2.4, 3.4, 2.4, q.wall); for (let s = 0; s < 4; s++) g.place(0, 0, 0, (s * Math.PI) / 2, () => { g.cyl(0, top + q.rise + 1.7, 1.22, 0.8, 0.8, 0.1, 10, { c: 0xcabfa4 }, { rx: Math.PI / 2 }); g.box(0.1, top + q.rise + 1.95, 1.3, 0.1, 0.62, 0.06, IRON, { rz: -0.4 }); });
    g.convex([[-1.5, 0, -1.5], [1.5, 0, -1.5], [1.5, 0, 1.5], [-1.5, 0, 1.5], [0, 3, 0]], [[0, 1, 2, 3], [0, 1, 4], [1, 2, 4], [2, 3, 4], [3, 0, 4]], [0, top + q.rise + 2.9, 0], q.roof);
    for (const s of [-1, 1]) for (const x of [2.4, 5.6]) { g.box(s * x, 1.9, d / 2 + 0.3, 0.6, 3.6, 0.5, STONE); g.box(s * x, 3.75, d / 2 + 0.3, 0.84, 0.24, 0.7, PALE); g.box(s * (x + 0.2), 4.7, d / 2 + 0.12, 1, 1.8, 0.05, { c: 0x6a2f3a, t: T.cloth }); }
    for (const s of [-1, 1]) lantern(g, s * 1.3, 2.4, d / 2 + 0.25);
  }
  if (b.kind === 'reeve' || b.kind === 'watch') { // Faces the law would like to see again.
    const z = d / 2 + 0.08; g.box(2.1, 1.75, z, 1.7, 1.25, 0.08, { c: 0x6d5440, t: T.beam });
    for (const [x, y, a, s] of [[1.65, 1.8, 0.05, 1], [2.25, 1.72, -0.06, 1.15], [2.72, 1.86, 0.09, 0.8]]) { g.box(x, y, z + 0.06, 0.42 * s, 0.6 * s, 0.02, { c: 0xd8caa6, t: T.cloth }, { rz: a }); g.box(x, y + 0.05, z + 0.075, 0.2 * s, 0.22 * s, 0.02, { c: 0x4a3428, t: T.skin }, { rz: a }); g.box(x, y + 0.17 * s + 0.03, z + 0.08, 0.3 * s, 0.05, 0.02, { c: 0x2a1b19, t: T.skin }, { rz: a }); g.box(x + 0.1, y - 0.2 * s, z + 0.08, 0.08, 0.08, 0.02, { c: 0xa8282a, t: T.skin }); }
  }
  if (b.kind === 'watch') { for (const x of [-3.6, -2.4]) for (let k = 0; k < 4; k++) g.box(x - 0.3 + k * 0.2, 1.95, d / 2 + 0.2, 0.06, 1.05, 0.06, IRON); lantern(g, 1.1, 2.4, d / 2 + 0.25); }
  if (shop) sign(g, w / 2 - 1.1, q.porch ? 3.9 : 3.2, d / 2 + (q.floors > 1 ? q.jetty : 0), b.kind);
}
function dormer(g: Geo, x: number, y: number, z: number, q: Plan) {
  g.box(x, y + 0.6, z - 0.5, 1.5, 1.5, 2, q.wall); g.place(x, 0, z + 0.5, 0, () => window_(g, 0, y + 0.65, 0.7, 0.8, null));
  g.place(x, 0, z - 0.6, Math.PI / 2, () => gable(g, 2.2, 1.5, y + 1.3, 0.85, q.roof, q.wall, 0.25, BEAM));
}

function chapel(g: Geo, b: Building) {
  const { w, d } = b, wall: Paint = { c: 0x96918c, t: T.stone }, roof: Paint = { c: SLATE, t: T.shingle }, body = d - 4.5;
  g.box(0, 0.1, 0, w + 0.4, 0.9, d + 0.4, STONE);
  g.box(0, 2.6, -2.25, w, 5.2, body, wall);
  g.place(0, 0, -2.25, Math.PI / 2, () => gable(g, body, w, 5.2, 4.6, roof, wall, 0.45, PALE));
  // Tower over the door.
  g.box(0, 5.2, d / 2 - 2.25, 4.6, 10.4, 4.5, wall);
  for (const y of [3.6, 7.2, 10.2]) g.box(0, y, d / 2 - 2.25, 4.9, 0.28, 4.8, { ...STONE, c: 0x74706c });
  g.place(0, 0, d / 2 - 2.25, 0, () => walls(g, 4.6, 4.5, (_, __, s) => { g.box(0, 8.7, 0.02, 1.2, 1.9, 0.1, { c: 0x1d1c26 }); g.box(0, 8.4, 0.07, 1.4, 0.1, 0.1, STONE); if (s % 2) window_(g, 0, 5.2, 0.5, 1.5, null); }));
  g.convex([[-2.7, 0, -2.6], [2.7, 0, -2.6], [2.7, 0, 2.6], [-2.7, 0, 2.6], [0, 6.2, 0]], [[0, 1, 2, 3], [0, 1, 4], [1, 2, 4], [2, 3, 4], [3, 0, 4]], [0, 10.4, d / 2 - 2.25], roof);
  // A pick crossed with a staff: Saint Ore's own sign.
  g.box(0, 17.2, d / 2 - 2.25, 0.12, 1.5, 0.12, IRON); g.box(0, 17.4, d / 2 - 2.25, 0.95, 0.12, 0.12, IRON);
  g.place(0, 0, d / 2, 0, () => { door(g, 0, 0x5a3a2c, 1.6, 2.6); g.cyl(0, 6, 0.05, 0.8, 0.8, 0.14, 10, { c: 0x2c3a4c, t: T.skin, k: Kind.window }, { rx: Math.PI / 2 }); lantern(g, 1.6, 2.6, 0.25); });
  for (const s of [-1, 1]) for (let k = 0; k < 3; k++) {
    g.place(s * (w / 2), 0, -2.25 + (k - 1) * 3.2, (s * Math.PI) / 2, () => { window_(g, 0, 2.9, 0.7, 2.2, null); });
    g.box(s * (w / 2 + 0.3), 1.9, -2.25 + (k - 1.5) * 3.2, 0.7, 3.8, 0.6, wall, { taper: 0.7 });
  }
}

function smithy(g: Geo, b: Building) {
  const { w, d } = b, roof: Paint = { c: 0x5f5048, t: T.shingle }, wall: Paint = { c: 0x7c7772, t: T.stone };
  g.box(0, 0.08, 0, w, 0.2, d, { c: 0x6d6560, t: T.cobble });
  g.box(0, 1.6, -d / 2 + 0.3, w, 3.2, 0.6, wall); g.box(-w / 2 + 0.3, 1.6, -d * 0.12, 0.6, 3.2, d * 0.76, wall); g.box(w / 2 - 0.3, 1.6, -d * 0.25, 0.6, 3.2, d * 0.5, wall);
  for (const x of [-w / 2 + 0.3, 0, w / 2 - 0.3]) g.box(x, 1.6, d / 2 - 0.3, 0.28, 3.2, 0.28, BEAM);
  g.box(0, 3.15, d / 2 - 0.3, w, 0.3, 0.3, BEAM, { turn: true });
  gable(g, w, d, 3.2, 3, roof, { c: 0x7d6550, t: T.boards }, 0.5);
  // The forge itself, always lit.
  g.box(-2.6, 0.6, -d / 2 + 1.6, 2.2, 1.2, 1.8, STONE); g.box(-2.6, 1.24, -d / 2 + 1.7, 1.5, 0.1, 1.1, { c: 0xff7a2a, k: Kind.flame }); g.mark('flame', -2.6, 1.3, -d / 2 + 1.7, 1); g.mark('lamp', -2.6, 1.9, -d / 2 + 2.6, 3);
  chimney(g, -2.6, -d / 2 + 0.9, 7.4, 3);
  g.cyl(1, 0.35, 0.6, 0.32, 0.26, 0.7, 7, { c: 0x5c4332, t: T.bark }); g.box(1, 0.82, 0.6, 0.42, 0.22, 0.95, IRON); g.box(1, 0.88, 1.15, 0.2, 0.14, 0.4, IRON);
  g.box(3.2, 0.5, -2, 1.7, 1, 0.8, { c: 0x6b5140, t: T.planks }); for (const x of [2.7, 3.2, 3.6]) g.box(x, 1.4, -d / 2 + 0.65, 0.08, 0.9, 0.06, IRON);
  g.cyl(-0.6, 0.45, -1.6, 0.4, 0.4, 0.9, 8, { c: 0x5a4334, t: T.boards }); g.cyl(-0.6, 0.88, -1.6, 0.34, 0.34, 0.06, 8, { c: 0x26303a, k: Kind.metal });
}

function stable(g: Geo, b: Building) {
  const { w, d } = b, wall: Paint = { c: 0x7a5f49, t: T.boards }, roof: Paint = { c: THATCH, t: T.thatch };
  g.box(0, 0.05, 0, w, 0.16, d, { c: 0x8a7650, t: T.straw });
  g.box(0, 1.6, -d / 2 + 0.15, w, 3.2, 0.3, wall); for (const s of [-1, 1]) g.box(s * (w / 2 - 0.15), 1.6, 0, 0.3, 3.2, d, wall);
  const n = 4;
  for (let i = 0; i <= n; i++) { const x = -w / 2 + 0.15 + ((w - 0.3) * i) / n; g.box(x, 1.6, d / 2 - 0.15, 0.26, 3.2, 0.26, BEAM); if (i > 0 && i < n) g.box(x, 0.9, 0, 0.12, 1.7, d - 0.6, wall); }
  for (let i = 0; i < n; i++) if (i !== 1) { const x = -w / 2 + ((w - 0.3) * (i + 0.5)) / n; g.box(x, 0.75, d / 2 - 0.15, (w / n) - 0.4, 1.2, 0.12, { c: 0x6a4d38, t: T.planks }); }
  g.box(0, 3.1, d / 2 - 0.15, w, 0.3, 0.3, BEAM, { turn: true });
  gable(g, w, d, 3.2, 3.6, roof, wall, 0.7);
  g.box(0, 5, d / 2 + 0.2, 1.4, 1.3, 0.2, { c: 0x4d3a2e, t: T.boards }); g.box(0, 5.9, d / 2 + 0.8, 0.14, 0.14, 1.7, BEAM); lantern(g, 0, 2.6, d / 2 + 0.1);
}

/** Goose Mill. The sails turn, but only just, so nobody has caught them at it. */
function mill(g: Geo, b: Building) {
  const W: Paint = { c: 0x9a9084, t: T.stone }; g.cyl(0, 0.4, 0, 3.5, 3.4, 0.9, 12, STONE); g.cyl(0, 4.4, 0, 3.25, 2.25, 8, 12, W); g.cyl(0, 8.5, 0, 2.45, 2.45, 0.3, 12, PALE); g.cyl(0, 9.7, 0, 2.4, 0.25, 2.2, 10, { c: WOODROOF, t: T.shingle });
  g.place(0, 0, b.d / 2 - 0.15, 0, () => door(g, 0, 0x5a3a2c)); for (const [a, y, r] of [[0, 4.6, 2.72], [1.57, 3, 2.92], [-1.57, 5.6, 2.6], [3.14, 4.4, 2.75]]) g.place(Math.sin(a) * r, 0, Math.cos(a) * r, a, () => window_(g, 0, y, 0.6, 0.8, null));
  g.cyl(0, 8.9, 2.9, 0.18, 0.18, 1.7, 8, BEAM, { rx: Math.PI / 2 }); lantern(g, 1.1, 2.5, b.d / 2 + 0.2);
  for (let i = 0; i < 4; i++) { const a = i * 1.5708 + 0.5, X = Math.cos(a), Y = Math.sin(a); g.box(X * 3.1, 8.9 + Y * 3.1, 3.6, 6.2, 0.16, 0.14, BEAM, { rz: a }); g.box(X * 3.7 - Y * 0.55, 8.9 + Y * 3.7 + X * 0.55, 3.58, 4.6, 0.95, 0.05, { c: 0xbcae92, t: T.cloth }, { rz: a }); for (let k = 0; k < 5; k++) g.box(X * (1.7 + k) - Y * 0.5, 8.9 + Y * (1.7 + k) + X * 0.5, 3.62, 0.07, 1.05, 0.07, BEAM, { rz: a }); }
}
/** Tollmere's wall, its round corners, and the two gates that have never been shut in anybody's memory. */
export function ramparts(g: Geo) {
  const { x0, x1, z0, z1, thick: t, gate, gap, high: H } = WALL, P: Paint = { c: 0x868079, t: T.stone }, D: Paint = { c: 0x726d68, t: T.stone };
  const run = (ax: number, az: number, bx: number, bz: number) => { const l = Math.hypot(bx - ax, bz - az); g.place((ax + bx) / 2, 0, (az + bz) / 2, Math.atan2(-(bz - az), bx - ax), () => {
    const n = Math.max(1, Math.round(l / 6)); for (let i = 0; i < n; i++) g.box(-l / 2 + (l * (i + 0.5)) / n, H / 2 - 0.5, 0, l / n + 0.02, H + 1, t, { ...P, c: tone(P.c, 0.94 + rand(i * 7 + l) * 0.12) }); g.box(0, 0.1, 0, l, 1.2, t + 0.5, D); g.box(0, H + 0.02, 0, l, 0.2, t + 0.3, D);
    const m = Math.floor(l / 1.7); for (let i = 0; i < m; i++) g.box(-l / 2 + ((i + 0.5) * l) / m, H + 0.5, 0, 0.95, 0.8, t, P);
  }); };
  const a = x0 - t / 2, b = x1 + t / 2, c = z0 - t / 2, d = z1 + t / 2; run(a, c, b, c); run(a, d, b, d); for (const x of [a, b]) { run(x, c, x, gate - gap); run(x, gate + gap, x, d); }
  for (const q of TOWERS) { g.cyl(q.x, 2.8, q.z, 2.35, 2.15, 6.8, 12, P); g.cyl(q.x, 6.3, q.z, 2.5, 2.5, 0.4, 12, D); g.cyl(q.x, 7.9, q.z, 2.7, 0.1, 2.9, 12, { c: SLATE, t: T.shingle }); }
  for (const [x, s] of [[a, -1], [b, 1]]) g.place(x, 0, gate, (s * Math.PI) / 2, () => {
    for (const k of [-1, 1]) { g.box(k * (gap + 0.9), 3.6, 0, 2, 8.2, 3, P); g.box(k * (gap + 0.9), 7.7, 0, 2.3, 0.3, 3.3, D); for (const u of [-0.75, 0.75]) for (const v of [-1.2, 0, 1.2]) g.box(k * (gap + 0.9) + u, 8.2, v, 0.55, 0.75, 0.6, P); g.box(k * (gap - 0.35), 4.3, 0, 1, 1.1, 1.6, P, { rz: k * 0.75 }); g.box(k * (gap + 0.9), 5.2, 1.53, 0.9, 2.4, 0.05, { c: 0x6a2f3a, t: T.cloth }); lantern(g, k * (gap + 0.3), 2.9, 1.62); g.box(k * (gap + 0.02), 1.9, -1.75, 0.14, 3.6, 2.9, { c: 0x5c4436, t: T.boards }); }
    g.box(0, 5.55, 0, gap * 2 + 0.2, 1.5, 1.9, P); g.box(0, 6.4, 0, gap * 2 + 0.2, 0.25, 2.2, D); for (let i = 0; i < 4; i++) g.box(-2.6 + i * 1.75, 6.9, 0, 0.9, 0.75, 1.9, P); for (let i = 0; i < 9; i++) g.box(-2.8 + i * 0.7, 4.55, 0.3, 0.1, 0.9, 0.1, IRON);
  });
}

export function building(g: Geo, b: Building, i: number) {
  g.place(b.x, 0, b.z, (b.face * Math.PI) / 2, () => {
    if (b.kind === 'chapel' || b.kind === 'church') chapel(g, b); else if (b.kind === 'mill') mill(g, b); else if (b.kind === 'smithy') smithy(g, b); else if (b.kind === 'stable') stable(g, b); else house(g, b, i);
  });
}
