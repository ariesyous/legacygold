import old from './save6.json';
import { describe, expect, it } from 'vitest';
import { ROB } from '../src/sim/feel';
import { FIRST, rouse } from '../src/sim/folk';
import { caught, hush } from '../src/sim/crime';
import { wound } from '../src/sim/fight';
import { mount } from '../src/sim/horse';
import { closed, GOODS, TILLS, wary } from '../src/sim/loot';
import { SPOTS, spotOf } from '../src/sim/town';
import type { Arm, Folk, InputFrame, World } from '../src/sim/types';
import { createWorld, step } from '../src/sim/world';
import { unpack } from '../src/save';
import { clear } from '../src/sim/bodies';

const still: InputFrame = { mx: 0, mz: 0, run: false };
const noon = (seed = 1) => { const w = createWorld(seed); w.sky.hour = 10; w.sky.rate = 0; w.sky.turn = -1; w.trouble = { road: 1e6, raid: 1e6 }; return w; };
const put = (o: { x: number; z: number; px: number; pz: number }, x: number, z: number) => { o.x = o.px = x; o.z = o.pz = z; };
const run = (w: World, n: number, f: InputFrame = still) => { for (let t = 0; t < n; t++) step(w, [f]); };
/** Just you and one of them, in an empty field. */
function pair(name: string | number, seed = 1, arm: Arm = 'pistol'): { w: World; f: Folk } {
  const w = noon(seed), p = w.players[0], f = w.folk.find((q) => q.name === name || q.id === name)!; w.folk = [f]; w.bandits.forEach((b) => { b.inside = true; }); rouse(f); put(f, -100, 62); f.chatT = 999; f.chat = f.id; put(p, -100, 66); p.facing = p.pf = Math.PI; p.arm = arm; p.out = true; return { w, f };
}
const yaw = (w: World, f: Folk) => Math.atan2(f.x - w.players[0].x, f.z - w.players[0].z);
const aim = (w: World, f: Folk, more: Partial<InputFrame> = {}): InputFrame => ({ ...still, aim: true, yaw: yaw(w, f), pitch: 0.6, ...more });
/** Point, hold the button, and go on pointing. */
function rob(w: World, f: Folk, secs = 12, each: (t: number) => Partial<InputFrame> = () => ({})) {
  for (let t = 0; t < 20; t++) step(w, [aim(w, f)]); for (let t = 0; t < 36; t++) step(w, [aim(w, f, { use: t === 0, using: true })]);
  for (let t = 0; t < secs * 60; t++) step(w, [aim(w, f, each(t))]);
}
const GUN = () => ({});

