import '@babylonjs/core/Meshes/thinInstanceMesh';
import type { ShaderMaterial } from '@babylonjs/core/Materials/shaderMaterial';
import type { Mesh } from '@babylonjs/core/Meshes/mesh';
import type { Scene } from '@babylonjs/core/scene';
import { hallAt } from '../sim/halls';
import { footing, ground } from '../sim/town';
import { lostAt } from '../sim/jobs';
import { stashAt } from '../sim/raid';
import { DOORS, HOUSES } from '../sim/law';
import { BOSSES } from '../sim/bandits';
import type { World } from '../sim/types';
import type { Player } from '../sim/types';
import { CARTER } from '../sim/horse';
import { gaping, ROOMS } from '../sim/heist';
import { rolling, SHAFT, TEAM } from '../sim/wagon';
import { Geo, Kind } from './geo';
import { wagon } from './models/props';
import { T } from './textures';

const MOST = 48;
/** Beside each law door, against the wall. Nothing solid, because nothing in either town may get in anybody's way that did not before. */
const BOARDS = DOORS.map(([x, z], i) => { const yaw = (HOUSES[i].face * Math.PI) / 2; return { x: x + Math.cos(yaw) * 1.95 - Math.sin(yaw) * 0.72, z: z - Math.sin(yaw) * 1.95 - Math.cos(yaw) * 0.72, y: footing(x, z), yaw, pitch: 0, roll: 0 }; });

