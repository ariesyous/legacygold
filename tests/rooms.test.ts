/** Going indoors. Every room is checked the same way, so a new kind of building is covered as soon as it exists. */
import { describe, expect, it } from 'vitest';
import old from './save8.json?raw';
import { apart, clear, lying, settle } from '../src/sim/bodies';
import { ROOM } from '../src/sim/feel';
import { FIRST, place, rouse } from '../src/sim/folk';
import { gap, hallAt, hallBy, HALLS, type Hall, outside } from '../src/sim/halls';
import { LOCKS } from '../src/sim/heist';
import { route } from '../src/sim/paths';
import { isKeeper, locked, through } from '../src/sim/rooms';
import { BUILDINGS, facing, isOpen, NORTH, outOf, placeAt, spotOf, townOf } from '../src/sim/town';
import { PRICE } from '../src/sim/trade';
import type { InputFrame, Player, World } from '../src/sim/types';
import { createWorld, step } from '../src/sim/world';
import { pack, unpack } from '../src/save';

const still: InputFrame = { mx: 0, mz: 0, run: false }, tap = { ...still, use: true }, rooms = HALLS.filter((h): h is Hall => !!h), hall = (id: string) => hallBy(spotOf(id))!;
const at = (hour: number, seed = 1) => { const w = createWorld(seed); w.sky.hour = hour; w.sky.turn = -1; w.trouble = { road: 1e6, raid: 1e6 }; w.day = 1; w.bandits.forEach((b) => { b.inside = true; b.dead = 1; b.back = 1e9; }); return w; };
const run = (w: World, n: number, f: InputFrame | (() => InputFrame) = still) => { for (let i = 0; i < n; i++) step(w, [typeof f === 'function' ? f() : f]); };
const put = (p: { x: number; z: number; px: number; pz: number }, x: number, z: number) => { p.x = p.px = x; p.z = p.pz = z; };
const into = (w: World, h: Hall) => { through(w, w.players[0], h, true); return w.players[0]; };
/** A world where everybody has gone where they go at that hour. */
const world = (hour: number, seed = 1) => { const w = at(hour, seed); for (const f of w.folk) f.spot = -1; for (const f of w.folk) place(w, f); return w; };
const look = (p: Player, x: number, z: number) => { p.facing = Math.atan2(x - p.x, z - p.z); };
const who = (w: World, name: string) => w.folk.find((f) => f.name === name)!;

describe('the rooms', () => {
  it('are behind every door but the smithy and the stables', () => { HALLS.forEach((h, i) => expect(!h).toBe(isOpen(BUILDINGS[i]))); expect(rooms.length).toBeGreaterThan(35); });
  it('have everything within reach of the door', () => {
    for (const h of rooms) {
      const name = `${h.b.kind} ${h.i}`; expect(clear(h.way.x, h.way.z, 0.4), name).toBe(true); expect(clear(h.sill.x, h.sill.z, 0.33), `${name}, outside`).toBe(true); expect(hallAt(h.way)).toBe(h);
      const all = { ...Object.fromEntries(h.posts.map((s, i) => [`post ${i}`, { x: s.nx, z: s.nz }])), ...Object.fromEntries(h.beds.map((s, i) => [`bed ${i}`, { x: s.nx, z: s.nz }])), behind: h.behind, counter: h.counter, hire: h.hire, bath: h.bath, chest: h.chest, ...Object.fromEntries(h.wares.map((s) => [s.what, s])) };
      for (const [k, q] of Object.entries(all)) if (q) { const r = route(h.way.x, h.way.z, q.x, q.z), e = r?.[r.length - 1]; expect(r, `${name}: ${k}`).not.toBeNull(); expect(Math.hypot(e![0] - q.x, e![1] - q.z), `${name}: ${k}`).toBeLessThan(0.25); }
      for (const s of h.posts) if (s.nx === s.x && s.nz === s.z) { const o = { x: s.x, z: s.z }; settle(o); expect(Math.hypot(o.x - s.x, o.z - s.z), `${name}: stands in something`).toBeLessThan(0.05); }
    }
  });
  it('count as being where the building is', () => { for (const h of rooms) { expect(townOf(h.way.x, h.way.z)).toBe(townOf(h.b.x, h.b.z)); expect(outOf(h.way.x, h.way.z)).toBe(outOf(h.b.x, h.b.z)); expect(placeAt(h.way.x, h.way.z)).not.toBe(''); expect(gap(h.way, outside(h.way))).toBeLessThan(5); } });
  it('cannot be walked out of except by the door', () => {
    for (const h of rooms) for (let k = 0; k < 8; k++) { const w = at(12), p = into(w, h), a = (k * Math.PI) / 4 + 0.2; w.folk = []; for (let t = 0; t < 200 && hallAt(p) === h; t++) step(w, [{ mx: Math.sin(a), mz: Math.cos(a), run: true }]); const g = hallAt(p); if (g) { expect(p.x > h.x0 && p.x < h.x1 && p.z > h.z0 && p.z < h.z1).toBe(true); } else expect(Math.hypot(p.x - h.b.x, p.z - h.b.z)).toBeLessThan(12); }
  });
});