describe('holding somebody up', () => {
  it('is only rude until you ask for something', () => {
    const { w, f } = pair('Aldous Finch'), p = w.players[0]; for (let t = 0; t < 120; t++) step(w, [aim(w, f)]); expect(f.mode).toBe('yield'); expect(p.offer?.use).toBe('rob'); expect(w.cry.who).toBe(0);
    run(w, 240); expect(f.mode).toBe('live'); expect(w.cry.on).toBe(false); expect(p.price).toEqual([0, 0]); expect(p.mark).toBe(0);
  });
  it('a tap does nothing, and fists frighten nobody', () => {
    const { w, f } = pair('Aldous Finch'), p = w.players[0]; for (let t = 0; t < 30; t++) step(w, [aim(w, f, { use: t === 20 })]); expect(f.stage).toBe(0); expect(p.purse).toBe(12);
    const v = pair('Aldous Finch'); v.w.players[0].out = false; for (let t = 0; t < 60; t++) step(v.w, [aim(v.w, v.f)]); expect(v.f.mode).toBe('live');
  });
  it('gets the till and the goods out of a stallholder, who tells everybody afterwards', () => {
    const { w, f } = pair('Aldous Finch'), p = w.players[0]; f.nerve = 1; rob(w, f); expect(p.purse).toBeGreaterThanOrEqual(12 + TILLS[0].pence[0]); expect(p.sack.length).toBe(1); expect(p.sack[0].town).toBe(0); expect(f.stage).toBe(3); expect(w.cry.on).toBe(false);
    run(w, 60 * 5); expect(w.cry.on).toBe(true); expect(p.price[0]).toBe(6); expect(f.knows).toBe(true);
  });
  it('works on everybody in both towns but the law, and leaves nobody standing there', () => {
    const all = createWorld(1).folk.filter((f) => f.trade !== 'reeve' && f.trade !== 'fence'); let fights = 0, refusals = 0; expect(all.length).toBeGreaterThan(38);
    for (const [i, { id }] of all.entries()) {
      const { w, f } = pair(id, i + 3), p = w.players[0]; f.pocket = 5; f.horse = 0; let refused = false; rob(w, f, 14, () => { refused ||= f.nerve === 2; return p.hp < 9 ? {} : GUN(); }); const fought = f.mode === 'stand' || (f.mode === 'flee' && p.purse === 12);
      if (refused) refusals++; if (fought) fights++; else expect(p.purse, f.name).toBeGreaterThan(12); p.hp = 10; put(p, 100, -60); run(w, 60 * 40); expect(['live', 'flee', 'cry', 'fetch', 'chase'].includes(f.mode), `${f.name} ${f.mode}`).toBe(true); expect(p.mark).toBe(0); expect(f.stage).toBe(0); expect(f.out, f.name).toBe(false);
    }
    expect(fights).toBeGreaterThan(0); expect(fights).toBeLessThan(all.length / 2.5); expect(refusals).toBeGreaterThan(0);
  });
  it('a gun is quickest, then a bow, then a blade, and a shot in the air hurries them', () => {
    const time = (arm: Arm, shot = false) => { const { w, f } = pair('Aldous Finch', 2, arm); for (let t = 0; t < 20; t++) step(w, [aim(w, f)]); for (let t = 0; t < 36; t++) step(w, [aim(w, f, { use: !t, using: true })]); f.nerve = 1; let n = 0; while (f.fear < 1 && n++ < 900) step(w, [aim(w, f, { fire: shot && n === 5, pitch: 1.1 })]); return n; };
    const gun = time('pistol'), bow = time('bow'), knife = time('knife'); expect(gun).toBeLessThan(bow); expect(bow).toBeLessThan(knife); expect(time('pistol', true)).toBeLessThan(gun * 0.75);
  });
  it('letting go early gets nothing and a good deal of shouting', () => {
    const { w, f } = pair('Aldous Finch'), p = w.players[0]; rob(w, f, 0.2); expect(f.stage).toBe(1); run(w, 50); expect(p.mark).toBe(0); expect(f.mode).toBe('flee'); expect(p.purse).toBe(12); run(w, 90); expect(w.cry.on).toBe(true);
  });
  it('somebody who reaches for a weapon can be talked out of it with a shot, or has to be fought', () => {
    const begin = () => { const q = pair('Widow Tansy', 5); for (let t = 0; t < 20; t++) step(q.w, [aim(q.w, q.f)]); for (let t = 0; t < 36; t++) step(q.w, [aim(q.w, q.f, { use: !t, using: true })]); q.f.nerve = 3; q.f.due = ROB.reach; q.f.fear = 0.6; return q; };
    const a = begin(); for (let t = 0; t < 30; t++) step(a.w, [aim(a.w, a.f, { fire: t === 3, pitch: 1.1 })]); expect(a.f.nerve).toBe(1); expect(a.f.mode).toBe('yield');
    const b = begin(), p = b.w.players[0]; for (let t = 0; t < 100; t++) step(b.w, [aim(b.w, b.f)]); expect(b.f.mode).toBe('stand'); expect(b.f.out).toBe(true); for (let t = 0; t < 60 * 30; t++) step(b.w, [still]); expect(p.hp < 10 || p.dead > 0 || p.look > 0).toBe(true); expect(b.f.mode).not.toBe('stand');
  });
  it('a dead victim tells nobody', () => {
    const { w, f } = pair('Aldous Finch'), p = w.players[0]; f.nerve = 1; rob(w, f, 6); wound(w, f, p, 99, 0, 0); expect(f.dead).toBeGreaterThan(0); run(w, 400); expect(p.price[0]).toBe(0); expect(w.cry.on).toBe(false); expect(p.mark).toBe(0);
  });
  it('a courier makes a run for it, and hands it over if you can keep up', () => {
    const { w, f } = pair('Quick Ysanne', 1), p = w.players[0], h = w.horses.find((q) => q.owner === f.id)!, mine = w.horses[0]; put(h, -60, -3); h.facing = 1.57; h.rider = 0; mount(w, f, h); put(mine, -64, -3); mine.facing = 1.57; mount(w, p, mine); p.kit.saddle = true; f.spot = spotOf('road1'); f.there = false; f.pocket = 5; let top = 0, got = false;
    for (let t = 0; t < 60 * 40 && !got; t++) { const a = yaw(w, f); step(w, [{ mx: Math.sin(a), mz: Math.cos(a), run: Math.hypot(f.x - p.x, f.z - p.z) > 5, aim: true, yaw: a, pitch: 0, use: t === 30, using: t >= 30 }]); top = Math.max(top, h.speed); got = p.purse > 20 && p.sack.length > 0; }
    expect(top).toBeGreaterThan(8); expect(got).toBe(true);
  });
});

