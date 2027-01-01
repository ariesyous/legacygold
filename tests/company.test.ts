import { describe, expect, it } from 'vitest';
import old from './save9.json?raw';
import { pack, unpack, VERSION } from '../src/save';
import { caught, wrong } from '../src/sim/crime';
import { alone, arrive, depart, FRIENDS, HOST, onto, sought } from '../src/sim/company';
import { DUEL } from '../src/sim/bandits';
import { accept } from '../src/sim/duel';
import { SLOW } from '../src/sim/feel';
import { wound } from '../src/sim/fight';
import { rouse } from '../src/sim/folk';
import { hallBy } from '../src/sim/halls';
import { mount } from '../src/sim/horse';
import { through } from '../src/sim/rooms';
import { spotOf } from '../src/sim/town';
import type { InputFrame, Player, World } from '../src/sim/types';
import { createWorld, step } from '../src/sim/world';

const still: InputFrame = { mx: 0, mz: 0, run: false }, tap: InputFrame = { ...still, use: true };
const noon = (seed = 1) => { const w = createWorld(seed); w.sky.hour = 11; w.sky.rate = 0; w.sky.turn = -1; w.trouble = { road: 1e9, raid: 1e9 }; w.bandits.forEach((b) => { b.inside = true; b.back = 1e9; }); return w; };
const put = (o: { x: number; z: number; px: number; pz: number }, x: number, z: number) => { o.x = o.px = x; o.z = o.pz = z; };
const run = (w: World, n: number, f: InputFrame[] | ((t: number) => InputFrame[]) = []) => { for (let t = 0; t < n; t++) step(w, typeof f === 'function' ? f(t) : f); };
const pair = (seed = 1) => { const w = noon(seed), a = w.players[0], b = arrive(w, 'k1', 'Sam'); a.name = 'Ada'; return { w, a, b }; };
/** Everybody out of the way but one, who is looking. */
const witness = (w: World, x: number, z: number) => { const f = w.folk.find((q) => q.trade === 'digger')!; for (const o of w.folk) if (o !== f) { o.inside = true; } rouse(f); f.inside = false; put(f, x, z); return f; };

describe('somebody comes to play', () => {
  it('beside whoever they came to see, with a horse, and is remembered', () => {
    const { w, a, b } = pair(); expect(b.id).toBe(HOST + 1); expect(Math.hypot(a.x - b.x, a.z - b.z)).toBeLessThan(7); const h = w.horses.find((q) => q.owner === b.id)!; expect(h).toBeTruthy(); expect(Math.hypot(h.x - a.x, h.z - a.z)).toBeLessThan(12); expect(b.look % 5).not.toBe(a.look % 5);
    b.purse = 77; b.sack = [{ kind: 1, town: 0 }]; mount(w, b, h); run(w, 30); const n = w.horses.length; depart(w, b.id); expect(w.players.length).toBe(1); expect(w.horses.length).toBe(n - 1); run(w, 60);
    const c = arrive(w, 'k1', 'Sam'); expect(c.id).toBe(b.id); expect(c.purse).toBe(77); expect(c.sack.length).toBe(1); expect(c.horse).toBe(0); expect(arrive(noon(), 'other', 'Jo').purse).toBe(12);
  });
  it('however many there have been', () => { const w = noon(); for (let i = 0; i < FRIENDS + 4; i++) { w.day = i; const p = arrive(w, `k${i}`, 'Jo'); p.purse = i; depart(w, p.id); } expect(w.friends.length).toBe(FRIENDS); expect(arrive(w, `k${FRIENDS + 3}`, 'Jo').purse).toBe(FRIENDS + 3); expect(arrive(noon(), 'k0', 'Jo').purse).toBe(12); });
  it('indoors too, and is put outside rather than in a wall', () => { const w = noon(), a = w.players[0]; through(w, a, hallBy(spotOf('in3'))!, true); const b = arrive(w, 'k', 'Sam'); expect(b.z).toBeLessThan(900); run(w, 120); depart(w, b.id); });
  it('and is not kept in the game, but what they own is', () => {
    const { w, a, b } = pair(), h = w.horses.at(-1)!; b.purse = 41; mount(w, a, h); run(w, 5); const before = JSON.stringify(w.players.length), s = pack(w), back = unpack(s)!; expect(back).not.toBeNull(); expect(back.players.length).toBe(1); expect(back.players[0].horse).toBe(0); expect(back.friends[0].p.purse).toBe(41); expect(JSON.stringify(w.players.length)).toBe(before); expect(a.horse).toBe(h.id);
    expect(arrive(back, 'k1', 'Sam').purse).toBe(41); expect(alone(createWorld(3)).players.length).toBe(1);
  });
  it('to a game from before anybody could', () => { const q = JSON.parse(old); expect(q.v).toBe(9); const w = unpack(old)!; expect(w).not.toBeNull(); expect(JSON.parse(pack(w)).v).toBe(VERSION); expect(w.players[0].purse).toBe(188); expect(w.friends).toEqual([]); const b = arrive(w, 'k', 'Sam'); run(w, 600); expect(Number.isFinite(b.x)).toBe(true); });
});

