import { describe, expect, it } from 'vitest';
import { pack, unpack, VERSION } from '../src/save';
import { BOSSES } from '../src/sim/bandits';
import { clear } from '../src/sim/bodies';
import { CLAIM } from '../src/sim/country';
import { wound } from '../src/sim/fight';
import { FIRST, place, plan, rouse } from '../src/sim/folk';
import { GALLOP, mount } from '../src/sim/horse';
import { asks, brief, goal, LAIN, lostAt, newDay } from '../src/sim/jobs';
import { hallBy } from '../src/sim/halls';
import { through } from '../src/sim/rooms';
import { route } from '../src/sim/paths';
import { COUNTERS, FLETCHER, PLACES, spotOf, START } from '../src/sim/town';
import { PRICE } from '../src/sim/trade';
import type { Folk, InputFrame, Job, JobKind, World } from '../src/sim/types';
import { createWorld, step } from '../src/sim/world';

const still: InputFrame = { mx: 0, mz: 0, run: false }, tap: InputFrame = { ...still, use: true };
const noon = (seed = 1) => { const w = createWorld(seed); w.sky.hour = 10; w.sky.rate = 0; w.sky.turn = -1; w.bandits.forEach((b) => { b.camp = b.camp === 2 ? 2 : b.camp; }); w.jobs = w.jobs.filter((j) => j.from < FIRST + 28); return w; };
const run = (w: World, n: number, f: InputFrame = still) => { for (let t = 0; t < n; t++) step(w, [f]); };
const put = (o: { x: number; z: number; px: number; pz: number }, x: number, z: number) => { o.x = o.px = x; o.z = o.pz = z; };
/** Stand somebody still in the open, and stand in front of them. */
function meet(w: World, f: Folk, at = 0) { const p = w.players[0], x = -30 + at * 6; rouse(f); f.mode = 'live'; put(f, x, 0); f.facing = Math.PI / 2; f.chat = p.id; f.chatT = 99; put(p, x + 1.4, 0); p.facing = p.pf = -Math.PI / 2; p.stun = 0; step(w, [still]); }
const job = (w: World, kind: JobKind) => w.jobs.find((j) => j.kind === kind)!;
/** Hear about it and take it, as a person would. */
function take(w: World, j: Job) { const p = w.players[0], f = w.folk.find((q) => q.id === j.from)!; meet(w, f); expect(p.offer?.use).toBe('work'); step(w, [tap]); expect(f.said).toBe(asks(w, j)); run(w, 2); expect(p.offer?.use).toBe('take'); step(w, [tap]); expect(p.jobs).toContain(j); expect(w.jobs).not.toContain(j); return f; }
/** A day that has every kind of work in it. */
const busy = (want?: (w: World) => boolean) => { for (let s = 1; s < 60; s++) { const w = noon(s); if (w.jobs.length === 5 && (!want || want(w))) return w; } throw new Error('no such day'); };
const done = (w: World, j: Job, before: number, pay = j.pay) => { const p = w.players[0]; expect(p.jobs).not.toContain(j); expect(p.purse).toBe(before + pay); };

