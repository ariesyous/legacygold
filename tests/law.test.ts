import { describe, expect, it } from 'vitest';
import { NOTED, WANTED } from '../src/sim/feel';
import { wound } from '../src/sim/fight';
import { rouse } from '../src/sim/folk';
import { wrong } from '../src/sim/crime';
import { after, DOORS, seals } from '../src/sim/law';
import { CARTER, mount } from '../src/sim/horse';
import type { Folk, InputFrame, World } from '../src/sim/types';
import { createWorld, step } from '../src/sim/world';
import { SHEET } from '../src/render/actors';

const still: InputFrame = { mx: 0, mz: 0, run: false };
const run = (w: World, n: number, f: (t: number) => InputFrame = () => still) => { for (let t = 0; t < n; t++) step(w, [f(t)]); return w; };
const noon = (seed = 1) => { const w = createWorld(seed); w.sky.hour = 10; w.sky.rate = 0; w.sky.turn = -1; w.bandits = []; return w; };
const put = (o: { x: number; z: number; px: number; pz: number }, x: number, z: number) => { o.x = o.px = x; o.z = o.pz = z; };
/** A crowd too far off to do anything but watch, one after another to kill, and somebody in charge of not dying. */
const setup = (seed = 1) => { const w = noon(seed), p = w.players[0]; put(p, -8, 0); const near = w.folk.filter((f) => f.trade !== 'reeve' && f.trade !== 'hermit' && f.trade !== 'fisher'); near.forEach((f, i) => { rouse(f); put(f, -8 + (i % 5) * 2.2, 4 + Math.floor(i / 5)); }); return { w, p, near }; };
const kill = (w: World, f: Folk) => wound(w, f, w.players[0], 99, 0, 0);
const kinds = (w: World) => w.law.filter((o) => !o.inside && !o.dead && o.mode === 'chase').map((o) => o.trade);
/** Keep somebody alive and where they are, in plain sight, while the law arrives. */
const wait = (w: World, secs: number) => { const p = w.players[0]; let most = 0; for (let t = 0; t < secs * 60; t++) { p.hp = 10; p.held = 0; w.cry.lost = 0; w.cry.x = p.x; w.cry.z = p.z; step(w, [still]); most = Math.max(most, after(w)); } return most; };