describe('the law and two of them', () => {
  const both = () => { const { w, a, b } = pair(), f = witness(w, 0, 6); put(a, 2, 2); put(b, -3, 2); f.facing = Math.PI; wrong(w, a, 'blood', 3, 20); wrong(w, b, 'thief', 2, 20); run(w, 120); return { w, a, b, f }; };
  it('is after both, and neither is charged for the other', () => { const { w, a, b } = both(); expect(w.cry.on).toBe(true); expect(sought(w, a)).toBe(true); expect(sought(w, b)).toBe(true); expect(a.price[0]).toBeGreaterThan(0); expect(b.price[0]).toBeGreaterThan(0); expect(a.price[0]).not.toBe(b.price[0]); });
  it('goes for whoever can be seen, so one can draw them off', () => { const { w, a, b, f } = both(); onto(w, a); put(a, 100, 80); f.facing = 0; let who = 0; run(w, 90, () => { put(b, f.x, f.z - 4); f.facing = Math.PI; who = w.cry.who; return []; }); expect(who).toBe(b.id); });
  it('goes on after the other when one is taken', () => { const { w, a, b } = both(); const n = b.price[0]; caught(w, a); expect(w.cry.on).toBe(true); expect(w.cry.who).toBe(b.id); expect(sought(w, a)).toBe(false); expect(b.price[0]).toBe(n); expect(a.price[0]).toBe(0); run(w, 30); });
  it('is over when the other leaves, if that was who they wanted', () => { const { w, a, b } = pair(), f = witness(w, 0, 6); put(a, 60, 60); put(b, 0, 2); f.facing = Math.PI; wrong(w, b, 'thief', 2, 20); run(w, 100); expect(w.cry.who).toBe(b.id); depart(w, b.id); expect(w.cry.on).toBe(false); run(w, 120); expect(w.folk.some((q) => q.mode === 'chase')).toBe(false); });
  it('loses them both at once, and says so to both', () => { const { w, a, b } = both(); put(a, 100, 80); put(b, 104, 80); const told = new Set<number>(); run(w, 60 * 60, () => { for (const e of w.events) if (e.kind === 'away') told.add(e.who); return []; }); expect(w.cry.on).toBe(false); expect(told).toEqual(new Set([a.id, b.id])); });
});