describe('going in', () => {
  it('is walking at the door, and out again is the same', () => {
    for (const h of rooms) {
      const w = at(12), p = w.players[0], [nx, nz] = facing(h.b); w.folk = []; w.horses = []; put(p, h.sill.x + nx * 0.4, h.sill.z + nz * 0.4); run(w, 50, { ...still, mx: -nx, mz: -nz }); expect(hallAt(p), `${h.b.kind} ${h.i}`).toBe(h);
      for (let t = 0; t < 300 && hallAt(p); t++) step(w, [{ ...still, mx: nx, mz: nz }]); expect(hallAt(p), `${h.b.kind} ${h.i}, out`).toBeNull(); expect(Math.hypot(p.x - h.sill.x, p.z - h.sill.z)).toBeLessThan(0.3); run(w, 30, { ...still, mx: nx, mz: nz }); expect(hallAt(p)).toBeNull();
    }
  });
  it('can be done with the button, facing it', () => { const w = at(12), p = w.players[0], h = hall('in3'); w.folk = []; put(p, h.sill.x, h.sill.z); look(p, h.sill.x, h.sill.z + 5); step(w, [still]); expect(p.offer?.use).toBe('enter'); step(w, [tap]); expect(hallAt(p)).toBe(h); expect(w.events.some((e) => e.kind === 'door' && e.n === 1)).toBe(true); step(w, [still]); expect(p.offer).toBeNull(); p.facing += Math.PI; step(w, [still]); expect(p.offer?.use).toBe('leave'); step(w, [tap]); expect(hallAt(p)).toBeNull(); });
  it('is not for horses', () => { const w = at(12), p = w.players[0], h = hall('in3'), f = w.horses[0]; f.rider = p.id; p.horse = f.id; put(f, h.sill.x, h.sill.z - 1); run(w, 60, { ...still, mz: 1 }); expect(hallAt(p)).toBeNull(); });
  it('takes a picked lock at night, except where nobody ever locks up', () => {
    const w = at(23), p = w.players[0]; w.folk = []; for (const h of rooms) expect(locked(w, h)).toBe(!h.open); const h = hall('in2'), k = LOCKS.findIndex((l) => l.i === h.i), push = { ...still, mz: 1 }; put(p, h.sill.x, h.sill.z); run(w, 60, push); expect(hallAt(p)).toBeNull();
    look(p, h.sill.x, h.sill.z + 5); step(w, [still]); expect(p.offer?.use).toBe('lock'); w.locks[k] = 1440; step(w, [still]); expect(p.offer?.use).toBe('enter'); run(w, 60, push); expect(hallAt(p)).toBe(h); run(w, 200, { ...still, mz: -1 }); expect(hallAt(p)).toBeNull();
  });
});