/** A lantern hangs at the left hip, or from the saddle, and is lit when it is needed. */
export const lampLit = (w: World) => (p: Player) => p.kit.lantern && !p.dead && (w.sky.hour > 17.8 || w.sky.hour < 6.4);
export const lampAt = (p: Player) => ({ x: p.x - Math.cos(p.facing) * 0.42 + Math.sin(p.facing) * 0.12, z: p.z + Math.sin(p.facing) * 0.42 + Math.cos(p.facing) * 0.12, y: footing(p.x, p.z) + p.up + (p.horse ? 1.55 : 0.82) });
/** Small things that come and go: vegetables and arrows in flight, gold on the ground, new graves, and the sweep of a blade. */
export class Things {
  readonly meshes: Mesh[]; private at: Float32Array[]; private tow = { x: 1e5, z: 0 };
  constructor(scene: Scene, mat: ShaderMaterial) {
    const cabbage = new Geo(), turnip = new Geo(), egg = new Geo(), gold = new Geo();
    cabbage.ball(0, 0, 0, 0.15, 0.13, 0.15, { c: 0x7d9a52, t: T.cloth }, { n: 7, rough: 0.3 }); turnip.ball(0, 0, 0, 0.11, 0.11, 0.11, { c: 0xb06a7a, t: T.skin }, { n: 7 }); turnip.cyl(0, 0.14, 0, 0.03, 0.05, 0.12, 5, { c: 0x6f8a4a }); egg.ball(0, 0, 0, 0.06, 0.08, 0.06, { c: 0xe0d8c4, t: T.skin }, { n: 6 });
    gold.box(0.03, 0, 0, 0.19, 0.14, 0.15, { c: 0xf6b81c, k: Kind.gold }, { ry: 0.6, rz: 0.4 }); gold.box(-0.12, -0.03, 0.08, 0.11, 0.1, 0.1, { c: 0xf6b81c, k: Kind.gold }, { ry: 1.2 });
    const arrow = new Geo(), sweep = new Geo(), grave = new Geo(), pale = { c: 0xf2ead8, t: T.skin }, stone = { c: 0x9a9691, t: T.rock };
    arrow.pole([0, 0, -0.62], [0, 0, 0.06], 0.017, { c: 0x9a7a54, t: T.beam }); arrow.pole([0, 0, 0.02], [0, 0, 0.14], 0.03, { c: 0xa8b0bc, t: T.skin, k: Kind.metal }); arrow.box(0, 0, -0.54, 0.09, 0.012, 0.16, pale); arrow.box(0, 0, -0.54, 0.012, 0.09, 0.16, pale);
    for (let i = 0; i < 9; i++) { const a = -0.95 + i * 0.24, thick = 0.04 + Math.sin(((i + 0.5) / 9) * Math.PI) * 0.34; sweep.box(Math.sin(a) * 1.35, 0, Math.cos(a) * 1.35, 0.35, 0.02 + thick * 0.22, thick, pale, { ry: a }); }
    grave.box(0, 0.42, 0, 0.62, 0.85, 0.16, stone); grave.ball(0, 0.86, 0, 0.31, 0.17, 0.08, stone, { n: 8 }); grave.ball(0, 0, 0.95, 0.42, 0.24, 0.9, { c: 0x5a4030, t: T.mud }, { n: 7 });
    const sack = new Geo(), lantern = new Geo(), hide = { c: 0x6e4f3c, t: T.cloth }, iron = { c: 0x4a4a52, t: T.skin, k: Kind.metal };
    sack.ball(0, 0.2, 0, 0.32, 0.24, 0.26, hide, { n: 8, rough: 0.2 }); sack.cyl(0, 0.44, 0, 0.07, 0.13, 0.14, 7, hide); sack.pole([-0.4, 0.1, 0.2], [0.42, 0.5, -0.1], 0.03, { c: 0x86715a, t: T.beam }); sack.box(0.26, 0.1, 0.24, 0.24, 0.14, 0.2, { c: 0x86382a, t: T.cloth }, { ry: 0.5 });
    lantern.box(0, 0, 0, 0.13, 0.17, 0.13, { c: 0xff7e36, k: Kind.flame }); for (const y of [-0.11, 0.11]) lantern.box(0, y, 0, 0.19, 0.04, 0.19, iron); lantern.box(0, 0.19, 0, 0.03, 0.12, 0.03, iron);
    // A ball is far too fast to see, so what is drawn is the streak it leaves.
    const streak = new Geo(); streak.box(0, 0, -1.4, 0.035, 0.035, 2.8, { c: 0xe6e0d2, k: Kind.flame });
    const cart = new Geo(); wagon(cart);
    // The board by each law door, and one sheet for everybody still at large.
    const board = new Geo(), sheet = new Geo(), oak = { c: 0x6a4e38, t: T.planks }; for (const x of [-0.78, 0.78]) board.pole([x, 0, 0], [x, 1.95, 0], 0.045, { c: 0x5a4030, t: T.beam }); board.box(0, 1.35, 0, 1.6, 1.05, 0.05, oak); board.box(0, 1.93, 0.03, 1.8, 0.07, 0.26, { c: 0x5a4030, t: T.beam });
    sheet.box(0, 0, 0, 0.31, 0.42, 0.012, { c: 0xe4d8ba, t: T.skin }); sheet.box(0, 0.145, 0.01, 0.23, 0.05, 0.008, { c: 0x7a2a26, t: T.skin }); sheet.ball(0, 0.02, 0.008, 0.06, 0.075, 0.012, { c: 0x4a3a30, t: T.skin }, { n: 7 }); sheet.box(0, 0.075, 0.012, 0.15, 0.025, 0.01, { c: 0x2a2226, t: T.skin }); sheet.box(0, -0.13, 0.01, 0.2, 0.03, 0.008, { c: 0x5a4a3c, t: T.skin });
    // Powder at a door, what it leaves, and what the town nails over it.
    const keg = new Geo(), hole = new Geo(), planks = new Geo(), chest = new Geo(), char = { c: 0x17120f, t: T.skin }, stave = { c: 0x7a5a40, t: T.planks };
    keg.cyl(0, 0, 0, 0.24, 0.3, 0.32, 10, stave); keg.cyl(0, 0.32, 0, 0.3, 0.24, 0.32, 10, stave); for (const y of [0.1, 0.5]) keg.cyl(0, y, 0, 0.305, 0.305, 0.05, 10, iron); keg.pole([0, 0.62, 0], [0.1, 0.86, 0.06], 0.018, { c: 0xd8ccb0, t: T.skin });
    hole.box(0, 1.05, 0, 1.3, 2.1, 0.05, char); for (const [x, y, a] of [[-0.66, 1.3, 0.14], [0.68, 0.9, -0.1], [-0.5, 2.06, 1.3], [0.4, 2.1, 1.75]]) hole.box(x, y, 0.05, 0.13, 1.1, 0.09, stave, { rz: a }); for (const [x, z, a] of [[-0.9, 0.9, 0.4], [0.7, 1.3, 1.9], [0.1, 1.8, 2.8]]) hole.box(x, 0.05, z, 0.9, 0.07, 0.16, stave, { ry: a }); hole.ball(0, 0.02, 0.9, 1.1, 0.03, 0.8, char, { n: 9, rough: 0.3 });
    planks.box(0, 1.05, 0, 1.3, 2.1, 0.04, char); for (let i = 0; i < 5; i++) planks.box(0, 0.25 + i * 0.42, 0.06, 1.6, 0.3, 0.05, { c: 0x8a6a4c, t: T.planks }, { rz: [0.05, -0.08, 0.1, -0.04, 0.07][i] });
    chest.box(0, 0, 0, 0.9, 0.5, 0.6, { c: 0x4a3a34, t: T.planks }); for (const x of [-0.34, 0, 0.34]) chest.box(x, 0, 0, 0.07, 0.53, 0.63, iron); chest.box(0, 0.06, 0.31, 0.16, 0.18, 0.04, iron);
    // Somebody asleep, as far as anybody can tell.
    const quilt = new Geo(), wool = { c: 0x75664f, t: T.cloth }; quilt.ball(0, 0, -0.16, 0.36, 0.2, 0.46, wool, { n: 9 }); quilt.ball(0.02, 0, 0.3, 0.27, 0.15, 0.56, wool, { n: 9 }); quilt.box(0, 0.06, -0.52, 0.74, 0.14, 0.14, { c: 0x94866a, t: T.cloth });
    this.meshes = [cabbage, turnip, egg, gold, arrow, sweep, grave, sack, lantern, streak, cart, board, sheet, keg, hole, planks, chest, quilt].map((g, i) => { const m = g.build('thing' + i, scene); m.material = mat; return m; });
    this.at = this.meshes.map((m) => { const a = new Float32Array(MOST * 16); m.thinInstanceSetBuffer('matrix', a, 16, false); return a; });
  }
  /** `k` is how far we are between the last step and this one. */
  update(w: World, k: number, time: number) {
    const put = (kind: number, list: { x: number; y: number; z: number; spin: number }[]) => {
      const a = this.at[kind]; a.fill(0); list.slice(0, MOST).forEach((q, i) => { const s = Math.sin(q.spin), c = Math.cos(q.spin); a.set([c, s, 0, 0, -s, c, 0, 0, 0, 0, 1, 0, q.x, q.y, q.z, 1], i * 16); });
      this.meshes[kind].thinInstanceBufferUpdated('matrix');
    };
    for (let k = 0; k < 3; k++) put(k, w.thrown.filter((t) => t.kind === k).map((t) => ({ ...t, spin: Math.floor(time * 12) * 0.8 })));
    // These three can point any way: `yaw` round, `pitch` up, `roll` over.
    const lay = (kind: number, list: { x: number; y: number; z: number; yaw: number; pitch: number; roll: number; k?: number }[]) => {
      const a = this.at[kind]; a.fill(0); list.slice(0, MOST).forEach((q, i) => {
        const [sy, cy, sp, cp, sr, cr] = [Math.sin(q.yaw), Math.cos(q.yaw), Math.sin(-q.pitch), Math.cos(q.pitch), Math.sin(q.roll), Math.cos(q.roll)], k = q.k ?? 1;
        const X = [cy * cr + sy * sp * sr, cp * sr, -sy * cr + cy * sp * sr], Y = [-cy * sr + sy * sp * cr, cp * cr, sy * sr + cy * sp * cr], Z = [sy * cp, -sp, cy * cp];
        a.set([X[0] * k, X[1] * k, X[2] * k, 0, Y[0], Y[1], Y[2], 0, Z[0] * k, Z[1] * k, Z[2] * k, 0, q.x, q.y, q.z, 1], i * 16);
      }); this.meshes[kind].thinInstanceBufferUpdated('matrix');
    };
    const fly = (balls: boolean) => w.arrows.filter((a) => a.ball === balls && a.rest >= 0).map((a) => ({ x: a.x, y: a.y, z: a.z, yaw: Math.atan2(a.vx, a.vz), pitch: Math.atan2(a.vy, Math.hypot(a.vx, a.vz)), roll: 0 }));
    lay(4, fly(false)); lay(9, fly(true));
    lay(5, w.players.filter((p) => (p.act === 'slash' && p.t > 0.05 && p.t < 0.2) || (p.cut > 0.1 && p.cut < 0.26)).map((p) => {
      const s = p.horse ? 0 : p.swing, u = p.horse ? (0.26 - p.cut) / 0.16 : (p.t - 0.05) / 0.15; return { x: p.x, z: p.z, y: footing(p.x, p.z) + (p.horse ? 2 : 1.12), yaw: p.facing + (s === 2 ? 0 : (s === 1 ? 1 : -1) * (u - 0.5) * 0.8) + (p.horse ? 0.5 : 0), pitch: s === 2 ? 0 : -0.22, roll: s === 2 ? 1.3 : s === 1 ? -0.42 : 0.42, k: 0.9 + u * 0.2 };
    }));
    lay(6, w.graves.map((g, i) => ({ x: g.x, y: ground(g.x, g.z), z: g.z, yaw: Math.PI + ((i * 13) % 5 - 2) * 0.05, pitch: 0, roll: 0 })));
    const hump = w.bandits.filter((b) => b.sack && !b.inside).map((b) => { const bx = b.px + (b.x - b.px) * k, bz = b.pz + (b.z - b.pz) * k, back = b.horse ? 0.55 : b.dead ? 0.7 : 0.3; return { x: bx - Math.sin(b.facing) * back, y: footing(bx, bz) + (b.horse ? 1.35 : b.dead ? 0 : 0.95), z: bz - Math.cos(b.facing) * back, yaw: b.facing, pitch: 0, roll: 0, k: 0.8 }; });
    lay(7, [...w.packs, ...(w.stash ? [stashAt(w.stash)] : []), ...w.players.flatMap((p) => p.jobs.filter((j) => j.kind === 'lost' && !j.got).map(lostAt))].map((q) => ({ x: q.x, y: ground(q.x, q.z), z: q.z, yaw: q.x * 3, pitch: 0, roll: 0, k: 1 })).concat(hump));
    lay(8, w.players.filter(lampLit(w)).map((p) => ({ ...lampAt(p), yaw: p.facing, pitch: 0, roll: 0 })));
    lay(11, BOARDS); lay(12, BOARDS.flatMap((q) => w.bandits.filter((b) => BOSSES[b.id]).map((b, i) => ({ b, i })).filter(({ b }) => !b.dead && !b.inside).map(({ i }) => ({ x: q.x + Math.cos(q.yaw) * (i - 1.5) * 0.37 + Math.sin(q.yaw) * 0.035, z: q.z - Math.sin(q.yaw) * (i - 1.5) * 0.37 + Math.cos(q.yaw) * 0.035, y: q.y + 1.36 + (i % 2) * 0.09, yaw: q.yaw, pitch: 0, roll: (i % 3 - 1) * 0.05 }))));
    const door = (keep: (v: World['vaults'][number]) => boolean, out: number, lift = 0) => ROOMS.filter((_, i) => keep(w.vaults[i])).map((r) => ({ x: r.wx + Math.sin(r.yaw) * out, z: r.wz + Math.cos(r.yaw) * out, y: footing(r.x, r.z) + lift, yaw: r.yaw, pitch: 0, roll: 0 }));
    lay(13, [...door((v) => v.keg > 0, 0.55, 0.16), ...w.players.filter((p) => p.keg && !p.dead).map((p) => ({ x: p.x - Math.sin(p.facing) * (p.horse ? 0.75 : 0.42), z: p.z - Math.cos(p.facing) * (p.horse ? 0.75 : 0.42), y: footing(p.x, p.z) + p.up + (p.horse ? 1.5 : 0.85), yaw: p.facing, pitch: 0, roll: 0, k: 0.6 }))]); lay(14, door(gaping, 0.1)); lay(15, door((v) => v.back > 0 && !gaping(v), 0.1));
    const carts: { x: number; y: number; z: number; yaw: number; pitch: number; roll: number }[] = [], slope = (x: number, z: number, yaw: number) => Math.atan2(footing(x + Math.sin(yaw), z + Math.cos(yaw)) - footing(x - Math.sin(yaw), z - Math.cos(yaw)), 2), G = w.wagon;
    if (rolling(w)) { const q = w.horses.find((o) => o.id === TEAM)!, back = (1 - k) * Math.hypot(q.x - q.px, q.z - q.pz), x = G.x - Math.sin(G.yaw) * back, z = G.z - Math.cos(G.yaw) * back; carts.push({ x, z, y: footing(x, z), yaw: G.yaw, pitch: slope(x, z, G.yaw), roll: 0 }); }
    const here = hallAt(w.players[0]); lay(17, here ? w.folk.filter((f) => f.act === 'sleep' && !f.inside && hallAt(f) === here).map((f) => ({ x: f.x - Math.sin(f.facing) * 0.14, z: f.z - Math.cos(f.facing) * 0.14, y: 0.49, yaw: f.facing, pitch: 0, roll: 0 })) : []);
    lay(16, G.left ? carts.map((c) => ({ ...c, y: c.y + 1.2, yaw: c.yaw + Math.PI })) : []);
    // The cart goes where it is pulled, and cuts the corners.
    const h = w.horses.find((q) => q.id === CARTER); if (h) {
      const x = h.px + (h.x - h.px) * k, z = h.pz + (h.z - h.pz) * k, t = this.tow, far = Math.hypot(x - t.x, z - t.z); if (far > SHAFT + 3) { t.x = x - Math.sin(h.facing) * SHAFT; t.z = z - Math.cos(h.facing) * SHAFT; }
      const yaw = Math.atan2(x - t.x, z - t.z), d = Math.hypot(x - t.x, z - t.z); if (Math.abs(d - SHAFT) > 0.01) { t.x = x - Math.sin(yaw) * SHAFT; t.z = z - Math.cos(yaw) * SHAFT; }
      const y = footing(t.x, t.z), up = footing(t.x + Math.sin(yaw), t.z + Math.cos(yaw)) - footing(t.x - Math.sin(yaw), t.z - Math.cos(yaw)); carts.push({ x: t.x, y, z: t.z, yaw, pitch: Math.atan2(up, 2), roll: 0 });
    } lay(10, carts);
    put(3, w.nuggets.filter((n) => n.back <= 0).map((n) => ({ x: n.x, z: n.z, y: ground(n.x, n.z) + n.y, spin: 0 })));
  }
}
