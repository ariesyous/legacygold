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
/** Told off once already today, so the next small thing starts a chase. */
const known = (w: World) => { w.players[0].slip = 99; };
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
    const w = noon(), p = w.players[0]; alone(w, [['Aldous Finch', 0, 0]]); w.folk[0].facing = -1.57; put(p, -8, 0); known(w);
    expect(wrong(w, p, 'thief', 1, 0)).toBe(true); run(w, 150); expect(w.cry.on).toBe(true); put(p, -100, 60); run(w, 60 * 20); expect(w.cry.on).toBe(false); expect(w.folk[0].wary).toBeGreaterThan(0);
  });
  it('chases, catches and in the end lets go of a thief who stands still', () => {
    for (const seed of [1, 2, 3]) {
      const w = noon(seed), p = w.players[0]; p.purse = 40; put(p, -14, 3); known(w); wrong(w, p, 'thief', 1, 30); let caught = false, free = false, splats = 0;
      for (let t = 0; t < 60 * 100 && !free; t++) { step(w, [still]); for (const e of w.events) { if (e.kind === 'caught') { caught = true; expect(p.purse).toBe(0); expect(e.n).toBe(40); } if (e.kind === 'free') free = true; if (e.kind === 'splat' && e.n === 1) splats++; } }
      expect(caught, 'caught').toBe(true); expect(free, 'let go').toBe(true); expect(splats, 'hit by vegetables').toBeGreaterThan(2); expect(w.cry.on).toBe(false); expect(w.folk.every((f) => f.mode === 'live' || f.mode === 'dodge')).toBe(true);
    }
  });
  it('gives up on one who gallops for the hills', () => {
    const w = noon(2), p = w.players[0]; mount(w, p, w.horses[0]); known(w); wrong(w, p, 'thief', 1, 25); let away = false, caught = false;
    const way = [[-20, 0], [-60, 0], [-100, -3], [-104, 30], [-85, 58], [-60, 85], [-30, 100], [0, 98], [30, 92]]; let i = 0;
    for (let t = 0; t < 60 * 90 && !away; t++) { const [x, z] = way[i]; if (Math.hypot(x - p.x, z - p.z) < 6 && i < way.length - 1) i++; step(w, [{ mx: x - p.x, mz: z - p.z, run: true }]); for (const e of w.events) { if (e.kind === 'away') away = true; if (e.kind === 'caught') caught = true; } }
    expect(caught).toBe(false); expect(away).toBe(true);
  });
  it('can be bought off', () => {
    const w = noon(), p = w.players[0], [r] = alone(w, [['Jory Pike', -10, 3]]); p.purse = 50; put(p, -13, 3); known(w); wrong(w, p, 'thief', 1, 30); let paid = false;
    for (let t = 0; t < 600 && !paid; t++) { step(w, [{ ...still, use: p.offer?.use === 'fine' }]); paid = w.events.some((e) => e.kind === 'coin'); }
    expect(paid).toBe(true); expect(p.purse).toBe(42); expect(w.cry.on).toBe(false); expect(r.knows).toBe(false);
  });
  it('leaves everyone fit to carry on after any amount of trouble', () => {
    const w = createWorld(9), p = w.players[0]; for (let t = 0; t < 60 * 400; t++) { const near = w.folk.filter((f) => !f.inside).sort((a, b) => Math.hypot(a.x - p.x, a.z - p.z) - Math.hypot(b.x - p.x, b.z - p.z))[0]; step(w, [{ mx: near ? near.x - p.x : 1, mz: near ? near.z - p.z : 0, run: t % 400 < 200, hit: t % 47 === 0, shove: t % 61 === 0, use: t % 97 === 0, using: t % 97 < 40, jump: t % 71 === 0, whistle: t % 1501 === 0 }]); }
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

describe('small wrongs', () => {
  /** Behind Aldous, close enough to reach his purse, with Nell watching. */
  const behind = () => { const w = noon(), p = w.players[0], [a, n] = alone(w, [['Aldous Finch', 0, 0], ['Nell Hob', -6, 0]]); w.bandits = []; a.chat = n.chat = 0; a.facing = a.pf = 1.57; n.facing = n.pf = 1.57; put(p, -1.1, 0); p.facing = p.pf = 1.57; step(w, [still]); expect(p.offer?.use).toBe('pocket'); return { w, p, a, n }; };
  it('a tap never breaks the law, and says hello instead', () => {
    const { w, p, a } = behind(), had = a.pocket; step(w, [{ ...still, use: true, using: true }]); run(w, 5, () => ({ ...still, using: true })); run(w, 60);
    expect(a.pocket).toBe(had); expect(p.purse).toBe(12); expect(a.chat).toBe(p.id); expect(p.slip).toBe(0);
  });
  it('holding it down does, and being seen the first time only earns a telling-off', () => {
    const { w, p, a, n } = behind(), had = a.pocket; step(w, [{ ...still, use: true, using: true }]); run(w, 40, () => ({ ...still, using: true })); expect(a.pocket).toBeLessThan(had);
    run(w, 300); expect(w.cry.on).toBe(false); expect(n.wary).toBeGreaterThan(0); expect(p.slip).toBeGreaterThan(0);
    wrong(w, p, 'thief', 1, 30); run(w, 120); expect(w.cry.on).toBe(true);
  });
  it('serious ones raise the street at once', () => { const { w, p } = behind(); wrong(w, p, 'thief', 2, 0); run(w, 120); expect(w.cry.on).toBe(true); });
});

describe('jumping', () => {
  const leap = (x: number, z: number, mx: number, mz: number, when: (d: number) => boolean, far = 5) => { const w = noon(), p = w.players[0]; w.folk = []; w.bandits = []; w.horses = []; put(p, x, z); let done = false, top = 0; for (let t = 0; t < 240; t++) { const d = Math.hypot(p.x - x, p.z - z), go = !done && when(d); if (go) done = true; step(w, [{ mx, mz, run: true, jump: go }]); top = Math.max(top, p.up); if (d > far) break; } return { p, top }; };
  // The graveyard fence runs along x = -76 from z = 9.6 to 24, and the back of the tavern is a wall.
  it('clears a fence that walking does not', () => {
    expect(leap(-79, 16.5, 1, 0, () => false).p.x).toBeLessThan(-76); const over = leap(-79, 16.5, 1, 0, (d) => d > 1.5, 4.5); expect(over.p.x).toBeGreaterThan(-75.6); expect(over.top).toBeGreaterThan(1);
  });
  it('does not clear a wall', () => { const q = leap(-7.5, 26, 0, -1, (d) => d > 2); expect(q.p.z).toBeGreaterThan(22); });
  it('comes down where it should, on a barrel or on the ground', () => {
    const w = noon(), p = w.players[0]; w.folk = []; w.bandits = []; put(p, 0, 0); step(w, [{ ...still, jump: true }]); run(w, 90); expect(p.up).toBe(0); expect(p.vy).toBe(0);
    put(p, 51.6, 8.35); for (let t = 0; t < 90; t++) step(w, [{ mx: 0, mz: t < 20 ? 0.9 : 0, run: false, jump: t === 0 }]); expect(p.up).toBeCloseTo(0.95, 2); run(w, 40, () => ({ mx: 0, mz: -1, run: false })); expect(p.up).toBe(0);
  });
  it('works from the saddle, for horse and rider', () => {
    const w = noon(), p = w.players[0], h = w.horses[0]; w.folk = []; w.bandits = []; put(h, -92, 16.5); h.facing = h.pf = 1.57; mount(w, p, h); let done = false;
    for (let t = 0; t < 300 && h.x < -73; t++) { const go = !done && h.x > -79.5; if (go) done = true; step(w, [{ mx: 1, mz: 0, run: true, jump: go }]); if (h.up > 0.5) expect(p.up).toBe(h.up); } expect(h.x).toBeGreaterThan(-74);
  });
});