describe('work', () => {
  it('is on offer every morning, from five different people in each town who can be found', () => {
    let full = 0; for (let s = 1; s <= 20; s++) { const w = createWorld(s); for (let d = 0; d < 5; d++) { newDay(w); if (w.jobs.length === 10) full++; expect(new Set(w.jobs.map((j) => j.from)).size).toBe(w.jobs.length); for (const j of w.jobs) { expect(j.pay).toBeGreaterThan(3); expect(asks(w, j)).not.toMatch(/undefined|NaN/); expect(brief(w, w.players[0], j)).not.toMatch(/undefined|NaN/); expect(goal(w, w.players[0], j)).not.toBeNull(); } } } expect(full).toBeGreaterThan(80);
  });
  it('a parcel is paid for by whoever it is for', () => { const w = busy(), p = w.players[0], j = job(w, 'parcel'); take(w, j); const n = p.purse; meet(w, w.folk.find((f) => f.id === j.to)!, 2); expect(p.offer?.text).toContain('the parcel'); step(w, [tap]); done(w, j, n); });
  it('a lost thing is where it was lost, and wanted back', () => { const w = busy(), p = w.players[0], j = job(w, 'lost'), f = take(w, j); w.bandits = []; const at = lostAt(j); put(p, at.x + 0.5, at.z); step(w, [still]); expect(p.offer?.use).toBe('find'); step(w, [tap]); expect(j.got).toBe(true); run(w, 60); const n = p.purse; meet(w, f); step(w, [tap]); done(w, j, n); });
  it('everything lost can be reached', () => { PLACES.forEach((_, i) => { const q = lostAt({ to: i } as Job); expect(clear(q.x, q.z, 0.3), `${PLACES[i].name}`).toBe(true); expect(route(START.x, START.z, q.x, q.z, false), PLACES[i].name).not.toBeNull(); }); expect(LAIN.length).toBe(PLACES.length); });
  it('a camp is cleared when the last of them is dead, and any reeve\'s man will pay', () => {
    const w = busy((q) => job(q, 'bounty').to < 3), p = w.players[0], j = job(w, 'bounty'); take(w, j); const gang = w.bandits.filter((b) => b.camp === j.to).sort((a, b) => +!!BOSSES[b.id] - +!!BOSSES[a.id]); for (const b of gang.slice(1)) wound(w, b, p, 99, 0, 0); run(w, 30); expect(j.got).toBe(false); expect(brief(w, p, j)).toContain('1 left'); wound(w, gang[0], p, 99, 0, 0); run(w, 30); expect(j.got).toBe(true);
    const n = p.purse; meet(w, w.folk.find((f) => f.trade === 'reeve' && f.id !== j.from)!, 3); step(w, [tap]); done(w, j, n);
  });
  it('a camp is cleared at once if whoever runs it dies, and that is worth something of its own', () => { const w = busy((q) => job(q, 'bounty').to < 3), p = w.players[0], j = job(w, 'bounty'); take(w, j); const b = w.bandits.find((q) => q.camp === j.to && BOSSES[q.id])!; wound(w, b, p, 99, 0, 0); run(w, 30); expect(j.got).toBe(true); expect(p.jobs.find((q) => q.kind === 'head')!.pay).toBeGreaterThan(40); });
  it('venison goes to the tavern, for more if somebody asked', () => {
    const w = busy(), p = w.players[0], j = job(w, 'venison'), h = hallBy(spotOf('in3'))!; take(w, j); p.venison = 2; through(w, p, h, true); put(p, h.counter!.x, h.counter!.z); step(w, [still]); expect(p.offer?.use).toBe('sell'); let n = p.purse; step(w, [tap]); done(w, j, n); n = p.purse; step(w, [still]); step(w, [tap]); expect(p.purse).toBe(n + PRICE.venison); expect(p.venison).toBe(0);
  });
  it('a debt is paid by asking, or by asking again once they are worried', () => {
    let nice = 0, not = 0; for (let s = 1; s < 40 && (!nice || !not); s++) { const w = noon(s), j = job(w, 'debt'); if (!j) continue; const p = w.players[0], f = take(w, j), d = w.folk.find((q) => q.id === j.to)!; meet(w, d, 2); expect(p.offer?.use).toBe('dun'); step(w, [tap]); if (j.got) nice++; else { not++; run(w, 5); step(w, [tap]); expect(j.got).toBe(false); d.wary = 20; run(w, 5); step(w, [tap]); expect(j.got).toBe(true); } const n = p.purse; meet(w, f); step(w, [tap]); done(w, j, n); } expect(nice).toBeGreaterThan(0); expect(not).toBeGreaterThan(0);
  });
  it('a debt can be paid out of your own purse, or taken from somebody lying down, which is a crime', () => {
    for (let s = 1; s < 40; s++) { const w = noon(s), j = job(w, 'debt'); if (!j) continue; const p = w.players[0], f = take(w, j), d = w.folk.find((q) => q.id === j.to)!; j.asked = true; p.purse = 50; meet(w, f); expect(p.offer?.use).toBe('settle'); meet(w, d, 2); d.act = 'down'; d.stun = 9; step(w, [still]); expect(p.offer?.use).toBe('squeeze'); expect(p.offer?.bad).toBe(true); step(w, [tap]); expect(j.got).toBe(false); step(w, [{ ...tap, using: true }]); run(w, 40, { ...still, using: true }); expect(j.got).toBe(true); return; } throw new Error('no debts');
  });
  it('ends quietly if somebody it needs has died', () => { const w = busy(), p = w.players[0], a = job(w, 'parcel'), b = job(w, 'lost'); take(w, a); take(w, b); for (const id of [a.to, b.from]) wound(w, w.folk.find((f) => f.id === id)!, { id: 0, x: 0, z: 0, name: 'nobody' }, 99, 0, 0); run(w, 30); expect(p.jobs).toEqual([]); expect(w.cry.on).toBe(false); });
  it('can be dropped, and stops at three', () => { const w = busy(), p = w.players[0]; for (const k of ['parcel', 'lost', 'venison'] as const) take(w, job(w, k)); meet(w, w.folk.find((f) => f.id === job(w, 'bounty').from)!); step(w, [tap]); run(w, 3); expect(p.offer?.use).toBe('work'); step(w, [tap]); expect(p.jobs.length).toBe(3); step(w, [{ ...still, drop: p.jobs[1].id }]); expect(p.jobs.map((j) => j.kind)).toEqual(['parcel', 'venison']); });
});