describe('time and two of them', () => {
  const bed = (w: World, p: Player) => { const h = hallBy(spotOf('in6'))!; through(w, p, h, true); put(p, h.hire!.x, h.hire!.z); w.sky.hour = 22; };
  it('one can sleep for both, unless the other is in trouble', () => {
    const { w, a, b } = pair(); bed(w, a); put(b, 3, 3); b.calm = 0; run(w, 2); expect(a.offer).toMatchObject({ use: 'info', text: 'Not while Sam is in trouble' }); b.calm = 99; const day = w.day, at = [b.x, b.z]; run(w, 2); expect(a.offer?.use).toBe('sleep'); step(w, [tap]); expect(w.day).toBe(day + 1); expect(w.events.filter((e) => e.kind === 'slept').map((e) => e.who).sort()).toEqual([a.id, b.id]); expect([b.x, b.z]).toEqual(at);
  });
  it('dying, or a cell, costs the other nothing', () => {
    const { w, a, b } = pair(); put(b, 40, 30); w.sky.hour = 14; const day = w.day; wound(w, a, { id: 700, x: 0, z: 0, name: 'Nell' }, 99, 0, 0); expect(a.dead).toBeGreaterThan(0); run(w, 240); expect(a.dead).toBe(0); expect(a.name).toBe('Ada'); expect(w.sky.hour).toBe(14); expect(w.day).toBe(day); expect(Math.hypot(b.x - 40, b.z - 30)).toBeLessThan(1); expect(w.packs.some((q) => q.owner === a.id)).toBe(true); expect(w.graves.some((g) => g.name === 'Ada')).toBe(true);
    b.price[0] = 60; w.cry.on = true; w.cry.who = b.id; w.cry.blood = 1; w.cry.known = true; caught(w, b); expect(w.day).toBe(day); expect(w.sky.hour).toBe(14); expect(b.price[0]).toBe(0); expect(w.cry.on).toBe(false);
  });
  it('a duel gives as long to draw as it would in slow motion', () => { const ready = (two: boolean) => { const w = noon(3), p = w.players[0], b = w.bandits.find((q) => q.camp === DUEL)!; if (two) arrive(w, 'k', 'Sam'); b.inside = false; w.duel = { ...w.duel, stage: 'wait', town: 0, stake: 20 }; p.purse = 50; accept(w, p); w.duel.bell = 0.1; run(w, 10); expect(w.duel.stage).toBe('draw'); return w.duel.ready; }; expect(ready(true) * SLOW.duel).toBeGreaterThan(0.8); expect(ready(false)).toBeLessThan(1.5); expect(ready(true)).toBeGreaterThan(2.5); });
});

describe('friends', () => {
  const duelling = (feud: boolean, arm: 'sword' | 'pistol') => { const { w, a, b } = pair(); w.folk.forEach((f) => { f.inside = true; }); w.feud = feud; put(a, 0, 3); put(b, 0, arm === 'sword' ? 4.4 : 9); a.arm = arm; a.out = true; run(w, 200, (t) => [{ ...still, yaw: 0, pitch: 0, aim: arm === 'pistol', fire: t % 40 === 30 }, still]); return b; };
  it('cannot hurt each other unless they have said so', () => { for (const arm of ['sword', 'pistol'] as const) { expect(duelling(false, arm).hp, arm).toBe(10); const b = duelling(true, arm); expect(b.hp < 10 || b.dead > 0 || b.purse !== 12 || b.calm < 9, arm).toBe(true); } });
  it('both play, day after day, and the world survives it', () => {
    for (const seed of [1, 2]) { let w = createWorld(seed); arrive(w, 'k', 'Sam'); w.feud = seed > 1; let r = seed * 99; const rnd = () => (r = (r * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff; const turn = [0, 0];
      for (let t = 0; t < 60 * 240; t++) { step(w, w.players.map((_, i) => { if (rnd() < 0.02) turn[i] = rnd() * 6.3; return { mx: Math.sin(turn[i]), mz: Math.cos(turn[i]), run: i === 0, yaw: turn[i], pitch: 0, aim: t % 900 > 800, fire: rnd() < 0.01, use: rnd() < 0.03, using: rnd() < 0.5, whistle: rnd() < 0.002, pick: rnd() < 0.005 ? Math.floor(rnd() * 6) : undefined, mask: rnd() < 0.001 }; })); for (const p of w.players) expect(Number.isFinite(p.x + p.z + p.hp + p.purse)).toBe(true); if (t % 3600 === 3599) { const q = unpack(pack(w)); expect(q).not.toBeNull(); if (t > 9000) { w = q!; arrive(w, 'k', 'Sam'); } } }
      expect(w.players.length).toBe(2); }
  });
});