describe('the people in them', () => {
  it('are there by day and by night, each in a place of their own, and gone when nobody is looking', () => {
    for (const hour of [3, 12, 20]) for (const h of rooms) {
      const w = world(hour), p = w.players[0], n = w.folk.filter((f) => f.inside && f.spot === h.spot).length, total = w.folk.filter((f) => f.inside).length; into(w, h); const l = () => w.folk.filter((f) => !f.inside && hallAt(f) === h); expect(l().length).toBe(n); run(w, 5);
      for (const a of l()) { for (const b of l()) if (a !== b) expect(apart(a, b), `${h.b.kind} ${h.i} at ${hour}: ${a.name} and ${b.name}`).toBeGreaterThan(0.4); if (hour === 3 && h.beds.length && !isKeeper(a)) expect(a.act, a.name).toBe('sleep'); if (hour === 12) expect(lying(a)).toBe(false); }
      if (!locked(w, h)) { through(w, p, null, true); run(w, 12); expect(l().length).toBe(0); expect(w.folk.filter((f) => f.inside).length).toBeGreaterThanOrEqual(total - 2); }
    }
  }, 120000);
  it('mind the shop in both towns, and never leave', () => { const w = world(12), k = w.folk.filter(isKeeper); expect(k.length).toBe(7); run(w, 60 * 200); expect(k.every((f) => f.inside && !f.dead)).toBe(true); expect(w.jobs.some((j) => k.some((f) => f.id === j.from || f.id === j.to))).toBe(false); });
  it('come and go by the door', () => { const w = world(16.5), h = hall('in3'), p = into(w, h); p.stun = 0; const was = w.folk.filter((f) => hallAt(f) === h).length; let most = was; for (let t = 0; t < 60 * 100; t++) { step(w, [still]); most = Math.max(most, w.folk.filter((f) => hallAt(f) === h).length); } expect(most).toBeGreaterThan(was + 2); expect(w.folk.filter((f) => hallAt(f) === h && !f.there).length).toBeLessThan(3); w.sky.hour = 2; run(w, 60 * 60); expect(w.folk.filter((f) => hallAt(f) === h && !isKeeper(f)).length).toBeLessThan(2); });
  it('wake if you run about, and have a word if you do not leave', () => {
    let woke = 0; for (let s = 1; s <= 6; s++) { const w = world(2, s), h = hall('in8'), p = into(w, h), k = () => w.folk.some((f) => hallAt(f) === h && f.act !== 'sleep'); if (!w.folk.some((f) => hallAt(f) === h)) continue; run(w, 60 * 5); expect(k()).toBe(false); for (let t = 0; t < 200; t++) step(w, [{ mx: Math.sin(t / 9), mz: Math.cos(t / 9), run: true }]); if (k()) { woke++; expect(w.cry.who === p.id || w.folk.some((f) => f.mode === 'stand' && f.chat === p.id)).toBe(true); } } expect(woke).toBeGreaterThan(2);
    const w = world(22.5), h = hall('in8'), f = w.folk.find((q) => q.spot === h.spot)!; into(w, h); rouse(f); f.there = true; f.wary = 0.5; w.sky.rate = 0; let said = false; for (let t = 0; t < 60 * 20 && !w.cry.who; t++) { step(w, [still]); said ||= f.sayT > 0; if (f.act === 'sleep') break; } expect(said || f.act === 'sleep').toBe(true);
  });
});

