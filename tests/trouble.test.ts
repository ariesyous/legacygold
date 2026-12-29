import { describe, expect, it } from 'vitest';
import { EARSHOT, spread, wrong } from '../src/sim/crime';
import { rouse } from '../src/sim/folk';
import { GALLOP, mount } from '../src/sim/horse';
import type { InputFrame, World } from '../src/sim/types';
import { createWorld, step } from '../src/sim/world';

const still: InputFrame = { mx: 0, mz: 0, run: false };
const run = (w: World, n: number, f: (t: number) => InputFrame = () => still) => { for (let t = 0; t < n; t++) step(w, [f(t)]); return w; };
/** Midday, dry, and the clock stopped. */
const noon = (seed = 1) => { const w = createWorld(seed); w.sky.hour = 10; w.sky.rate = 0; w.sky.turn = -1; return w; };
const put = (o: { x: number; z: number; px: number; pz: number }, x: number, z: number) => { o.x = o.px = x; o.z = o.pz = z; };
/** Only these people, standing in an empty street, doing nothing. */
function alone(w: World, at: [string, number, number][]) { w.folk = w.folk.filter((f) => at.some(([n]) => n === f.name)); for (const [n, x, z] of at) { const f = w.folk.find((q) => q.name === n)!; rouse(f); put(f, x, z); f.chatT = 999; f.chat = f.id; f.mode = 'live'; } return at.map(([n]) => w.folk.find((q) => q.name === n)!); }

describe('the hue and cry', () => {
  it('only reaches those within earshot, and passes from one to the next', () => {
    const w = noon(), [a, b, c] = alone(w, [['Aldous Finch', 0, 0], ['Nell Hob', EARSHOT - 2, 0], ['Tam Quill', EARSHOT * 2 - 5, 0]]);
    spread(w, a); expect(b.knows).toBe(true); expect(c.knows).toBe(false); spread(w, b); expect(c.knows).toBe(true);
  });
  it('is not raised if nobody saw', () => {
    const w = noon(), [a] = alone(w, [['Aldous Finch', 0, 0]]), p = w.players[0]; put(p, -26, 25); // behind the store
    expect(wrong(w, p, 'thief', 1, 0)).toBe(false); run(w, 600); expect(w.cry.on).toBe(false); expect(a.knows).toBe(false);
  });
  it('is raised if somebody did, and dies down once you are out of sight for long enough', () => {
    const w = noon(), p = w.players[0]; alone(w, [['Aldous Finch', 0, 0]]); w.folk[0].facing = -1.57; put(p, -8, 0);
    expect(wrong(w, p, 'thief', 1, 0)).toBe(true); run(w, 150); expect(w.cry.on).toBe(true); put(p, -100, 60); run(w, 60 * 20); expect(w.cry.on).toBe(false); expect(w.folk[0].wary).toBeGreaterThan(0);
  });
  it('chases, catches and in the end lets go of a thief who stands still', () => {
    for (const seed of [1, 2, 3]) {
      const w = noon(seed), p = w.players[0]; p.purse = 40; put(p, -14, 3); wrong(w, p, 'thief', 1, 30); let caught = false, free = false, splats = 0;
      for (let t = 0; t < 60 * 100 && !free; t++) { step(w, [still]); for (const e of w.events) { if (e.kind === 'caught') { caught = true; expect(p.purse).toBe(0); expect(e.n).toBe(40); } if (e.kind === 'free') free = true; if (e.kind === 'splat' && e.n === 1) splats++; } }
      expect(caught, 'caught').toBe(true); expect(free, 'let go').toBe(true); expect(splats, 'hit by vegetables').toBeGreaterThan(2); expect(w.cry.on).toBe(false); expect(w.folk.every((f) => f.mode === 'live' || f.mode === 'dodge')).toBe(true);
    }
  });
  it('gives up on one who gallops for the hills', () => {
    const w = noon(2), p = w.players[0]; mount(w, p, w.horses[0]); wrong(w, p, 'thief', 1, 25); let away = false, caught = false;
    const way = [[-20, 0], [-60, 0], [-100, -3], [-104, 30], [-85, 58], [-60, 85], [-30, 100], [0, 98], [30, 92]]; let i = 0;
    for (let t = 0; t < 60 * 90 && !away; t++) { const [x, z] = way[i]; if (Math.hypot(x - p.x, z - p.z) < 6 && i < way.length - 1) i++; step(w, [{ mx: x - p.x, mz: z - p.z, run: true }]); for (const e of w.events) { if (e.kind === 'away') away = true; if (e.kind === 'caught') caught = true; } }
    expect(caught).toBe(false); expect(away).toBe(true);
  });
  it('can be bought off', () => {
    const w = noon(), p = w.players[0], [r] = alone(w, [['Jory Pike', -10, 3]]); p.purse = 50; put(p, -13, 3); wrong(w, p, 'thief', 1, 30); let paid = false;
    for (let t = 0; t < 600 && !paid; t++) { step(w, [{ ...still, use: p.offer?.use === 'fine' }]); paid = w.events.some((e) => e.kind === 'coin'); }
    expect(paid).toBe(true); expect(p.purse).toBe(42); expect(w.cry.on).toBe(false); expect(r.knows).toBe(false);
  });
  it('leaves everyone fit to carry on after any amount of trouble', () => {
    const w = createWorld(9), p = w.players[0]; for (let t = 0; t < 60 * 400; t++) { const near = w.folk.filter((f) => !f.inside).sort((a, b) => Math.hypot(a.x - p.x, a.z - p.z) - Math.hypot(b.x - p.x, b.z - p.z))[0]; step(w, [{ mx: near ? near.x - p.x : 1, mz: near ? near.z - p.z : 0, run: t % 400 < 200, hit: t % 47 === 0, shove: t % 61 === 0, use: t % 97 === 0, whistle: t % 1501 === 0 }]); }
    for (const o of [p, ...w.folk, ...w.horses]) for (const v of [o.x, o.z, o.facing, o.speed]) expect(Number.isFinite(v)).toBe(true);
    expect(JSON.parse(JSON.stringify(w))).toEqual(w);
  });
});

describe('horses', () => {
  it('comes when whistled for', () => { const w = noon(), p = w.players[0], h = w.horses[0]; put(p, -30, 27); step(w, [{ ...still, whistle: true }]); run(w, 60 * 40); expect(Math.hypot(h.x - p.x, h.z - p.z)).toBeLessThan(4); });
  it('gallops faster than anybody runs, and turns wide', () => {
    const w = noon(), p = w.players[0], h = w.horses[0]; w.folk = []; h.x = h.px = -60; h.z = h.pz = 0; h.facing = 1.57; mount(w, p, h); run(w, 60 * 5, () => ({ mx: 1, mz: 0, run: true })); expect(p.speed).toBeGreaterThan(GALLOP * 0.9);
    const x = p.x; run(w, 30, () => ({ mx: -1, mz: 0.1, run: true })); expect(p.x).toBeGreaterThan(x);
  });
  it('people jump clear of it', () => {
    let hit = 0; for (let i = 0; i < 10; i++) { const w = noon(i + 1), p = w.players[0], h = w.horses[0], [f] = alone(w, [['Hamo Thackeray', 10, 0]]); f.facing = i; h.x = h.px = -30; h.z = h.pz = 0; h.facing = 1.57; mount(w, p, h); for (let t = 0; t < 60 * 6; t++) { step(w, [{ mx: 1, mz: 0, run: true }]); if (f.act === 'down') { hit++; break; } } }
    expect(hit).toBeLessThan(2);
  });
});