describe('the wanted level', () => {
  it('goes up with what you have done', () => {
    const { w, p, near } = setup(); expect(seals(w)).toBe(0); p.slip = 99; wrong(w, p, 'thief', 1, 30); run(w, 90); expect(seals(w)).toBe(1); expect(p.price[0]).toBe(3);
    const want = [2, 3, 3, 4, 4, 4, 5]; for (let i = 0; i < 7; i++) { w.cry.rise = 0; w.cry.level = Math.min(w.cry.level, 5); kill(w, near[i]); w.cry.rise = 0; p.hp = 10; p.held = 0; step(w, [still]); expect(seals(w), `${i + 1} killings`).toBe(want[i]); } expect(p.price[0]).toBe(3 + 7 * 15);
  });
  it('climbs one seal at a time, so that everybody gets their turn', () => { const { w, p, near } = setup(9), at: number[] = []; for (let i = 0; i < 7; i++) kill(w, near[i]); for (let t = 0; t < 60 * 60; t++) { p.hp = 10; p.held = 0; w.cry.lost = 0; step(w, [still]); for (const e of w.events) if (e.kind === 'wanted') at.push(t / 60); } expect(at.length).toBe(3); expect(at[1] - at[0]).toBeCloseTo(WANTED.rise, 0); expect(at[2] - at[1]).toBeCloseTo(WANTED.rise, 0); });
  it('counts a man of the law twice, bandits never, and nothing that nobody saw', () => {
    const { w, p } = setup(), r = w.folk.find((f) => f.trade === 'reeve')!; rouse(r); put(r, -8, 1.5); kill(w, r); run(w, 90); expect(seals(w)).toBe(3); expect(p.price[0]).toBe(25);
    const v = createWorld(3), q = v.players[0], b = v.bandits[0]; put(q, b.x + 1, b.z); kill(v, b); run(v, 60); expect(seals(v)).toBe(0); expect(q.price[0]).toBe(0);
    const u = noon(2), s = u.players[0]; put(s, -100, 60); const f = u.folk[3]; u.folk = [f]; rouse(f); put(f, -100, 61); kill(u, f); run(u, 200); expect(u.cry.on).toBe(false); expect(u.cry.owed).toBe(0); expect(s.price[0]).toBe(0);
  });
  it('sends a posse, then hunters and dogs, then riders, and never more than ten', () => {
    for (const [dead, kind, n, dogs] of [[2, 'posse', 4, 0], [4, 'hunter', 4, 2], [7, 'rider', 6, 0]] as const) {
      const { w, near } = setup(dead); for (let i = 0; i < dead; i++) kill(w, near[i]); run(w, 80); w.players[0].hp = 10; expect(w.cry.on).toBe(true); for (let i = 0; i < 3; i++) { w.cry.rise = 0; wait(w, 0.1); } const most = wait(w, 12);
      expect(kinds(w).filter((k) => k === kind).length, kind).toBe(n); expect(kinds(w).every((k) => k === kind)).toBe(true); expect(w.dogs.filter((d) => d.x < 5000).length).toBe(dogs); expect(most).toBeLessThanOrEqual(WANTED.most);
    }
  });
  it('comes from out of sight, and fills its own gaps', () => {
    const { w, p, near } = setup(5); for (let i = 0; i < 2; i++) kill(w, near[i]); let from = 999; const seen = new Set<number>();
    for (let t = 0; t < 60 * 14; t++) { p.hp = 10; p.held = 0; w.cry.lost = 0; step(w, [still]); for (const o of w.law) if (!o.inside && !seen.has(o.id)) { seen.add(o.id); from = Math.min(from, Math.hypot(o.x - p.x, o.z - p.z)); } } expect(from).toBeGreaterThan(36);
    for (const o of w.law) if (!o.inside && !o.dead) wound(w, o, { id: 0, x: 0, z: 0, name: 'nobody' }, 99, 0, 0); expect(kinds(w).length).toBe(0); wait(w, WANTED.again * 2 + 4); expect(kinds(w).length).toBe(4);
  });
  it('gives up once it has lost you, goes home, and leaves the price where it was', () => {
    const { w, p, near } = setup(6); for (let i = 0; i < 4; i++) kill(w, near[i]); wait(w, 10); const price = p.price[0]; expect(price).toBe(60);
    let t = 0; for (; t < 60 * 120 && w.cry.on; t++) { p.hp = 10; put(p, 150, -120 + (t % 2) * 0.01); if (t < 60) for (const d of w.dogs) put(d, 0, 0); step(w, [still]); } expect(w.cry.on).toBe(false); expect(t).toBeGreaterThan(60 * 30); expect(p.price[0]).toBe(price);
    w.hunt = 9999; put(p, 150, -120); run(w, 60 * 70, () => { p.hp = 10; return still; }); expect(w.law.every((o) => o.inside)).toBe(true); expect(w.horses.every((h) => h.rider === 0 || h.id >= CARTER)).toBe(true); expect(w.dogs.every((d) => d.x > 5000)).toBe(true);
  });
});

