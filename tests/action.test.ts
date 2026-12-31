import { describe, expect, it } from 'vitest';
import old from './save4.json';
import { arm, BOSSES, DUEL, OUTLAW, RIDERS } from '../src/sim/bandits';
import { settle } from '../src/sim/bodies';
import { HOLDUP, OUTLAWS, RAID, TROUBLE, WHOLE_CREW } from '../src/sim/feel';
import { WHOLE, wound } from '../src/sim/fight';
import { homeOf } from '../src/sim/folk';
import { GANG, hound, riders } from '../src/sim/gang';
import { asked } from '../src/sim/holdup';
import { mount } from '../src/sim/horse';
import { quit } from '../src/sim/jobs';
import { overnight, sound, stashAt } from '../src/sim/raid';
import { CAMPS, offRoad, outOf, TOWNS } from '../src/sim/town';
import type { InputFrame, World } from '../src/sim/types';
import { createWorld, step } from '../src/sim/world';
import { pack, unpack } from '../src/save';

const still: InputFrame = { mx: 0, mz: 0, run: false }, tap: InputFrame = { ...still, use: true };
const run = (w: World, n: number, f: (t: number) => InputFrame = () => still) => { for (let t = 0; t < n; t++) step(w, [f(t)]); return w; };
const noon = (seed = 1) => { const w = createWorld(seed); w.sky.hour = 11; w.sky.rate = 0; w.sky.turn = -1; w.trouble = { road: 1e9, raid: 1e9 }; return w; };
const put = (o: { x: number; z: number; px: number; pz: number }, x: number, z: number) => { o.x = o.px = x; o.z = o.pz = z; };
const to = (a: { x: number; z: number }, b: { x: number; z: number }) => ({ mx: b.x - a.x, mz: b.z - a.z });
const far = (a: { x: number; z: number }, b: { x: number; z: number }) => Math.hypot(a.x - b.x, a.z - b.z);
const gone = (w: World, town: number) => w.folk.filter((f) => f.dead && homeOf(f) === town).length;

describe('bandits with guns', () => {
  it('are about one in four', () => { const w = createWorld(1), n = w.bandits.filter((b) => b.camp !== DUEL && !BOSSES[b.id]), g = n.filter((b) => b.arm === 'pistol' || b.arm === 'long').length; expect(g / n.length).toBeGreaterThan(0.2); expect(g / n.length).toBeLessThan(0.32); });
  it('need three or four hits', () => { for (const g of [OUTLAWS.gun.pistol, OUTLAWS.gun.long]) { expect(Math.ceil(WHOLE / g.harm)).toBeGreaterThanOrEqual(3); expect(Math.ceil(WHOLE / g.harm)).toBeLessThanOrEqual(4); } });
  it('always show it first, and mostly miss somebody who keeps moving', () => {
    const count = (move: boolean) => { let shots = 0, hits = 0; for (let s = 1; s <= 6; s++) { const w = noon(s), p = w.players[0], c = CAMPS[0]; w.folk = []; w.bandits = w.bandits.filter((b) => [5, 9].includes(b.id - OUTLAW)); w.bandits.forEach((b, i) => { b.camp = 0; b.inside = false; put(b, c.x + i * 3, c.z); settle(b); }); put(p, c.x, c.z + 12); settle(p); const seen: Record<number, number> = {};
      for (let t = 0; t < 60 * 20; t++) { const a = Math.atan2(p.x - c.x, p.z - c.z) + 1.5; step(w, [move ? { mx: Math.sin(a), mz: Math.cos(a), run: true } : still]); p.hp = WHOLE; for (const e of w.events) { if (e.kind === 'glint') seen[e.who] = t; if (e.kind === 'bang' && e.who >= OUTLAW) { shots++; expect(t - seen[e.who]).toBeGreaterThan(14); expect(t - seen[e.who]).toBeLessThan(80); } if (e.kind === 'cut' && e.who === p.id) hits++; } } } return hits / 6; };
    const stood = count(false), moved = count(true); expect(stood).toBeGreaterThan(1); expect(moved).toBeLessThan(stood * 0.4);
  });
});