describe('the mask', () => {
  const masked = (seed = 1) => { const q = pair('Aldous Finch', seed); q.f.facing = 0; put(q.f, -100, 30); step(q.w, [{ ...still, mask: true }]); put(q.f, -100, 62); q.w.players[0].pf = Math.PI; return q; };
  it('keeps it off the price if you get away', () => {
    const { w, f } = masked(), p = w.players[0]; expect(p.masked).toBe(true); f.nerve = 1; rob(w, f, 6); run(w, 300); expect(w.cry.on).toBe(true); expect(w.cry.known).toBe(false); expect(w.cry.hid).toBe(6); put(p, 110, -60); run(w, 60 * 15); expect(w.cry.on).toBe(false); expect(p.price).toEqual([0, 0]); expect(p.sack.length).toBe(1);
  });
  it('is no use once it slips, or once you are caught', () => {
    const a = masked(), p = a.w.players[0]; a.f.nerve = 1; rob(a.w, a.f, 6); run(a.w, 300); put(p, a.f.x + 3, a.f.z); a.f.facing = 1.57; step(a.w, [{ ...still, mask: true }]); run(a.w, 5); expect(a.w.cry.known).toBe(true); expect(p.price[0]).toBe(6);
    const b = masked(2), q = b.w.players[0]; b.f.nerve = 1; rob(b.w, b.f, 6); run(b.w, 300); q.price[0] = 0; let most = 0; const keep = b.w.cry.hid; caught(b.w, q); most = Math.max(most, keep); expect(most).toBe(6); expect(q.masked).toBe(false); expect(q.sack).toEqual([]); expect(b.w.players[0].purse).toBe(0);
  });
  it('fools nobody who watched it go on', () => {
    const { w, f } = pair('Aldous Finch'), p = w.players[0]; f.facing = 0; step(w, [{ ...still, mask: true }]); expect(f.knew).toBeGreaterThan(0); f.nerve = 1; rob(w, f, 6); run(w, 300); expect(w.cry.known).toBe(true); expect(p.price[0]).toBe(6);
  });
  it('makes a lawman ask, and then stop asking', () => {
    const { w, f } = pair('Jory Pike'), p = w.players[0]; p.out = false; put(f, 0, 0); put(p, 4, 0); f.facing = -1.57; step(w, [{ ...still, mask: true }]); f.facing = 1.57; let asked = false; for (let t = 0; t < 60 * 20 && !w.cry.on; t++) { p.held = 0; step(w, [still]); asked ||= w.events.some((e) => e.s === 'They want to see your face'); } expect(asked).toBe(true); expect(w.cry.on).toBe(true); expect(w.cry.known).toBe(false);
  });
  it('comes off in time, and nothing happens', () => {
    const { w, f } = pair('Jory Pike'), p = w.players[0]; p.out = false; put(f, 0, 0); put(p, 4, 0); f.facing = 1.57; step(w, [{ ...still, mask: true }]); run(w, 200); step(w, [{ ...still, mask: true }]); run(w, 60 * 20); expect(w.cry.on).toBe(false);
  });
});

