import { describe, expect, it } from 'vitest';
import old from './save7.json';
import { unpack } from '../src/save';
import { BREAK, HEIST, WAGON } from '../src/sim/feel';
import { FIRST, rouse } from '../src/sim/folk';
import { clear } from '../src/sim/bodies';
import { burgle, gaping, LOCKS, ROOMS } from '../src/sim/heist';
import { hush } from '../src/sim/crime';
import { jail, seals } from '../src/sim/law';
import { route } from '../src/sim/paths';
import { START } from '../src/sim/town';
import type { InputFrame, World } from '../src/sim/types';
import { ESCORT, TEAM } from '../src/sim/wagon';
import { createWorld, step } from '../src/sim/world';
import { Actors, SHEET } from '../src/render/actors';

const still: InputFrame = { mx: 0, mz: 0, run: false };
const put = (o: { x: number; z: number; px: number; pz: number }, x: number, z: number) => { o.x = o.px = x; o.z = o.pz = z; };
const run = (w: World, n: number, f: InputFrame = still) => { for (let t = 0; t < n; t++) step(w, [f]); };
const quiet = (seed = 1) => { const w = createWorld(seed); w.trouble = { road: 1e6, raid: 1e6 }; w.sky.turn = -1; w.bandits.forEach((b) => { b.inside = true; b.dead = 1; b.back = 1e9; }); return w; };
/** One in the morning, everybody in bed, and you at a door. */
function night(door: number, seed = 1) { const w = quiet(seed), p = w.players[0]; put(p, -100, 62); w.sky.hour = 21.5; while (w.sky.hour > 20 || w.sky.hour < 1) step(w, [still]); w.sky.rate = 0; put(p, LOCKS[door].x, LOCKS[door].z); step(w, [still]); return w; }
const hold = (w: World, secs: number) => { for (let t = 0; t < secs * 60; t++) step(w, [{ ...still, use: t === 0, using: true }]); };

describe('breaking in', () => {
  it('can be done at every door that has something behind it, and there are plenty in both towns', () => {
    expect(LOCKS.filter((l) => l.x < 220).length).toBeGreaterThan(8); expect(LOCKS.filter((l) => l.x > 220).length).toBeGreaterThan(5);
    for (const l of LOCKS) { expect(clear(l.x, l.z, 0.35), l.name || `${l.kind} ${l.i}`).toBe(true); expect(route(l.x > 220 ? 440 : START.x, l.x > 220 ? 2 : START.z, l.x, l.z), l.name || l.kind).not.toBeNull(); }
  });
  it('a quiet hand usually gets away with it, and a noisy one usually does not', () => {
    const w0 = night(5), i = 5, snap = JSON.stringify(w0); let calm = 0, loud = 0;
    for (let n = 0; n < 24; n++) for (const noise of [0, 1]) { const w = JSON.parse(snap) as World, p = w.players[0]; w.rng = n * 7919 + 13; for (const f of w.folk) if (!f.inside) f.inside = true; p.loud = noise ? BREAK.hooves : 0; hold(w, 6.2); if (p.sack.length) { if (noise) loud++; else calm++; expect(w.locks[i]).toBeGreaterThan(0); expect(w.cry.who).toBe(0); } else expect(w.cry.who || w.folk.some((f) => f.mode === 'stand' || f.hear > 0)).toBeTruthy(); }
    expect(calm).toBeGreaterThan(17); expect(loud).toBeLessThan(calm - 5);
  });
  it('a pause lets the noise die down, and the work is kept', () => { const w = night(2), p = w.players[0]; w.folk = []; hold(w, 3); const was = p.noise, done = p.work; expect(done).toBeGreaterThan(2); run(w, 60); expect(p.noise).toBeLessThan(was - 0.1); expect(p.work).toBe(done); hold(w, 3.4); expect(p.sack.length).toBeGreaterThan(0); expect(p.door).toBe(0); });
  it('only at night, only when held, and not twice', () => {
    const w = night(3), p = w.players[0]; w.folk = []; expect(p.offer?.use).toBe('lock'); step(w, [{ ...still, use: true }]); run(w, 30); expect(p.door).toBe(0); hold(w, 6.2); expect(p.sack.length).toBeGreaterThan(0); const n = p.purse; run(w, 60); hold(w, 7); expect(p.purse).toBe(n); w.locks.fill(0); w.sky.hour = 12; step(w, [still]); expect(p.offer?.use).not.toBe('lock'); void burgle;
  });
  it('whoever wakes ends up back in bed, or dead, but never stuck', () => { for (let n = 0; n < 6; n++) { const w = night([1, 4, 5, 6, 9, 12][n] % LOCKS.length, n + 2), p = w.players[0]; p.loud = 1; p.noise = 1; hold(w, 5); w.sky.rate = 24 / 480; put(p, -100, 62); run(w, 60 * 60); if (w.cry.on) hush(w, 'away'); run(w, 60 * 30); expect(w.folk.filter((f) => ['stand', 'yield'].includes(f.mode)).map((f) => f.name)).toEqual([]); } });
});