describe('what can be had', () => {
  const buy = (w: World, p: Player, q: { x: number; z: number }) => { put(p, q.x, q.z); step(w, [still]); const o = p.offer; step(w, [tap]); return o; };
  it('ale at the bar, and a bath for a penny', () => {
    const w = world(20), h = hall('in3'), p = into(w, h); p.purse = 50; p.hp = 4; p.calm = 0; expect(buy(w, p, h.counter!)?.text).toContain('ale'); expect(p.purse).toBe(50 - PRICE.ale);
    const b = world(14), d = hall('in5'), q = into(b, d); q.purse = 5; q.hp = 3; q.calm = 0; expect(buy(b, q, d.bath!)?.use).toBe('bath'); expect(q.purse).toBe(4); expect(q.hp).toBe(10);
  });
  it('everything on the shelves, from whoever is minding them', () => {
    for (const id of ['in2', 'in23']) for (const k of hall(id).wares) { const w = world(12), h = hall(id), p = into(w, h); p.purse = 100; p.arrows = p.shot = 0; const o = buy(w, p, k); expect(o?.text, k.what).toMatch(/^Buy/); expect(p.purse).toBeLessThan(100); if (k.what === 'arrows') expect(p.arrows).toBe(6); else if (k.what === 'shot') expect(p.shot).toBe(8); else expect(p.kit[k.what]).toBe(true); }
  });
  it('or taken, if nobody is', () => { const w = world(12), h = hall('in2'), p = into(w, h); w.folk = []; put(p, h.wares[0].x, h.wares[0].z); step(w, [still]); expect(p.offer).toMatchObject({ use: 'swipe', bad: true }); step(w, [tap]); run(w, 60, { ...still, using: true }); expect(p.kit.lantern).toBe(true); run(w, 60); expect(p.offer).toBeNull(); });
  it('a chest in every home, once', () => {
    for (const h of rooms.filter((q) => q.chest)) { const w = world(12), p = into(w, h); w.folk = []; put(p, h.chest!.x, h.chest!.z); const n = p.purse; step(w, [still]); expect(p.offer).toMatchObject({ use: 'chest', bad: true }); step(w, [tap]); run(w, 40, { ...still, using: true }); expect(p.purse).toBeGreaterThanOrEqual(n + ROOM.chest[0]); run(w, 60); expect(p.offer?.use).toBe('info'); expect(w.chests[h.i]).toBeGreaterThan(1000); }
  });
  it('which is a crime if somebody is sitting beside it', () => { const w = world(12), h = hall('in8'), p = into(w, h), f = w.folk[0]; rouse(f); put(f, h.posts[0].x, h.posts[0].z); p.slip = 99; put(p, h.chest!.x, h.chest!.z); step(w, [still]); step(w, [tap]); run(w, 90, { ...still, using: true }); expect(w.cry.who).toBe(p.id); expect(w.cry.what).toBe('thief'); });
  it('and a clean slate at the desk', () => { for (const [id, t] of [['in1', 0], ['in24', 1]] as const) { const w = world(12), h = hall(id), p = into(w, h); p.price[t] = 20; p.purse = 30; expect(buy(w, p, h.counter!)?.use).toBe('amends'); expect(p.price[t]).toBe(0); } });
  it('the clerk can be robbed like anybody else', () => { const w = world(12, 3), h = hall('in2'), p = into(w, h), f = who(w, 'Prue Hallow'); w.folk = [f]; p.arm = 'pistol'; p.out = true; p.purse = 0; put(p, h.counter!.x, h.counter!.z); const a = () => Math.atan2(f.x - p.x, f.z - p.z); p.facing = a(); for (let t = 0; t < 60 * 9; t++) step(w, [{ ...still, aim: true, yaw: a(), pitch: 0, using: true, use: t === 20 }]); expect(p.purse).toBeGreaterThan(8); expect(p.sack.length).toBeGreaterThan(0); expect(p.sack[0].town).toBe(0); });
});

