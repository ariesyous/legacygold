import { describe, expect, it } from 'vitest';
import { BLOCKS, BUILDINGS, doorstep, EDGE, footprint, POSTS, START, STROLLS } from '../src/sim/town';
import type { InputFrame, World } from '../src/sim/types';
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
    for (const b of BUILDINGS) for (let i = 0; i < 12; i++) {
      const w = createWorld(1), me = w.players[0], a = (i / 12) * Math.PI * 2, f = footprint(b); w.folk = [];
      me.x = b.x + Math.sin(a) * 14; me.z = b.z + Math.cos(a) * 14; settle(me);
      for (let t = 0; t < 240; t++) { step(w, [{ mx: b.x - me.x, mz: b.z - me.z, run: true }]); expect(me.x > f.x0 && me.x < f.x1 && me.z > f.z0 && me.z < f.z1, `inside ${b.name || b.kind}`).toBe(false); }
    }
  });
  it('stops at the edge of the map', () => { const w = createWorld(1), me = w.players[0]; me.x = 130; me.z = 0; run(w, 600, () => ({ mx: 1, mz: 0, run: true })); expect(Math.hypot(me.x, me.z)).toBeLessThanOrEqual(EDGE + 0.01); });
  it('starts you somewhere clear', () => { const o = { x: START.x, z: START.z }; settle(o); expect(o).toEqual({ x: START.x, z: START.z }); });
  it('comes to rest when you let go', () => { const w = createWorld(1); w.folk = []; run(w, 120, () => ({ mx: 1, mz: 0, run: true })); run(w, 60, () => still); expect(w.players[0].speed).toBe(0); });
});

describe('the town', () => {
  // Flood the map from where you start, half a metre at a time.
  const size = 0.5, seen = new Set<string>(), open = (i: number, j: number) => {
    const x = i * size, z = j * size; if (Math.hypot(x, z) > EDGE) return false;
    return !BLOCKS.some((b) => x > b.x0 - RADIUS && x < b.x1 + RADIUS && z > b.z0 - RADIUS && z < b.z1 + RADIUS) && !POSTS.some((p) => Math.hypot(p.x - x, p.z - z) < p.r + RADIUS);
  };
  const queue: [number, number][] = [[Math.round(START.x / size), Math.round(START.z / size)]]; seen.add(queue[0].join());
  for (let n = 0; n < queue.length; n++) for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const i = queue[n][0] + a, j = queue[n][1] + b, k = `${i},${j}`; if (Math.abs(i) < 210 && Math.abs(j) < 210 && !seen.has(k) && open(i, j)) { seen.add(k); queue.push([i, j]); } }
  const reach = (x: number, z: number) => { for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) if (seen.has(`${Math.round(x / size) + i},${Math.round(z / size) + j}`)) return true; return false; };

  it('lets you walk to every front door', () => { for (const b of BUILDINGS) expect(reach(...doorstep(b)), `${b.name || b.kind} at ${b.x}, ${b.z}`).toBe(true); });
  it('lets you walk to every place people stroll', () => { STROLLS.forEach((way, i) => way.forEach(([x, z]) => expect(reach(x, z), `stroll ${i} at ${x}, ${z}`).toBe(true))); });
  it('has nothing in the way between one stop on a stroll and the next', () => {
    STROLLS.forEach((way, r) => way.forEach((from, i) => {
      const [tx, tz] = way[(i + 1) % way.length], o = { x: from[0], z: from[1] }; let left = Infinity;
      for (let t = 0; t < 6000 && left >= 1.1; t++) { left = Math.hypot(tx - o.x, tz - o.z); o.x += ((tx - o.x) / left) * 0.024; o.z += ((tz - o.z) / left) * 0.024; settle(o); }
      expect(left, `stroll ${r} from ${from} to ${[tx, tz]}`).toBeLessThan(1.1);
    }));
  });
  it('keeps people moving, with everyone reaching somewhere at least every two minutes', () => {
    for (const seed of [1, 5, 1849]) {
    const w = createWorld(seed), stop = w.folk.map((f) => f.stop), last = w.folk.map(() => 0), worst = w.folk.map(() => 0);
    for (let t = 1; t <= 60 * 300; t++) { step(w, [still]); w.folk.forEach((f, i) => { if (f.stop !== stop[i]) { stop[i] = f.stop; last[i] = t; } worst[i] = Math.max(worst[i], t - last[i]); }); }
    w.folk.forEach((f, i) => expect(worst[i] / 60, `${f.name}, seconds without arriving`).toBeLessThan(120));
    }
  });
});

describe('the sky', () => {
  it('goes round once a day', () => { const w = createWorld(1), h = w.sky.hour; run(w, 480 * 60, () => still); expect(Math.abs(w.sky.hour - h)).toBeLessThan(0.01); });
  it('soaks the street in rain and dries it slowly', () => {
    const w = createWorld(1); w.folk = []; w.sky.turn = -1; w.sky.kind = 'rain'; run(w, 60 * 25, () => still); expect(w.sky.wet).toBeGreaterThan(0.95);
    w.sky.kind = 'clear'; run(w, 60 * 15, () => still); expect(w.sky.rain).toBe(0); expect(w.sky.wet).toBeGreaterThan(0.7);
  });
});
