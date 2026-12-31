import { describe, expect, it } from 'vitest';
import { BOSSES, OUTLAW } from '../src/sim/bandits';
import { FIRST, rouse } from '../src/sim/folk';
import { loose, QUIVER, WHOLE, wound } from '../src/sim/fight';
import { settle } from '../src/sim/bodies';
import { mount } from '../src/sim/horse';
import { CAMPS, FLETCHER, COUNTERS } from '../src/sim/town';
import type { Arm, Folk, InputFrame, World } from '../src/sim/types';
import { createWorld, step } from '../src/sim/world';

const still: InputFrame = { mx: 0, mz: 0, run: false };
const run = (w: World, n: number, f: (t: number) => InputFrame = () => still) => { for (let t = 0; t < n; t++) step(w, [f(t)]); return w; };
const noon = (seed = 1) => { const w = createWorld(seed); w.sky.hour = 10; w.sky.rate = 0; w.sky.turn = -1; return w; };
const put = (o: { x: number; z: number; px: number; pz: number }, x: number, z: number) => { o.x = o.px = x; o.z = o.pz = z; };
/** Only these people, standing in an empty street, doing nothing. */
function alone(w: World, at: [string, number, number][]) { w.folk = w.folk.filter((f) => at.some(([n]) => n === f.name)); for (const [n, x, z] of at) { const f = w.folk.find((q) => q.name === n)!; rouse(f); put(f, x, z); f.chatT = 9999; f.chat = f.id; f.mode = 'live'; } return at.map(([n]) => w.folk.find((q) => q.name === n)!); }
const armed = (w: World) => { const p = w.players[0]; p.out = true; return p; };

describe('a sword', () => {
  it('has to be drawn first', () => { const w = noon(), p = w.players[0]; expect(p.out).toBe(false); step(w, [{ ...still, draw: true }]); expect(p.out).toBe(true); run(w, 30); step(w, [{ ...still, draw: true }]); expect(p.out).toBe(false); });
  it('hits what is in front, and nothing behind or out of reach', () => {
    const w = noon(), p = armed(w); w.bandits = []; const [a, b, c] = alone(w, [['Hamo Thackeray', 0, 1.2], ['Nell Hob', 0, -1.2], ['Tam Quill', 0, 4]]); put(p, 0, 0); p.facing = 0; const was = [a, b, c].map((f) => f.hp);
    step(w, [{ ...still, hit: true }]); run(w, 12); expect(a.hp).toBeLessThan(was[0]); expect(b.hp).toBe(was[1]); expect(c.hp).toBe(was[2]);
  });
  it('makes up to three quick swings in a row, and the last one throws them back', () => {
    const w = noon(), p = armed(w); w.folk = []; w.bandits = []; const seen = new Set<number>(); let n = 0; for (let t = 0; t < 70; t++) { step(w, [{ ...still, hit: t % 8 === 0 && t < 48 }]); if (p.act === 'slash') seen.add(p.swing); n += w.events.filter((e) => e.kind === 'slash').length; }
    expect([...seen]).toEqual([0, 1, 2]); expect(n).toBe(3);
  });
  it('works from the saddle', () => { const w = noon(), p = armed(w); w.bandits = []; const [a] = alone(w, [['Hamo Thackeray', 1.6, 0.4]]); put(p, 0, 0); put(w.horses[0], 0, 0); w.horses[0].facing = 0; mount(w, p, w.horses[0]); const was = a.hp; step(w, [{ ...still, hit: true }]); run(w, 30); expect(a.hp).toBeLessThan(was); });
});

describe('fists', () => {
  it('never kill anybody', () => {
    const w = noon(), p = w.players[0], [a] = alone(w, [['Hamo Thackeray', 0, 1]]); w.bandits = []; put(p, 0, 0); p.facing = 0; let down = 0;
    for (let i = 0; i < 60; i++) { put(p, a.x, a.z - 1); w.cry.on = false; p.held = 0; step(w, [{ mx: 0, mz: 0.01, run: false, hit: true }]); run(w, 24); if (a.act === 'down') down++; } expect(down).toBeGreaterThan(0); expect(a.dead).toBe(0); expect(a.hp).toBeGreaterThan(0);
  });
});