describe('what shops remember', () => {
  it('shuts, comes back with a pistol, and settles down', () => {
    const { w, f } = pair('Hobb Fenn'), p = w.players[0]; f.nerve = 1; rob(w, f); expect(p.sack.length).toBeGreaterThan(0); expect(closed(w, f.id)).toBe(true); put(p, 300, -60); w.cry.on && hush(w, 'away'); const s = w.shops[TILLS.findIndex((t) => t.who === 28)]; expect(s.face).toBe(1); s.shut = 0.1; run(w, 120); expect(closed(w, f.id)).toBe(false); expect(wary(w, f.id)).toBe(true); expect(f.arm).toBe('pistol'); s.wary = 0.1; run(w, 120); expect(f.arm).toBe('none'); expect(s.face).toBe(0);
  });
  it('gives less the second time, and a newcomer does not know your face', () => {
    const { w, f } = pair('Hobb Fenn'), p = w.players[0], s = w.shops[TILLS.findIndex((t) => t.who === 28)]; f.nerve = 1; rob(w, f); const first = p.purse - 12; s.shut = 0; if (w.cry.on) hush(w, 'away'); run(w, 60 * 10); if (w.cry.on) hush(w, 'away'); p.purse = 0; put(p, f.x, f.z + 4); rouse(f); f.mode = 'live'; f.chat = f.id; f.chatT = 99; p.out = false; p.masked = false;
    f.there = true; put(p, f.x, f.z + 1.5); p.facing = Math.PI; f.sayT = 0; step(w, [still]); expect(p.offer?.text).toContain('remembers your face'); f.name = 'Somebody New'; step(w, [still]); expect(p.offer?.text ?? '').not.toContain('remembers'); expect(first).toBeGreaterThanOrEqual(18);
  });
});

describe('the fences', () => {
  it('stand where there is room, and pay more for things from across the river', () => {
    for (const [i, id] of (['fence0', 'fence1'] as const).entries()) {
      const s = SPOTS[spotOf(id)]; expect(clear(s.x, s.z, 0.5), id).toBe(true); const w = noon(), p = w.players[0], f = w.folk.find((q) => q.id === FIRST + 51 + i)!; expect(Math.hypot(f.x - s.x, f.z - s.z)).toBeLessThan(0.5); put(p, f.x, f.z - 1.5); p.sack = [{ kind: 4, town: i }, { kind: 4, town: 1 - i }]; step(w, [still]); expect(p.offer?.use).toBe('fence'); step(w, [{ ...still, use: true }]); expect(p.purse).toBe(12 + GOODS[4][1] + Math.round(GOODS[4][1] * ROB.local)); expect(p.sack).toEqual([]);
    }
  });
  it('shoot back, and never tell', () => {
    const w = noon(), p = w.players[0], f = w.folk.find((q) => q.id === FIRST + 51)!; put(p, f.x, f.z - 5); p.arm = 'pistol'; p.out = true; for (let t = 0; t < 30; t++) step(w, [aim(w, f, { pitch: 0, fire: t === 25 })]); run(w, 60); expect(f.mode === 'stand' || f.dead > 0).toBe(true); run(w, 60 * 30); expect(p.price[0]).toBe(0); expect(f.mode).not.toBe('stand');
  });
});

it('a game from before all this still loads', () => {
  const w = unpack(JSON.stringify(old))!; expect(w).not.toBeNull(); const p = w.players[0]; expect(p.purse).toBeGreaterThan(0); expect(p.price[0]).toBeGreaterThan(0); expect(p.sack).toEqual([]); expect(w.folk.filter((f) => f.trade === 'fence').length).toBe(2); run(w, 600);
});