describe('the strongrooms', () => {
  const ready = (i: number, hour: number, seed = 1) => { const w = quiet(seed), p = w.players[0]; w.sky.hour = hour; put(p, -100, 62); run(w, 60 * 20); w.sky.hour = hour; put(p, ROOMS[i].x, ROOMS[i].z); p.keg = 1; w.folk.forEach((f) => { f.stun = 99; }); step(w, [still]); return w; };
  const blow = (w: World, i: number) => { const p = w.players[0]; expect(p.offer?.use).toBe('keg'); hold(w, 0.7); run(w, 50); expect(w.vaults[i].keg).toBe(1); expect(p.offer?.use).toBe('light'); hold(w, 0.7); put(p, ROOMS[i].x + Math.sin(ROOMS[i].yaw) * 12, ROOMS[i].z + Math.cos(ROOMS[i].yaw) * 12); run(w, 60 * 6); w.folk.forEach((f) => { f.stun = 0; }); run(w, 90); };
  for (const i of [0, 1]) for (const hour of [12, 1.5]) it(`open with powder in ${i ? 'Tollmere' : 'Cutpurse Creek'} at ${hour === 12 ? 'noon' : 'night'}`, () => {
    const w = ready(i, hour), p = w.players[0]; w.law.forEach((o) => { o.back = 0; }); const alive = w.folk.filter((f) => !f.dead).length;
    for (const [k, f] of w.folk.slice(0, 6).entries()) if (f.trade !== 'reeve' && !f.horse) { rouse(f); f.inside = false; put(f, ROOMS[i].x + k * 0.5 - 1.2, ROOMS[i].z + 2 * Math.cos(ROOMS[i].yaw)); f.hp = 1; }
    blow(w, i); expect(gaping(w.vaults[i])).toBe(true); expect(w.folk.filter((f) => !f.dead).length).toBe(alive); expect(w.cry.on).toBe(true); expect(seals(w)).toBe(3); expect(p.price[i]).toBeGreaterThanOrEqual(HEIST.price);
    const was = p.purse; p.hp = 1e6; put(p, ROOMS[i].x, ROOMS[i].z); w.folk.forEach((f) => { if (!f.dead) f.stun = 99; }); w.law.forEach((o) => { o.inside = true; }); step(w, [still]); expect(p.offer?.use).toBe('load'); hold(w, HEIST.bars * HEIST.each + 2); expect(p.purse - was).toBe(HEIST.bars * HEIST.pay); expect(w.vaults[i].left).toBe(0);
    w.folk.forEach((f) => { f.stun = 0; }); hush(w, 'away'); put(p, -100, 62); p.hp = 10; jail(w, p, 'Enough', i); expect(w.vaults[i].keg).toBe(0); w.sky.hour = 11; put(p, -100, 62); run(w, 60 * 45); expect(w.folk.filter((f) => !f.dead && !['live', 'dodge'].includes(f.mode)).map((f) => f.name + f.mode)).toEqual([]); expect(w.folk.filter((f) => f.there).length).toBeGreaterThan(25);
  });
  it('are boarded up, and full again in four days', () => { const w = ready(0, 1.5), v = w.vaults[0]; blow(w, 0); v.back = HEIST.again - HEIST.open + 1; run(w, 130); expect(gaping(v)).toBe(false); expect(v.left).toBe(0); w.players[0].keg = 1; v.back = 1; run(w, 130); expect(v.left).toBe(HEIST.bars); });
  it('hurt whoever lit it and did not run, and cost a masked face nothing if it gets away', () => {
    const w = ready(0, 1.5), p = w.players[0]; hold(w, 0.7); run(w, 50); hold(w, 0.7); run(w, 60 * 7 + 20); expect(p.hp).toBeLessThan(5);
    const m = ready(1, 1.5, 3), q = m.players[0]; q.masked = true; blow(m, 1); expect(m.cry.known).toBe(false); expect(m.cry.hid).toBeGreaterThanOrEqual(HEIST.price); expect(q.price).toEqual([0, 0]); hush(m, 'away'); expect(q.price).toEqual([0, 0]);
  });
});