describe('arrows', () => {
  it('stop at walls, and hurt whoever is in the open', () => {
    const w = noon(), p = w.players[0], [a] = alone(w, [['Hamo Thackeray', -7.5, 27]]); w.bandits = []; put(p, -7.5, 4); loose(w, p, 0, 0.05, 40, 5); run(w, 120); expect(a.dead).toBe(0); expect(a.hp).toBe(4); expect(w.arrows.every((q) => q.z < 11)).toBe(true);
    put(a, -7.5, -6); put(p, -7.5, 4); loose(w, p, Math.PI, 0, 40, 5); run(w, 60); expect(a.dead).toBeGreaterThan(0);
  });
  it('are used up, can be picked up again, and can be bought', () => {
    const w = noon(), p = w.players[0]; w.bandits = []; w.cry.on = false; const keeper = w.folk.find((f) => f.name === 'Ysolt Reed')!; put(p, 0, -1.5); p.arm = 'bow'; p.out = true; run(w, 40, (t) => ({ ...still, aim: true, yaw: Math.PI / 2, pitch: 0, fire: t === 39 })); run(w, 90); expect(p.arrows).toBe(QUIVER - 1); expect(w.arrows.length).toBe(1);
    put(p, w.arrows[0].x, w.arrows[0].z); run(w, 90); expect(p.arrows).toBe(QUIVER); expect(w.arrows.length).toBe(0);
    w.sky.rate = 0; run(w, 60 * 60); w.jobs = []; expect(keeper.there).toBe(true); put(p, COUNTERS[FLETCHER].x, COUNTERS[FLETCHER].z); step(w, [still]); expect(p.offer?.use).toBe('buy'); step(w, [{ ...still, use: true }]); expect(p.arrows).toBe(QUIVER + 6); expect(p.purse).toBe(8);
  });
  it('do nothing at all without any left', () => { const w = noon(), p = w.players[0]; p.arrows = 0; p.arm = 'bow'; p.out = true; run(w, 60, (t) => ({ ...still, aim: true, yaw: 0, fire: t % 20 === 19 })); run(w, 5); expect(w.arrows.length).toBe(0); });
});

describe('the dead', () => {
  const kill = (w: World, f: Folk) => wound(w, f, { id: 1, x: f.x + 1, z: f.z, name: 'You' }, 99, 0, 0);
  it('stay dead, are buried by name, and somebody new takes the work', () => {
    const w = noon(5), f = w.folk.find((q) => q.name === 'Aldous Finch')!, id = f.id; w.players[0].x = 120; w.players[0].z = 0; w.bandits = []; kill(w, f); expect(f.dead).toBeGreaterThan(0); run(w, 60 * 60); expect(f.name).toBe('Aldous Finch'); expect(f.inside).toBe(true); expect(w.graves.map((g) => g.name)).toEqual(['Aldous Finch']);
    run(w, 60 * 1000); expect(f.id).toBe(id); expect(f.dead).toBe(0); expect(f.name).not.toBe('Aldous Finch'); expect(f.trade).toBe('merchant'); expect(f.there).toBe(true); expect(w.folk.filter((q) => q.name === 'Aldous Finch').length).toBe(0);
  });
  it('cannot be paid for', () => {
    const w = noon(), p = w.players[0], [a] = alone(w, [['Hamo Thackeray', 0, 1], ['Jory Pike', 6, 0], ['Nell Hob', -6, 0]]); w.bandits = []; p.purse = 900; put(p, 0, 0); kill(w, a); expect(w.cry.blood).toBe(2); let fine = false; for (let t = 0; t < 600; t++) { step(w, [still]); if (p.offer?.use === 'fine') fine = true; } expect(fine).toBe(false);
  });
  it('make room for another stranger, who starts again', () => {
    const w = noon(3), p = w.players[0]; w.sky.rate = 24 / 480; p.purse = 500; p.arrows = 1; p.deeds = { folk: 1, bandits: 0, victim: 'Nell Hob' }; wound(w, p, { id: OUTLAW, x: 0, z: 0, name: 'Red Mab' }, 99, 0, 0); let words = ''; for (let t = 0; t < 60 * 5; t++) { step(w, [still]); for (const e of w.events) if (e.kind === 'died') words = e.s; }
    expect(words).toContain('Red Mab'); expect(p.dead).toBe(0); expect(p.hp).toBe(WHOLE); expect(p.purse).toBe(12); expect(p.arrows).toBe(QUIVER); expect(p.look).toBe(1); expect(w.sky.hour).toBeGreaterThan(7.3); expect(w.sky.hour).toBeLessThan(8); expect(w.tale).toEqual({ kind: 'murder', victim: 'Nell Hob' });
  });
});