describe('being chased', () => {
  const chased = (saw: boolean, seed = 1) => { const w = world(12, seed), h = hall('in3'), p = w.players[0], r = w.folk.filter((f) => f.trade === 'reeve' && !f.inside && f.id < FIRST + 28)[0] ?? w.folk.find((f) => f.trade === 'reeve')!; rouse(r); r.inside = false; w.folk = w.folk.filter((f) => f === r || f.name === 'Ned Tapper'); w.horses = w.horses.filter((q) => q.owner !== r.id); const t = Math.sin(h.yaw), c = Math.cos(h.yaw); put(p, h.sill.x, h.sill.z); put(r, h.sill.x - t * 7, h.sill.z - c * 7); r.mode = 'chase'; r.knows = true; Object.assign(w.cry, { on: true, who: p.id, heat: 2, x: p.x, z: p.z, lost: saw ? 0 : 9, known: true }); return { w, h, p, r }; };
  it('they come in after you if they saw which door', () => { const { w, h, p, r } = chased(true); into(w, h); let t = 0; for (; t < 60 * 12 && hallAt(r) !== h; t++) step(w, [still]); expect(t).toBeLessThan(60 * 8); for (; t < 60 * 20 && !p.stocks; t++) step(w, [still]); expect(p.stocks).toBeGreaterThan(0); });
  it('and go on looking if they did not', () => { const { w, h, p, r } = chased(false); r.x -= 30; into(w, h); let end = 0; for (let t = 0; t < 60 * 90 && !end; t++) { step(w, [still]); if (!w.cry.on) end = t; } expect(end).toBeGreaterThan(0); expect(p.stocks).toBe(0); });
  it('out by the door again, and they follow', () => { const { w, h, p, r } = chased(true); into(w, h); for (let t = 0; t < 60 * 12 && hallAt(r) !== h; t++) step(w, [still]); w.cry.lost = 0; through(w, p, null, true); let t = 0; for (; t < 60 * 10 && hallAt(r); t++) step(w, [{ ...still, mz: -1, run: true }]); expect(t).toBeLessThan(60 * 8); });
  it('a posse gets down and comes in', () => {
    const { w, h, p } = chased(true, 4); w.folk = []; Object.assign(w.cry, { blood: 2, kills: 3 }); into(w, h); let inside = 0, far = 0; for (let t = 0; t < 60 * 70; t++) { p.hp = 10; p.held = 0; w.cry.lost = Math.min(w.cry.lost, 1); w.cry.x = p.x; w.cry.z = p.z; step(w, [still]); inside = Math.max(inside, w.law.filter((o) => !o.inside && hallAt(o) === h).length); far = Math.max(far, ...w.horses.map((q) => q.z).filter((z) => z < 9000), ...w.dogs.map((d) => d.z).filter((z) => z < 9000)); }
    expect(inside).toBeGreaterThan(0); expect(inside).toBeLessThanOrEqual(ROOM.most + 1); expect(far).toBeLessThan(NORTH); w.cry = { ...w.cry, on: false }; through(w, p, null, true); put(p, 0, -170); run(w, 60 * 70); expect(w.law.filter((o) => !o.inside && hallAt(o)).length).toBe(0);
  }, 120000);
  it('a farmhouse is no place to be ambushed', () => { const h = rooms.find((q) => q.b.kind === 'farm')!, w = at(12); w.trouble = { road: 0, raid: 1e6 }; w.players[0].price = [200, 200]; into(w, h); run(w, 60 * 120); expect(w.holdup.stage).toBe('none'); expect(w.law.every((o) => o.inside)).toBe(true); });
});

describe('everything else that can happen indoors', () => {
  it('dying leaves your things at the door', () => { const w = world(12), h = hall('in3'), p = into(w, h); p.purse = 30; p.dead = 0.01; p.hp = 0; run(w, 60 * 4); expect(hallAt(p)).toBeNull(); expect(w.packs.length).toBe(1); expect(w.packs[0].z).toBeLessThan(NORTH); });
  it('somebody killed in there is buried like anybody else', () => { const w = world(12), h = hall('in3'), p = into(w, h), f = who(w, 'Ned Tapper'); f.dead = 1; f.back = 300; f.act = 'dead'; through(w, p, null, true); run(w, 60 * 40); expect(w.graves.some((g) => g.name === 'Ned Tapper')).toBe(true); run(w, 60 * 330); expect(f.dead).toBe(0); expect(f.name).not.toBe('Ned Tapper'); });
  it('a bed at the inn, and morning comes', () => { const w = world(21), h = hall('in21'), p = into(w, h); p.purse = 20; put(p, h.hire!.x, h.hire!.z); step(w, [still]); expect(p.offer?.use).toBe('sleep'); step(w, [tap]); expect(w.sky.hour).toBeCloseTo(7.4, 1); expect(hallAt(p)).toBe(h); run(w, 60 * 5); expect(w.folk.some((f) => hallAt(f) === h && f.name === 'Dorcas Pell')).toBe(true); });
  it('a game kept in a room opens in the same room', () => { const w = world(20), h = hall('in3'), p = into(w, h); run(w, 60); const q = unpack(pack(w))!; expect(q).not.toBeNull(); expect(hallAt(q.players[0])).toBe(h); run(w, 300); run(q, 300); expect(JSON.stringify(q)).toBe(JSON.stringify(w)); void p; });
  it('Farthing waits outside', () => { const w = world(12), h = hall('in3'), p = into(w, h), f = w.horses.find((q) => q.owner === p.id)!; w.folk = []; step(w, [{ ...still, whistle: true }]); run(w, 60 * 40); expect(f.z).toBeLessThan(NORTH); expect(gap(f, p)).toBeLessThan(12); });
  it('a game from before there was anything indoors still opens', () => { const q = unpack(old)!; expect(q).not.toBeNull(); expect(q.folk.filter(isKeeper).length).toBe(7); run(q, 600); });
});