describe('the price on your head', () => {
  it('can be paid at the reeve\'s door', () => { const w = noon(), p = w.players[0]; w.folk = []; p.price[0] = 30; p.purse = 45; put(p, ...DOORS[0]); step(w, [still]); expect(p.offer?.use).toBe('amends'); step(w, [{ ...still, use: true }]); expect(p.price[0]).toBe(0); expect(p.purse).toBe(15); });
  it('or served, if you cannot', () => { const w = noon(), p = w.players[0], day = w.day; p.price[0] = 60; p.purse = 5; put(p, ...DOORS[0]); w.folk.forEach((f) => { if (f.trade === 'reeve') put(f, 60, 0); }); step(w, [still]); expect(p.offer?.use).toBe('serve'); step(w, [{ ...still, use: true }]); expect(p.price[0]).toBe(0); expect(p.purse).toBe(0); expect(w.day).toBe(day + 2); expect(w.events.some((e) => e.kind === 'jailed')).toBe(true); run(w, 120); expect(w.cry.on).toBe(false); });
  it('gets you recognised, but not for a trifle', () => {
    for (const [price, on] of [[5, false], [30, true]] as const) { const w = noon(), p = w.players[0], r = w.folk.find((f) => f.trade === 'reeve')!; w.folk = [r]; rouse(r); put(r, 0, 0); put(p, 4, 0); r.facing = 1.57; r.chat = r.id; r.chatT = 99; p.price[0] = price; run(w, 60 * 6, () => { r.facing = 1.57; p.held = 0; p.hp = 10; return still; }); expect(w.cry.on, String(price)).toBe(on); }
  });
  it('brings hunters out on the road, but only if it is worth their while', () => {
    for (const [price, come] of [[NOTED.hunted, false], [NOTED.hunted + 20, true]] as const) { const w = noon(4), p = w.players[0]; w.folk = []; put(p, -130, 30); p.price[0] = price; let got = false; for (let t = 0; t < 60 * 240 && !got; t++) { p.hp = 10; step(w, [still]); got = kinds(w).includes('hunter'); } expect(got, String(price)).toBe(come); }
  });
  it('dies with you', () => { const w = noon(), p = w.players[0]; p.price[0] = 80; wound(w, p, { id: 0, x: 0, z: 0, name: 'nobody' }, 99, 0, 0); run(w, 200); expect(p.price[0]).toBe(0); expect(p.look).toBe(1); });
  it('two seals and they would rather have you alive', () => {
    const { w, p, near } = setup(8); p.purse = 9; kill(w, near[0]); let jailed = false, died = false; for (let t = 0; t < 60 * 60 && !jailed && !died; t++) { step(w, [still]); jailed = w.events.some((e) => e.kind === 'jailed'); died = w.events.some((e) => e.kind === 'died'); } expect(jailed).toBe(true); expect(p.look).toBe(0); expect(p.price[0]).toBe(0);
  });
});

describe('afterwards', () => {
  it('there is room on the sheet for everybody', () => { const w = createWorld(1), n = w.players.length + w.folk.length + w.bandits.length + w.law.length + w.horses.length + w.deer.length + w.dogs.length; expect(n).toBeLessThanOrEqual(SHEET.rows); expect(SHEET.rows).toBeLessThanOrEqual(SHEET.across ** 2); });
  for (const part of [0, 1, 2, 3]) it(`nobody is left stuck or broken by long trouble, part ${part + 1}`, () => {
    for (let s = 0; s < 5; s++) {
      const seed = part * 5 + s + 1, w = createWorld(seed), p = w.players[0]; if (seed % 2) mount(w, p, w.horses[0]); for (let i = 0; i < 1 + (seed % 7); i++) { const f = w.folk[i + 2]; rouse(f); put(f, p.x + i, p.z + 2); w.folk[1].hp = 9; wound(w, f, p, 99, 0, 0); }
      for (let t = 0; t < 60 * 100; t++) { const a = Math.floor(t / 240) * 2.4 + seed; p.hp = Math.max(p.hp, 4); step(w, [{ mx: Math.sin(a), mz: Math.cos(a), run: t % 700 < 500, hit: t % 47 === 0, fire: t % 53 === 0, dodge: t % 190 === 0, use: t % 97 === 0, jump: t % 211 === 0 }]); expect(after(w)).toBeLessThanOrEqual(WANTED.most); }
      for (const o of [p, ...w.folk, ...w.law, ...w.horses, ...w.dogs]) for (const v of [o.x, o.z, o.facing, o.speed]) expect(Number.isFinite(v)).toBe(true); expect(JSON.parse(JSON.stringify(w))).toEqual(w);
      for (const h of w.horses) if (h.rider) expect([p, ...w.folk, ...w.law].some((o) => o.id === h.rider && o.horse === h.id), h.name).toBe(true);
    }
  });
  it('the same inputs always give the same chase', () => { const go = () => { const { w, near } = setup(3); for (let i = 0; i < 7; i++) kill(w, near[i]); run(w, 60 * 25, (t) => ({ mx: 1, mz: Math.sin(t / 90), run: true, fire: t % 40 === 0 })); return JSON.stringify(w); }; expect(go()).toBe(go()); });
});