describe('a bare blade', () => {
  it('clears a space and gets you followed, but is no crime by itself', () => {
    const w = noon(), p = armed(w), [r, n] = alone(w, [['Jory Pike', 6, 0], ['Nell Hob', 0, 2.5]]); w.bandits = []; r.facing = -1.57; n.facing = Math.PI; put(p, 0, 0); let warned = 0; for (let t = 0; t < 60 * 4; t++) { step(w, [still]); r.chatT = 0; if (w.events.some((e) => e.kind === 'note')) warned++; } expect(warned).toBe(1); expect(w.cry.on).toBe(false); expect(Math.hypot(n.x, n.z)).toBeGreaterThan(3.5); expect(r.mode).toBe('nag'); run(w, 60 * 30); expect(w.cry.on).toBe(false); expect(r.mode).toBe('live');
  });
});

describe('an accident', () => {
  it('in a fight with bandits is forgiven once', () => {
    const w = noon(), p = armed(w), [n] = alone(w, [['Hamo Thackeray', 0, 1.5]]); n.hp = 99; put(p, 0, 0); w.bandits = w.bandits.slice(0, 1); const b = w.bandits[0]; b.inside = false; b.mode = 'chase'; b.stun = 999; put(b, 8, 0);
    wound(w, n, p, 1, 0, 0); expect(w.cry.who).toBe(0); expect(p.spared).toBeGreaterThan(0); wound(w, n, p, 1, 0, 0); expect(w.cry.blood).toBe(1);
  });
});

