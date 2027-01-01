import { describe, expect, it } from 'vitest';
import { beyond, BLOCKS, BUILDINGS, doorstep, EDGE, footprint, isOpen, POSTS, SPOTS, START } from '../src/sim/town';
import type { InputFrame, World } from '../src/sim/types';
import { plan } from '../src/sim/folk';
import { travels } from '../src/sim/travel';
import { createWorld, RADIUS, settle, step } from '../src/sim/world';

const still: InputFrame = { mx: 0, mz: 0, run: false };
/** Someone who changes their mind every half second, the same way every time. */
const wander = (t: number): InputFrame => { const a = Math.floor(t / 30) * 2.4; return { mx: Math.sin(a), mz: Math.cos(a), run: t % 90 < 45 }; };
const run = (w: World, n: number, f: (t: number) => InputFrame) => { for (let t = 0; t < n; t++) step(w, [f(t)]); return w; };

describe('the world', () => {
  it('is the same for the same seed and the same steps', () => {
    expect(run(createWorld(7), 3000, wander)).toEqual(run(createWorld(7), 3000, wander));
  });
  it('is different for another seed', () => { expect(run(createWorld(7), 600, wander).folk).not.toEqual(run(createWorld(8), 600, wander).folk); });
  it('survives being sent as JSON, and carries on the same', () => {
    const a = run(createWorld(3), 1000, wander), b = JSON.parse(JSON.stringify(a)) as World;
    expect(b).toEqual(a); expect(run(b, 500, wander)).toEqual(run(a, 500, wander));
  });
});

describe('walking', () => {
  it('never goes through a wall, whichever way you run at it', () => {
    for (const b of BUILDINGS.filter((q) => !isOpen(q))) for (let i = 0; i < 12; i++) {
      const w = createWorld(1), me = w.players[0], a = (i / 12) * Math.PI * 2, f = footprint(b); w.folk = [];
      me.x = b.x + Math.sin(a) * 14; me.z = b.z + Math.cos(a) * 14; settle(me);
      for (let t = 0; t < 240; t++) { step(w, [{ mx: b.x - me.x, mz: b.z - me.z, run: true }]); expect(me.x > f.x0 && me.x < f.x1 && me.z > f.z0 && me.z < f.z1, `inside ${b.name || b.kind}`).toBe(false); }
    }
  });
  it('stops at the edge of the map', () => { const w = createWorld(1), me = w.players[0]; w.folk = []; me.x = -255; me.z = 60; run(w, 600, () => ({ mx: -1, mz: 0, run: true })); expect(Math.hypot(me.x, me.z)).toBeLessThanOrEqual(EDGE + 0.01); });
  it('starts you somewhere clear', () => { const o = { x: START.x, z: START.z }; settle(o); expect(o).toEqual({ x: START.x, z: START.z }); });
  it('comes to rest when you let go', () => { const w = createWorld(1); w.folk = []; run(w, 120, () => ({ mx: 1, mz: 0, run: true })); run(w, 60, () => still); expect(w.players[0].speed).toBe(0); });
});