describe('things to buy', () => {
  const alone = () => { const w = noon(); w.jobs = []; return w; };
  const stall = (w: World, n: number) => { const p = w.players[0], c = COUNTERS[n], f = w.folk.find((q) => q.id === FIRST + (n === 0 ? 0 : 24))!; place(w, f); put(p, c.x, c.z); p.facing = Math.PI; step(w, [still]); };
  it('are not mentioned to those who cannot pay', () => { const w = alone(), p = w.players[0]; p.purse = 3; stall(w, 0); expect(p.offer?.use).toBe('lift'); const h = w.folk.find((f) => f.trade === 'drover')!; meet(w, h); expect(p.offer?.use).toBe('greet'); });
  it('a lantern and a quiver, over the counter', () => { const w = alone(), p = w.players[0]; p.purse = 50; stall(w, 0); expect(p.offer?.text).toContain('lantern'); step(w, [tap]); expect(p.kit.lantern).toBe(true); expect(p.purse).toBe(35); stall(w, FLETCHER); step(w, [tap]); expect(p.kit.quiver).toBe(true); expect(p.purse).toBe(15); p.arrows = 30; run(w, 2); expect(p.offer?.use).toBe('buy'); step(w, [tap]); expect(p.arrows).toBe(36); });
  it('a saddle makes a faster horse', () => { const top = (saddle: boolean) => { const w = alone(), p = w.players[0]; w.folk = []; w.bandits = []; put(w.horses[0], -40, 0); p.kit.saddle = saddle; mount(w, p, w.horses[0]); let v = 0; for (let t = 0; t < 300; t++) { step(w, [{ mx: 1, mz: 0, run: true }]); v = Math.max(v, p.speed); } return v; }; expect(top(false)).toBeLessThan(GALLOP + 0.01); expect(top(true)).toBeGreaterThan(GALLOP * 1.12); });
  it('ale mends you a little', () => { const w = alone(), p = w.players[0], h = hallBy(spotOf('in3'))!; p.hp = 4; p.calm = 0; through(w, p, h, true); put(p, h.counter!.x, h.counter!.z); step(w, [still]); step(w, [tap]); expect(p.hp).toBeCloseTo(7, 1); expect(p.purse).toBe(10); });
  it('a bed lasts until morning, and everybody is where they should be', () => {
    const w = alone(), p = w.players[0], h = hallBy(spotOf('in6'))!; w.sky.rate = 0.05; through(w, p, h, true); put(p, h.hire!.x, h.hire!.z); step(w, [still]); expect(p.offer?.use).toBe('info'); w.sky.hour = 21; run(w, 2); p.hp = 2; const day = w.day, farthing = { x: w.horses[0].x, z: w.horses[0].z }; expect(p.offer?.use).toBe('sleep'); step(w, [tap]); expect(w.events.some((e) => e.kind === 'slept')).toBe(true);
    expect(w.sky.hour).toBeCloseTo(7.4, 1); expect(w.day).toBe(day + 1); expect(w.jobs.length).toBeGreaterThan(3); expect(p.hp).toBeGreaterThan(9); expect(p.purse).toBe(8); expect({ x: w.horses[0].x, z: w.horses[0].z }).toEqual(farthing); for (const f of w.folk) if (f.there) expect(plan(f, w.sky.hour).includes(f.spot) || f.spot === spotOf('square0') || f.spot === spotOf('cross2'), f.name).toBe(true); run(w, 600); expect(w.day).toBe(day + 1);
  });
  it('nobody sleeps through a hue and cry', () => { const w = alone(), p = w.players[0], h = hallBy(spotOf('in6'))!; w.sky.hour = 22; w.folk = []; through(w, p, h, true); w.cry.on = true; w.cry.who = p.id; put(p, h.hire!.x, h.hire!.z); step(w, [still]); expect(p.offer).toBeNull(); });
  it('a new day comes once a night by itself', () => { const w = createWorld(2), d = w.day; w.sky.hour = 23.9; run(w, 60 * 60); expect(w.day).toBe(d); w.sky.hour = 5.9; run(w, 60 * 6); expect(w.day).toBe(d + 1); });
  it('a claim can be bought, dug once a day, and built on', () => {
    const w = alone(), p = w.players[0]; w.folk = []; const go = ([x, z]: readonly number[]) => { put(p, x, z); p.stun = 0; run(w, 2); }; for (const q of [CLAIM.sign, CLAIM.dig, CLAIM.door]) { expect(clear(q[0], q[1], 0.35), q.join()).toBe(true); expect(route(START.x, START.z, q[0], q[1], false)).not.toBeNull(); }
    go(CLAIM.sign); expect(p.offer?.use).toBe('info'); step(w, [tap]); expect(w.claim.stage).toBe(0); p.purse = 160; go(CLAIM.sign); step(w, [tap]); expect(w.claim.stage).toBe(1); expect(p.purse).toBe(100);
    go(CLAIM.dig); step(w, [tap]); const n = p.purse; expect(n).toBeGreaterThan(103); run(w, 130); expect(p.offer?.use).toBe('info'); step(w, [tap]); expect(p.purse).toBe(n); go(CLAIM.sign); step(w, [tap]); expect(w.claim.stage).toBe(2); w.sky.hour = 20; go(CLAIM.door); expect(p.offer).toMatchObject({ use: 'sleep', to: 0 }); step(w, [tap]); go(CLAIM.dig); expect(p.offer?.use).toBe('dig');
  });
});