/** Walks up to the nearest one and keeps attacking. `far` picks something that shoots, and `sharp` answers blows as they come. */
function brawl(seed: number, foes: number[], arm: Arm = 'sword', sharp = false) {
  const w = noon(seed), p = armed(w), far = arm === 'bow' || arm === 'pistol' || arm === 'long'; p.arm = arm; w.folk = []; const c = CAMPS[0]; w.bandits = w.bandits.filter((b) => foes.includes(b.id - OUTLAW)); for (const b of w.bandits) { b.camp = 0; b.inside = false; } const way = seed * 2.4, beat = 13 + (seed % 5) * 3; put(p, c.x + Math.sin(way) * 15, c.z + Math.cos(way) * 15); settle(p); let t = 0;
  w.bandits.forEach((b, i) => { const a = i * 1.7 + seed, r = 2.5 + ((seed * 7 + i * 3) % 5) * 0.7; put(b, c.x + Math.sin(a) * r, c.z + Math.cos(a) * r); settle(b); });
  for (; t < 60 * 90; t++) {
    const b = w.bandits.filter((q) => !q.dead).sort((a, z) => Math.hypot(a.x - p.x, a.z - p.z) - Math.hypot(z.x - p.x, z.z - p.z))[0]; if (!b) return { won: true, hp: p.hp, t }; if (p.dead) return { won: false, hp: 0, t }; const d = Math.hypot(b.x - p.x, b.z - p.z);
    if (sharp && w.bandits.some((q) => q.act === 'strike' && q.t > 0.4 && q.t < 0.45 && Math.hypot(q.x - p.x, q.z - p.z) < 2.6)) { step(w, [{ ...still, hit: true }]); continue; }
    // About as steady as a person: a shot every so often, not always on the mark.
    if (far && (d > 2 || t % 90 > 45)) { const off = Math.sin(t * 1.7 + seed) * 0.045; step(w, [{ mx: d > 25 ? b.x - p.x : 0, mz: d > 25 ? b.z - p.z : 0, run: false, aim: true, yaw: Math.atan2(b.x - p.x, b.z - p.z) + off, pitch: -0.02, fire: t % 48 === 47 }]); continue; }
    step(w, [{ mx: d > 1.3 ? b.x - p.x : 0, mz: d > 1.3 ? b.z - p.z : 0, run: d > 3, fire: d < 2 && t % beat === 0 }]);
  }
  return { won: false, hp: p.hp, t };
}
const wins = (foes: number[], arm: Arm = 'sword', sharp = false) => { let n = 0; for (let s = 1; s <= 24; s++) if (brawl(s, foes, arm, sharp).won) n++; return n / 24; };
describe('bandits', () => {
  it('are easy alone, fair in pairs, and usually too much four at a time', () => {
    const table: Record<string, number[]> = {}; for (const arm of ['knife', 'sword', 'bow', 'pistol', 'long'] as Arm[]) table[arm] = [[0], [0, 1], [0, 1, 2, 3]].map((f) => wins(f, arm)); table.counter = [[0, 1], [0, 1, 2, 3]].map((f) => wins(f, 'sword', true)); if ((globalThis as { process?: { env: Record<string, string> } }).process?.env.TABLE) console.log(JSON.stringify(table));
    for (const arm of ['knife', 'sword', 'pistol', 'long']) { expect(table[arm][0], arm).toBeGreaterThan(0.85); expect(table[arm][1], arm).toBeGreaterThan(0.4); expect(table[arm][2], arm).toBeLessThan(0.6); } expect(table.counter[1]).toBeGreaterThan(table.sword[2]);
  });
  it('leave the town alone', () => { const w = noon(2); run(w, 60 * 60); for (const b of w.bandits) if (!b.inside) expect(Math.hypot(b.x, b.z)).toBeGreaterThan(68); expect(w.folk.every((f) => !f.dead)).toBe(true); });
  it('wait on the trail after dark, and only then', () => {
    const tryAt = (hour: number) => { let n = 0; for (let s = 1; s <= 6; s++) { const w = noon(s), p = w.players[0]; w.sky.hour = hour; w.trouble = { road: 0, raid: 9999 }; for (let t = 0; t < 60 * 60 && !p.dead; t++) { const a = 1.57 + t * 0.0003, r = 101; if (t % 60 === 0) put(p, Math.sin(a) * r, Math.cos(a) * r); step(w, [still]); if (w.events.some((e) => e.s === 'Ambush!')) { n++; break; } } } return n; };
    expect(tryAt(23)).toBeGreaterThan(3); expect(tryAt(12)).toBe(0);
  });
  it('are replaced once the camp has been left alone for some days', () => { const w = noon(4), p = w.players[0]; for (const b of w.bandits) if (b.camp === 0 && !BOSSES[b.id]) wound(w, b, p, 99, 0, 0); put(p, 0, 0); w.folk = []; expect(w.bandits.filter((b) => b.camp === 0 && !b.dead).length).toBe(1); run(w, 60 * 1520); expect(w.bandits.filter((b) => b.camp === 0 && !b.dead && !b.inside).length).toBe(5); });
});

it('any amount of fighting leaves the world whole, and the same every time', () => {
  const mad = (t: number): InputFrame => ({ mx: Math.sin(t / 300), mz: Math.cos(t / 220), run: t % 500 < 350, hit: t % 19 === 0, draw: t % 1700 === 5, aim: t % 900 > 700 && t % 900 < 760, yaw: t / 100, pitch: 0.02, use: t % 83 === 0, whistle: t % 1300 === 0 });
  const a = run(createWorld(11), 60 * 200, mad), b = run(createWorld(11), 60 * 200, mad); expect(a).toEqual(b); expect(JSON.parse(JSON.stringify(a))).toEqual(a);
  for (const o of [...a.players, ...a.folk, ...a.bandits, ...a.horses]) for (const v of [o.x, o.z, o.facing, o.speed]) expect(Number.isFinite(v)).toBe(true); expect(a.folk.every((f, i) => f.id === FIRST + i)).toBe(true);
});