/** Rings the bell and lets it play out. `f` is what the player does. */
function raid(seed: number, town: number, f: (w: World, t: number) => InputFrame = () => still, at = town ? [330, 60] : [0, -170]) {
  const w = noon(seed), p = w.players[0]; put(p, at[0], at[1]); run(w, 60); expect(sound(w, town)).toBe(true); const said: string[] = []; let t = 0; for (; t < 60 * 360 && w.raid.stage !== 'none'; t++) { step(w, [f(w, t)]); p.hp = WHOLE; for (const e of w.events) if (e.kind === 'raid') said.push(e.s); } return { w, p, t, said };
}
/** Stands in the street and shoots whoever is nearest. */
const helper = (w: World, t: number): InputFrame => { const p = w.players[0], b = riders(w).sort((a, z) => far(a, p) - far(z, p))[0]; p.out = true; p.arm = 'long'; p.shot = 20; p.loaded.long = 1; if (!b || far(b, p) > 45) return still; const a = Math.atan2(b.x - p.x, b.z - p.z), mind = w.folk.some((f) => !f.dead && !f.inside && far(f, p) < 60 && Math.abs(Math.sin(Math.atan2(f.x - p.x, f.z - p.z) - a)) * far(f, p) < 1.5 && Math.cos(Math.atan2(f.x - p.x, f.z - p.z) - a) > 0); return { ...still, aim: true, yaw: a, pitch: 0, seek: true, fire: t % 70 === 0 && !mind }; };
describe('a raid', () => {
  it('ends, with three of the town dead at most, and leaves both towns working', () => {
    let sacked = 0; for (const [seed, town] of [[1, 0], [5, 0], [6, 1], [8, 1]]) { const { w, t } = raid(seed, town); expect(t).toBeLessThan(60 * 220); expect(gone(w, town)).toBeLessThanOrEqual(RAID.dead); expect(gone(w, 1 - town)).toBe(0); expect(riders(w).length).toBe(0); expect(w.folk.some((f) => f.mode === 'guard')).toBe(false); expect(w.horses.filter((h) => h.owner === GANG && h.x < 5000).length).toBe(0); if (w.stash) sacked++; run(w, 60 * 40); expect(w.folk.filter((f) => !f.dead && !f.inside).length).toBeGreaterThan(25); expect(w.cry.on).toBe(false); } expect(sacked).toBeGreaterThan(0);
  });
  it('sends people indoors, and brings the law out', () => {
    const w = noon(3); put(w.players[0], 0, -170); sound(w, 0); run(w, 60 * 55); const near = w.folk.filter((f) => homeOf(f) === 0 && !f.dead && outOf(f.x, f.z) < 60 && f.mode === 'live' && !f.inside); expect(near.length).toBeLessThan(6); const g = w.folk.filter((f) => f.mode === 'guard'); expect(g.filter((f) => f.trade === 'reeve').length).toBe(4); expect(g.filter((f) => f.trade !== 'reeve').length).toBeLessThanOrEqual(RAID.bold);
  });
  it('is paid for if you stop it, and clears your name there', () => {
    let paid = 0; for (const seed of [2, 4]) { const { w, p } = raid(seed, 0, (q, t) => { if (t === 0) q.players[0].price = [20, 9]; return helper(q, t); }, [2, -4]); expect(w.cry.on).toBe(false); expect(p.deeds.bandits).toBeGreaterThan(0); expect(p.purse).toBeGreaterThan(12 + RAID.thanks); expect(p.price[1]).toBe(9); if (!w.stash) { paid++; expect(p.price[0]).toBe(0); } } expect(paid).toBeGreaterThan(0);
  });
  it('forgives a stray blow, but not a killing', () => {
    const w = noon(2), p = w.players[0]; put(p, 0, 0); sound(w, 0); w.raid.stage = 'rob'; const [a, b] = w.folk.filter((f) => f.trade === 'merchant'); for (const f of [a, b]) { f.inside = false; put(f, 2, 1); } wound(w, a, p, 1, 0, 0); wound(w, a, p, 1, 0, 0); expect(w.cry.who).toBe(0); w.folk.find((f) => f.trade === 'reeve')!.inside = false; put(b, 1, 0); wound(w, b, p, 99, 0, 0); expect(b.dead).toBe(0); wound(w, b, p, 99, 0, 0); run(w, 120); expect(w.cry.on).toBe(true);
  });
  it('leaves gold to take back, or to keep', () => {
    for (const keep of [false, true]) {
      const w = noon(2), p = w.players[0]; w.bandits = w.bandits.filter((b) => b.camp !== 1); w.stash = { camp: 1, town: 0, pence: 40, left: 900 }; const s = stashAt(w.stash); put(p, s.x + 0.6, s.z); p.price = [12, 0]; const was = p.purse; run(w, 2); expect(p.offer?.use).toBe('sacks'); step(w, [tap]); expect(w.stash).toBeNull(); const j = p.jobs[0]; expect(j.kind).toBe('sacks');
      if (keep) { quit(w, p, j.id); expect(p.purse).toBe(was + 40); expect(p.price[0]).toBe(12); continue; } const r = w.folk.find((f) => f.trade === 'reeve' && !f.inside && f.act !== 'sit')!; run(w, 60); put(p, r.x + Math.sin(r.facing) * 1.2, r.z + Math.cos(r.facing) * 1.2); p.facing = Math.atan2(r.x - p.x, r.z - p.z); w.jobs = []; step(w, [still]); expect(p.offer?.text).toContain('gold'); step(w, [tap]); expect(p.purse).toBe(was + j.pay); expect(p.price[0]).toBe(0); expect(p.jobs.length).toBe(0);
    }
  });
  it('is over by morning, and they had the best of it', () => { const w = noon(3); sound(w, 0); w.raid.stage = 'rob'; const n = w.raid.marks.reduce((a, m) => a + m.left, 0); overnight(w, 600); expect(w.raid.stage).toBe('none'); expect(w.stash?.pence).toBe(n); });
});