describe('after you', () => {
  const die = (w: World) => { const p = w.players[0]; wound(w, p, { id: 700, x: p.x + 1, z: p.z, name: 'Somebody' }, 99, 0, 0); run(w, 200); expect(p.dead).toBe(0); };
  it('the land stays, and the purse waits where you fell', () => {
    const w = busy(), p = w.players[0]; take(w, job(w, 'venison')); w.bandits = []; w.claim.stage = 2; w.found = ['abbey']; p.purse = 77; p.kit.lantern = p.kit.saddle = true; p.arrows = 9; put(p, 60, 80); die(w); expect(p.purse).toBe(12); expect(p.kit.lantern).toBe(false); expect(p.jobs).toEqual([]); expect(w.claim.stage).toBe(2); expect(w.found).toContain('abbey'); expect(w.packs.length).toBe(1);
    put(p, 60.5, 80); step(w, [still]); expect(p.offer?.use).toBe('pack'); step(w, [tap]); expect(p.purse).toBe(89); expect(p.kit).toEqual({ lantern: true, quiver: false, saddle: true, pouch: false, lock: false }); expect(p.arrows).toBe(21); expect(w.packs).toEqual([]);
  });
  it('it does not wait for ever', () => { const w = noon(), p = w.players[0]; w.bandits = []; w.folk = []; put(p, 60, 80); die(w); w.packs[0].left = 1; run(w, 70); expect(w.packs).toEqual([]); });
});

describe('a saved game', () => {
  it('plays on exactly as if it had never been saved', () => {
    const a = createWorld(5), move = (t: number): InputFrame => ({ mx: Math.sin(t * 0.01), mz: Math.cos(t * 0.013), run: t % 300 < 150, use: t % 97 === 0, hit: t % 211 === 0, aim: t % 500 < 60, whistle: t === 700, jump: t % 170 === 0 }); for (let t = 0; t < 2400; t++) step(a, [move(t)]);
    const b = unpack(pack(a))!; expect(b).not.toBeNull(); for (let t = 2400; t < 6000; t++) { step(a, [move(t)]); step(b, [move(t)]); } expect(JSON.stringify(b)).toBe(JSON.stringify(a));
  });
  it('is dropped if it is damaged or from another version', () => {
    const w = createWorld(1), s = pack(w); expect(unpack(s)).not.toBeNull(); expect(unpack(null)).toBeNull(); expect(unpack('')).toBeNull(); expect(unpack(s.slice(0, 900))).toBeNull(); expect(unpack(s.replace(`"v":${VERSION}`, '"v":0'))).toBeNull(); const { claim: _, ...less } = w; expect(unpack(JSON.stringify({ v: VERSION, w: less }))).toBeNull(); expect(s.length).toBeLessThan(200000);
  });
});