describe('the gold wagon', () => {
  const road = (from = 0) => { const w = quiet(), p = w.players[0]; put(p, -100, 62); w.day = from ? 5 : 2; w.sky.hour = 9.95; w.wagon = { ...w.wagon, stage: 'due', from }; for (let t = 0; t < 400 && w.wagon.stage !== 'road'; t++) step(w, [still]); expect(w.wagon.stage).toBe('road'); return w; };
  const guards = (w: World) => w.law.filter((o) => o.trade === 'guard');
  it('comes every third day, and is posted in the morning', () => { const w = quiet(); w.sky.hour = 5.9; w.risen = false; put(w.players[0], -100, 62); let said = ''; for (let t = 0; t < 60 * 60 && !said; t++) { step(w, [still]); said = w.events.find((e) => e.s.includes('gold wagon'))?.s ?? ''; } expect(w.day % WAGON.every).toBe(WAGON.first); expect(said).toContain('leaves'); });
  for (const from of [0, 1]) it(`gets there untouched, from ${from ? 'Tollmere' : 'Cutpurse Creek'}, and puts itself away`, () => { const w = road(from); let far = 0, done = false; for (let t = 0; t < 60 * 220 && w.wagon.stage !== 'none'; t++) { step(w, [still]); if (w.wagon.stage === 'road' && t % 60 === 0) far = Math.max(far, ...guards(w).map((o) => Math.hypot(o.x - w.wagon.x, o.z - w.wagon.z))); done ||= w.wagon.stage === 'done'; } expect(done).toBe(true); expect(w.wagon.stage).toBe('none'); expect(far).toBeLessThan(22); expect(w.law.every((o) => o.inside)).toBe(true); expect(w.horses.filter((h) => h.id >= TEAM).every((h) => h.x > 5000)).toBe(true); });
  it('its guards come for anybody who points a gun at it, and go back when they lose them', () => {
    const w = road(), p = w.players[0]; run(w, 600); put(p, w.wagon.x + 4, w.wagon.z - 16); p.arm = 'pistol'; p.out = true; for (let t = 0; t < 90; t++) step(w, [{ ...still, aim: true, yaw: Math.atan2(w.wagon.x - p.x, w.wagon.z - p.z), pitch: 0 }]); expect(w.cry.on).toBe(true); expect(guards(w).every((o) => o.mode === 'chase')).toBe(true); expect(p.price[0]).toBe(WAGON.price);
    p.out = false; put(p, -100, 62); run(w, 60 * 40); expect(w.cry.on).toBe(false); expect(guards(w).every((o) => o.mode === 'escort' || o.inside)).toBe(true);
  });
  it('the driver gives up once nobody is left to be brave for, and the box empties', () => {
    const w = road(1), p = w.players[0]; run(w, 600); guards(w).forEach((o) => { o.inside = true; }); const d = w.law.find((o) => o.id === ESCORT)!; p.arm = 'pistol'; p.out = true; for (let t = 0; t < 240 && w.wagon.stage !== 'held'; t++) { put(p, w.wagon.x + 2, w.wagon.z + 2); step(w, [{ ...still, aim: true, yaw: Math.atan2(d.x - p.x, d.z - p.z), pitch: 0.1 }]); } expect(w.wagon.stage).toBe('held'); run(w, 120); put(p, w.wagon.x + Math.cos(w.wagon.yaw) * 1.9, w.wagon.z - Math.sin(w.wagon.yaw) * 1.9); step(w, [still]); expect(p.offer?.use).toBe('crate'); const was = p.purse; hold(w, WAGON.grabs * WAGON.secs + 2); expect(p.purse - was).toBe(WAGON.grabs * WAGON.bag); put(p, -100, 62); run(w, 60 * 180); expect(w.wagon.stage).toBe('none');
  });
});

it('there is a row for everybody, and a game from the last version still loads', () => {
  const w = unpack(JSON.stringify(old))!; expect(w).not.toBeNull(); const p = w.players[0]; expect(p.sack).toEqual([{ kind: 4, town: 1 }]); expect(p.purse).toBeGreaterThan(0); expect(w.shops[5].name).toBe('Hobb Fenn'); expect(w.law.filter((o) => o.trade === 'guard').length).toBe(4); run(w, 600);
  expect(w.players.length + w.folk.length + w.bandits.length + w.law.length + w.horses.length + w.deer.length + w.dogs.length).toBeLessThanOrEqual(SHEET.rows); void Actors; void FIRST;
});