describe('the town', () => {
  // Flood the map from where you start, half a metre at a time.
  const size = 0.5, W = 1900, H = 1160, OX = 580, OZ = 580, seen = new Uint8Array(W * H), shut = new Uint8Array(W * H), key = (i: number, j: number) => (j + OZ) * W + i + OX, on = (i: number, j: number) => i > -OX && i < W - OX && j > -OZ && j < H - OZ;
  const stamp = (x0: number, x1: number, z0: number, z1: number, hit: (x: number, z: number) => boolean) => { for (let j = Math.floor(z0 / size); j <= Math.ceil(z1 / size); j++) for (let i = Math.floor(x0 / size); i <= Math.ceil(x1 / size); i++) if (on(i, j) && hit(i * size, j * size)) shut[key(i, j)] = 1; };
  for (const b of BLOCKS) stamp(b.x0 - RADIUS, b.x1 + RADIUS, b.z0 - RADIUS, b.z1 + RADIUS, (x, z) => x > b.x0 - RADIUS && x < b.x1 + RADIUS && z > b.z0 - RADIUS && z < b.z1 + RADIUS);
  for (const p of POSTS) { const r = p.r + RADIUS; stamp(p.x - r, p.x + r, p.z - r, p.z + r, (x, z) => Math.hypot(p.x - x, p.z - z) < r); }
  const open = (i: number, j: number) => on(i, j) && beyond(i * size, j * size) <= 0 && !shut[key(i, j)];
  const queue: [number, number][] = [[Math.round(START.x / size), Math.round(START.z / size)]]; seen[key(...queue[0])] = 1;
  for (let n = 0; n < queue.length; n++) for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const i = queue[n][0] + a, j = queue[n][1] + b; if (open(i, j) && !seen[key(i, j)]) { seen[key(i, j)] = 1; queue.push([i, j]); } }
  const reach = (x: number, z: number) => { for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) if (seen[key(Math.round(x / size) + i, Math.round(z / size) + j)]) return true; return false; };

  it('lets you walk to every front door', () => { for (const b of BUILDINGS) expect(reach(...doorstep(b)), `${b.name || b.kind} at ${b.x}, ${b.z}`).toBe(true); });
  it('lets you walk to every place anybody has business', () => { for (const q of SPOTS) expect(reach(q.x, q.z), `${q.id} at ${q.x}, ${q.z}`).toBe(true); });
  it('has nothing standing on the spots people stand on', () => { for (const q of SPOTS) { const o = { x: q.x, z: q.z }; settle(o); expect(Math.hypot(o.x - q.x, o.z - q.z), q.id).toBeLessThan(0.3); } });
  it('gets everybody to work and to bed', () => {
    for (const seed of [1, 1849]) {
      const w = createWorld(seed); w.sky.turn = -1; w.bandits = []; w.players[0].x = w.players[0].px = -100; w.players[0].z = 60;
      const late: string[] = [], wrongFor = w.folk.map(() => 0);
      for (let t = 1; t <= 60 * 500; t++) { step(w, [still]); w.folk.forEach((f, i) => { const ok = f.there && plan(f, w.sky.hour).includes(f.spot); wrongFor[i] = ok || travels(f) ? 0 : wrongFor[i] + 1; if (wrongFor[i] === 60 * 125) late.push(`${f.name} at ${w.sky.hour.toFixed(1)}, ${f.x.toFixed(0)}, ${f.z.toFixed(0)}, bound for ${SPOTS[f.spot].id}`); }); if (Math.abs(w.sky.hour - 3.5) < 0.001) for (const f of w.folk) if (f.trade !== 'fence' && !['Agnes Thorn', 'Ansel Night'].includes(f.name) && !(travels(f) && f.horse)) expect(f.inside, `${f.name} abed before dawn`).toBe(true); }
      expect(late).toEqual([]);
    }
  });
  it('sends people under a roof when it rains', () => {
    const w = createWorld(4); w.sky.hour = 9; w.sky.rate = 0; w.sky.turn = -1; run(w, 60 * 90, () => still); w.sky.kind = 'rain'; run(w, 60 * 75, () => still);
    for (const f of w.folk) if (f.trade !== 'reeve' && !travels(f)) expect(f.there && !!SPOTS[f.spot].dry, `${f.name}, ${SPOTS[f.spot].id}`).toBe(true);
  });
});

describe('the sky', () => {
  it('goes round once a day', () => { const w = createWorld(1), h = w.sky.hour; run(w, 480 * 60, () => still); expect(Math.abs(w.sky.hour - h)).toBeLessThan(0.01); });
  it('soaks the street in rain and dries it slowly', () => {
    const w = createWorld(1); w.folk = []; w.sky.turn = -1; w.sky.kind = 'rain'; run(w, 60 * 25, () => still); expect(w.sky.wet).toBeGreaterThan(0.95);
    w.sky.kind = 'clear'; run(w, 60 * 15, () => still); expect(w.sky.rain).toBe(0); expect(w.sky.wet).toBeGreaterThan(0.7);
  });
});