/** A long way out along the ring trail by day, walking, until something happens. */
function stopped(seed: number, riding = false) {
  for (let s = seed; s < seed + 12; s++) { const w = noon(s), p = w.players[0]; w.folk = w.folk.filter((f) => f.trade !== 'carter' && f.trade !== 'courier'); p.purse = 60; w.trouble.road = 0; let a = 0.3 + s; if (riding) { const h = w.horses[0]; put(h, 0, 101); mount(w, p, h); }
    for (let t = 0; t < 60 * 40; t++) { const me = riding ? w.horses[0] : p; if (t % 30 === 0) { a += 0.05; put(me, Math.sin(a) * 101, Math.cos(a) * 101); me.facing = a + 1.57; } step(w, [{ mx: Math.cos(a), mz: -Math.sin(a), run: false }]); if (w.holdup.stage === 'wait') return { w, p }; } }
  throw new Error('nobody was stopped');
}
const reach = (w: World, run_ = false) => { const p = w.players[0]; for (let t = 0; t < 60 * 40 && w.holdup.stage === 'wait'; t++) step(w, [{ ...to(p, w.holdup), run: run_ }]); expect(w.holdup.stage).toBe('ask'); };
const road = (w: World) => w.bandits.filter((b) => b.camp === 2 && !b.inside && !b.dead);
describe('a hold-up', () => {
  it('stands on the road, out of sight to begin with', () => { const { w, p } = stopped(1); expect(offRoad(w.holdup.x, w.holdup.z)).toBeLessThan(3.1); expect(far(p, w.holdup)).toBeGreaterThan(36); expect(road(w).length).toBeGreaterThan(1); });
  it('lets you go for a third of your purse', () => { const { w, p } = stopped(1); reach(w); run(w, 5); const n = asked(p); expect(n).toBe(Math.ceil(60 * HOLDUP.share)); expect(p.offer?.use).toBe('yield'); step(w, [tap]); expect(p.purse).toBe(60 - n); expect(w.holdup.stage).toBe('none'); run(w, 60 * 20); expect(p.hp).toBe(WHOLE); expect(road(w).every((b) => b.mode !== 'chase')).toBe(true); });
  it('turns ugly if you only stand there, or point something at them', () => { const { w, p } = stopped(1); reach(w); run(w, 60 * (HOLDUP.ask + 1)); expect(road(w).some((b) => b.mode === 'chase')).toBe(true); const q = stopped(1); reach(q.w); q.p.out = true; q.p.arm = 'pistol'; step(q.w, [{ ...still, aim: true, yaw: 0 }]); expect(road(q.w).some((b) => b.mode === 'chase')).toBe(true); expect(p.purse).toBe(60); });
  it('sends riders after you if you gallop through', () => { const { w, p } = stopped(1, true); reach(w, true); const way = { mx: Math.sin(p.facing), mz: Math.cos(p.facing), run: true }; let came = 0; for (let t = 0; t < 60 * 12; t++) { step(w, [way]); p.hp = WHOLE; came = Math.max(came, riders(w).length); } expect(came).toBe(HOLDUP.riders); });
  it('happens to other people, who are grateful if you step in, and poorer if not', () => {
    for (const help of [true, false]) {
      const w = noon(4), p = w.players[0], f = w.folk.find((q) => q.trade === 'courier')!; put(p, 0, -170); for (let t = 0; t < 60 * 240 && (outOf(f.x, f.z) < 110 || !f.horse || w.holdup.stage === 'none'); t++) { step(w, [still]); w.trouble.road = 0; if (outOf(f.x, f.z) > 100 && f.x > 95 && f.x < 330 && f.horse) put(p, f.x + Math.sin(f.facing + 1.9) * 72, f.z + Math.cos(f.facing + 1.9) * 72); if (f.x < 330 && w.holdup.stage !== 'stop' && offRoad(p.x, p.z) > 8.5) { const q = { x: f.x - Math.sin(f.facing) * 70, z: f.z - Math.cos(f.facing) * 70 }; put(p, q.x, q.z); } if (w.holdup.stage === 'stop') break; if (w.holdup.stage !== 'none' || w.cry.on) { w.bandits.forEach((b) => { if (b.camp === 2) { b.inside = true; b.mode = 'live'; } }); w.holdup = { stage: 'none', who: 0, t: 0, x: 0, z: 0 }; } }
      expect(w.holdup.stage).toBe('stop'); w.trouble.road = 1e9; const who = w.folk.find((q) => q.id === w.holdup.who)!, was = p.purse, x = who.x; run(w, 60 * 5); expect(far(who, { x, z: who.z })).toBeLessThan(6);
      if (help) { for (const b of road(w)) wound(w, b, p, 99, 0, 0); run(w, 30); expect(w.holdup.stage).toBe('thanks'); put(p, who.x + 3, who.z); run(w, 10); expect(p.purse).toBeGreaterThan(was + HOLDUP.reward[0] - 1); } else { put(p, 0, -170); run(w, 60 * 90); expect(who.pocket).toBe(0); expect(p.purse).toBe(was); expect(who.dead).toBe(0); }
      const at = { x: who.x, z: who.z }; run(w, 60 * 12); expect(far(who, at)).toBeGreaterThan(8);
    }
  });
});

describe('riders', () => {
  const chased = (seed: number, f: (w: World, t: number) => InputFrame, secs: number) => { const w = noon(seed), p = w.players[0], h = w.horses[0]; put(h, 150, -60); mount(w, p, h); expect(hound(w, p, [110, -60], 3)).toBe(true); let shots = 0, t = 0; for (; t < 60 * secs && !p.dead && riders(w).length; t++) { step(w, [f(w, t)]); shots += w.events.filter((e) => e.kind === 'bang' && e.who >= OUTLAW).length; } return { w, p, shots, t }; };
  it('ride alongside and shoot, and can be outrun or worn down', () => { let shots = 0, dead = 0, end = 0; for (let s = 1; s <= 6; s++) { const r = chased(s, (_, t) => { const a = t / 260; return { mx: Math.sin(a), mz: Math.cos(a), run: true }; }, 110); shots += r.shots; dead += +!!r.p.dead; end += +!riders(r.w).length; } expect(shots).toBeGreaterThan(6); expect(dead).toBeLessThan(4); expect(end + dead).toBeGreaterThanOrEqual(5); });
  it('leave when there is only one of them', () => { const w = noon(2), p = w.players[0]; put(p, 150, -60); hound(w, p, [110, -60], 3); for (const b of riders(w).slice(0, 2)) wound(w, b, p, 99, 0, 0); expect(riders(w).length).toBe(1); run(w, 5); expect(riders(w)[0].mode).toBe('flee'); });
  it('are the same eight people all along, and so are their horses', () => { const w = noon(2); expect(w.bandits.filter((b) => b.camp === RIDERS).length).toBe(WHOLE_CREW); expect(w.horses.filter((h) => h.owner === GANG).length).toBe(WHOLE_CREW); });
});

describe('trouble', () => {
  it('waits for a quiet moment', () => { const w = noon(1); w.trouble.raid = 0; w.cry.on = true; w.cry.who = 1; w.cry.heat = 3; run(w, 70); expect(w.raid.stage).toBe('none'); const v = noon(1); v.trouble.raid = 0; run(v, 70); expect(v.raid.stage).toBe('warn'); expect(v.trouble.raid).toBeGreaterThan(TROUBLE.raid[0] - 5); const n = noon(1); n.sky.hour = 23; n.trouble.raid = 0; run(n, 70); expect(n.raid.stage).toBe('none'); });
  it('first comes on the second or third day', () => { for (let s = 1; s < 40; s++) { const day = (16.6 + createWorld(s).trouble.raid / 20) / 24; expect(day).toBeGreaterThan(1); expect(day).toBeLessThan(3); } });
  it('goes the same way twice', () => { const go = () => { const w = createWorld(9); w.sky.hour = 10; sound(w, 0); run(w, 60 * 100, (t) => ({ mx: Math.sin(t / 200), mz: 1, run: true, fire: t % 60 === 0, draw: t === 5 })); return pack(w); }; expect(go()).toBe(go()); });
});

describe('a game from before the riders', () => {
  it('comes along whole', () => {
    const w = unpack(JSON.stringify(old))!; expect(w).not.toBeNull(); const p = w.players[0], q = old.w.players[0]; expect(p.purse).toBe(q.purse); expect(p.price).toEqual(q.price); expect(p.kit).toEqual(q.kit); expect(p.jobs.length).toBe(1); expect(w.claim.stage).toBe(old.w.claim.stage); expect(w.found).toEqual(old.w.found); expect(w.packs.length).toBe(1); expect('ambush' in w).toBe(false);
    const fresh = createWorld(1); arm(fresh); expect(w.bandits.length).toBe(fresh.bandits.length); run(w, 60 * 20); expect(unpack(pack(w))).toEqual({ ...w, events: [] }); expect(sound(w, 0)).toBe(true); run(w, 60 * 80); expect(w.raid.stage).not.toBe('warn'); expect(TOWNS.length).toBe(2);
  });
});
