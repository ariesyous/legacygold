import { describe, expect, it } from 'vitest';
import old from './save5.json';
import { BOSSES, CHIEF, DENS, DUEL, MAGPIE, NELL, TAM } from '../src/sim/bandits';
import { wanted, worth } from '../src/sim/boss';
import { settle } from '../src/sim/bodies';
import { facing, GROUNDS, PACES, stranger } from '../src/sim/duel';
import { BOSS, DUELS } from '../src/sim/feel';
import { WHOLE, wound } from '../src/sim/fight';
import { DOORS } from '../src/sim/law';
import { sound } from '../src/sim/raid';
import { hallBy } from '../src/sim/halls';
import { through } from '../src/sim/rooms';
import { spotOf, TOWNS } from '../src/sim/town';
import type { InputFrame, World } from '../src/sim/types';
import { createWorld, step } from '../src/sim/world';
import { pack, unpack } from '../src/save';

const still: InputFrame = { mx: 0, mz: 0, run: false }, tap: InputFrame = { ...still, use: true };
const run = (w: World, n: number, f: (t: number) => InputFrame = () => still) => { for (let t = 0; t < n; t++) step(w, [f(t)]); return w; };
const noon = (seed = 1) => { const w = createWorld(seed); w.sky.hour = 11; w.sky.rate = 0; w.sky.turn = -1; w.trouble = { road: 1e9, raid: 1e9 }; return w; };
const put = (o: { x: number; z: number; px: number; pz: number }, x: number, z: number) => { o.x = o.px = x; o.z = o.pz = z; };
const far = (a: { x: number; z: number }, b: { x: number; z: number }) => Math.hypot(a.x - b.x, a.z - b.z);
const who = (w: World, id: number) => w.bandits.find((b) => b.id === id)!;
const kill = (w: World, id: number) => { const p = w.players[0], b = who(w, id); put(p, b.x + 1.5, b.z); settle(p); wound(w, b, p, 99, 0, 0); return b; };

describe('whoever runs a camp', () => {
  it('is somebody, at each of the four, and is on a poster', () => { const w = noon(), l = wanted(w); expect(l.map((b) => b.camp).sort()).toEqual([0, 1, 3, 4]); expect(l.map((b) => b.name)).toEqual(expect.arrayContaining(['Nell Blackfeather', 'Tam Cinder', 'The Magpie'])); for (let s = 1; s < 30; s++) for (const b of wanted(createWorld(s))) { expect(worth(b)).toBeGreaterThanOrEqual(45); expect(worth(b)).toBeLessThanOrEqual(80); } });
  it('empties the camp by dying, for five days, and then there is somebody new', () => {
    for (const id of [NELL, TAM, CHIEF, MAGPIE]) {
      const w = noon(3), b = who(w, id), name = b.name, camp = b.camp, crew = () => w.bandits.filter((q) => q.camp === camp && !q.dead && !q.inside).length; expect(crew()).toBeGreaterThan(3); kill(w, id); const p = w.players[0]; run(w, 60 * 30, () => { p.hp = WHOLE; return still; }); expect(crew()).toBe(0);
      put(p, 0, 0); w.quiet[camp] = 16; run(w, 60 * 14); expect(crew()).toBe(0); w.bandits.forEach((q) => { q.back = Math.min(q.back, 0); }); run(w, 60 * 4); expect(crew()).toBeGreaterThan(3); expect(who(w, id).dead).toBe(0); expect(who(w, id).name).not.toBe(name); expect(who(w, id).hp).toBe(BOSSES[id].hp);
    } expect(BOSS.empty / 480).toBe(5);
  });
  it('sends no raids while the camp is empty', () => { const w = noon(); w.quiet[4] = 100; expect(sound(w, 1)).toBe(false); for (let i = 0; i < 12; i++) { w.quiet = [100, 0, 0, 100, 0]; expect(sound(w, 0)).toBe(true); expect(w.raid.den).toBe(1); } });
  it('is paid for at either door, or at the desk inside, once', () => {
    for (const [i, door] of DOORS.entries()) for (const desk of [false, true]) { const w = noon(2), b = kill(w, TAM), p = w.players[0], n = worth(b); expect(p.jobs.at(-1)).toMatchObject({ kind: 'head', name: 'Tam Cinder', pay: n }); w.bandits.forEach((q) => { q.inside = true; }); if (desk) { const h = hallBy(spotOf(i ? 'in24' : 'in1'))!; through(w, p, h, true); put(p, h.counter!.x, h.counter!.z); } else put(p, door[0], door[1]); const was = p.purse; run(w, 1); expect(p.offer?.text).toContain('Claim'); run(w, 1, () => tap); expect(p.purse).toBe(was + n); run(w, 20); if (!desk) expect(w.posted).toBe(true); run(w, 1, () => tap); expect(p.purse).toBe(was + n); expect(w.cry.on).toBe(false); }
  });
  /** A swordsman who runs straight in, on his own against each of them. */
  it('can be beaten, and can beat somebody who only stands there', () => {
    for (const id of [NELL, TAM, MAGPIE]) for (const fights of [true, false]) {
      const w = noon(4), b = who(w, id), c = DENS[b.camp], p = w.players[0]; w.bandits.forEach((q) => { if (q !== b) { q.dead = 1; q.inside = true; q.back = 1e9; } }); put(p, c.x + 14, c.z + 8); settle(p); p.arm = 'long'; p.shot = 40; p.out = fights;
      run(w, 60 * 75, (t) => (b.dead || p.dead || !fights ? { ...still, mx: !fights && far(p, b) > 12 ? b.x - p.x : 0, mz: !fights && far(p, b) > 12 ? b.z - p.z : 0 } : { ...still, yaw: Math.atan2(b.x - p.x, b.z - p.z), seek: true, aim: far(p, b) < 25, fire: t % 20 === 0, mx: far(p, b) > 18 ? b.x - p.x : b.z - p.z, mz: far(p, b) > 18 ? b.z - p.z : p.x - b.x, run: true }));
      expect(!!b.dead || p.deeds.bandits > 0).toBe(fights); if (!fights) expect(p.hp < WHOLE || p.name !== '').toBe(true);
    }
  });
  it('has a way of fighting', () => {
    const start = (id: number, d: number) => { const w = noon(5), b = who(w, id), p = w.players[0]; w.bandits.forEach((q) => { if (q !== b) { q.dead = 1; q.inside = true; q.back = 1e9; } }); put(p, b.x + d, b.z); settle(p); b.facing = Math.PI / 2; return { w, b, p }; };
    // Nell never stands still, and fires twice.
    { const { w, b, p } = start(NELL, 9); let shots: number[] = [], still_ = 0; run(w, 60 * 20, (t) => { p.hp = WHOLE; for (const e of w.events) if (e.kind === 'bang' && e.who === b.id) shots.push(t); if (b.mode === 'chase' && b.speed < 1) still_++; return still; }); expect(shots.length).toBeGreaterThan(5); expect(shots.some((t, i) => i > 0 && t - shots[i - 1] < 30)).toBe(true); expect(still_).toBeLessThan(120); }
    // Tam is slow, and sends people flying.
    { const { w, b, p } = start(TAM, 2.2); let hit = 0, glint = 0, high = 0; run(w, 60 * 14, (t) => { for (const e of w.events) { if (e.kind === 'glint' && e.who === b.id && !hit) glint = t; if (e.kind === 'cut' && e.who === p.id && !hit) hit = t; } high = Math.max(high, p.up); if (hit) p.hp = WHOLE; return still; }); expect(hit - glint).toBeGreaterThan(28); expect(high).toBeGreaterThan(0.2); }
    // The Magpie shoots from a long way off, and then moves.
    { const { w, b, p } = start(MAGPIE, 26); b.mode = 'chase'; b.jx = p.x; b.jz = p.z; const from: [number, number][] = []; run(w, 60 * 40, () => { p.hp = WHOLE; for (const e of w.events) if (e.kind === 'bang' && e.who === b.id) from.push([b.x, b.z]); return still; }); expect(from.length).toBeGreaterThan(2); for (let i = 1; i < from.length; i++) expect(Math.hypot(from[i][0] - from[i - 1][0], from[i][1] - from[i - 1][1])).toBeGreaterThan(3); }
  });
});

/** Somebody is waiting in this town, and you are standing in front of them with money. */
function meet(town: number, seed = 2) {
  const w = noon(seed), p = w.players[0]; w.day = 2; put(p, town ? 300 : 440, town ? 70 : 60); for (let i = 0; i < 60 * 60 && !(w.duel.stage as string).startsWith('w'); i++) { step(w, [still]); if (w.duel.stage === 'wait' && w.duel.town !== town) { w.duel.day = 0; w.duel.stage = 'none'; stranger(w).inside = true; } } expect(w.duel.stage).toBe('wait'); expect(w.duel.town).toBe(town);
  const g = GROUNDS[town]; put(p, g.x + Math.sin(g.a) * 1.7, g.z + Math.cos(g.a) * 1.7); p.purse = 60; run(w, 2); return { w, p, b: stranger(w), stake: w.duel.stake, look: () => Math.atan2(stranger(w).x - p.x, stranger(w).z - p.z) };
}
describe('a duel', () => {
  it('is every other day, in the middle of it, for 15 to 40 pence', () => { const w = noon(); w.day = 3; run(w, 400); expect(w.duel.stage).toBe('none'); w.day = 4; w.sky.hour = 8; run(w, 200); expect(w.duel.stage).toBe('none'); w.sky.hour = 10.5; put(w.players[0], 200, 60); run(w, 200); expect(w.duel.stage).toBe('wait'); expect(w.duel.stake).toBeGreaterThanOrEqual(15); expect(w.duel.stake).toBeLessThanOrEqual(40); w.sky.hour = 16; run(w, 60 * 70); expect(w.duel.stage).toBe('none'); expect(stranger(w).inside).toBe(true); run(w, 200); expect(w.duel.stage).toBe('none'); });
  for (const town of [0, 1]) describe(`in ${TOWNS[town].name}`, () => {
    const until = (w: World, look: () => number) => { let n = 0; while (w.duel.stage === 'stand' && n++ < 700) step(w, [{ ...still, yaw: look() }]); expect(w.duel.stage).toBe('draw'); };
    it('is won by the quicker hand, pays, and is no crime', () => { const { w, p, b, stake, look } = meet(town); run(w, 1, () => tap); expect(facing(w, p)).toBe(true); expect(far(p, b)).toBeCloseTo(PACES, 1); until(w, look); run(w, 60 * 3, (t) => ({ ...still, yaw: look(), pitch: 0, aim: t < 70 && t > 6, fire: t === 45 || t === 60 })); expect(b.dead).toBeGreaterThan(0); expect(p.purse).toBe(60 + stake); expect(w.cry.on).toBe(false); expect(p.price).toEqual([0, 0]); });
    it('is lost by the slower one, who lives', () => { const { w, p, stake, look } = meet(town); run(w, 1, () => tap); until(w, look); let low = WHOLE; run(w, 60 * 14, () => { low = Math.min(low, p.hp); return { ...still, yaw: look() }; }); expect(low).toBe(1); expect(p.dead).toBe(0); expect(p.name).toBe('You'); expect(p.purse).toBe(60 - stake); expect(facing(w)).toBe(false); expect(p.act).not.toBe('down'); });
    it('is forfeit if you draw before the bell', () => { const { w, p, b, stake, look } = meet(town); run(w, 1, () => tap); run(w, Math.ceil(DUELS.grace * 60) + 5, () => ({ ...still, yaw: look() })); step(w, [{ ...still, aim: true, yaw: look() }]); expect(facing(w)).toBe(false); expect(p.purse).toBe(60 - stake); expect(b.dead).toBe(0); expect(p.hp).toBe(WHOLE); });
    it('can be walked away from', () => { const { w, p, b } = meet(town); run(w, 1, () => tap); run(w, 60 * 3, () => ({ ...still, mx: 1 })); expect(facing(w)).toBe(false); expect(p.purse).toBe(60); expect(b.dead).toBe(0); expect(p.speed).toBeGreaterThan(1); });
  });
  it('does not touch anybody else', () => { const { w, look } = meet(0), hp = w.folk.map((f) => f.hp); run(w, 1, () => tap); while (w.duel.stage === 'stand') step(w, [{ ...still, yaw: look() }]); run(w, 60 * 2, (t) => ({ ...still, yaw: look() + 0.4, aim: true, fire: t % 20 === 0 })); expect(w.folk.filter((f) => f.dead).length).toBe(0); expect(w.folk.map((f) => f.hp).every((h, i) => h >= hp[i])).toBe(true); });
  it('has nobody standing in between, and nobody complaining afterwards', () => { const { w, p, look } = meet(0), g = GROUNDS[0], r = w.folk.find((f) => f.trade === 'reeve')!; put(r, g.x + 6, g.z + 0.3); r.inside = false; run(w, 1, () => tap); let n = 0; while (w.duel.stage === 'stand' && n++ < 700) step(w, [{ ...still, yaw: look() }]); expect(w.folk.some((f) => !f.inside && !f.dead && f.x > g.x && f.x < g.x + PACES && Math.abs(f.z - g.z) < 1.2)).toBe(false); run(w, 60 * 8, (t) => ({ ...still, yaw: look(), pitch: 0, aim: t < 50, fire: t === 45 })); expect(p.purse).toBeGreaterThan(60); expect(w.folk.some((f) => f.mode === 'nag')).toBe(false); });
  it('needs the money, and takes no notice of a gunshot down the street', () => { const { w, p, b } = meet(0); p.purse = 3; run(w, 1); expect(p.offer?.use).toBe('info'); put(p, 20, 0); p.arm = 'long'; p.out = true; p.loaded.long = 1; run(w, 40, (t) => ({ ...still, yaw: 0, fire: t === 5 })); expect(b.mode).toBe('live'); });
});

describe('a game from before all this', () => {
  it('comes along, with everything in it', () => {
    const w = unpack(JSON.stringify(old))!; expect(w).not.toBeNull(); const p = w.players[0]; expect(p.purse).toBe(164); expect(p.price).toEqual([9, 26]); expect(w.claim.stage).toBe(1); expect(w.found).toEqual(['abbey', 'gibbet']); expect(wanted(w).length).toBe(4); expect(w.bandits.filter((b) => b.camp === DUEL).length).toBe(1); run(w, 600); expect(unpack(pack(w))).toEqual(JSON.parse(JSON.stringify({ ...w, events: [] })));
  });
  it('and a bounty on the chief is still there, earned or not', () => { const q = JSON.parse(JSON.stringify(old)); const j = { ...q.w.players[0].jobs[0], kind: 'bounty', to: 3, name: 'Godric Wolf', pay: 58, got: true }; q.w.players[0].jobs = [j, { ...j, id: 5, got: false }]; const w = unpack(JSON.stringify(q))!; const p = w.players[0], b = who(w, CHIEF); expect(p.jobs).toEqual([{ ...j, kind: 'head', from: 0 }, { ...j, kind: 'head', from: 0, id: 5, got: false }]); p.jobs[1].name = b.name; kill(w, CHIEF); expect(p.jobs.map((k) => k.got)).toEqual([true, true]); expect(p.jobs[1].pay).toBe(worth(b)); const v = unpack(JSON.stringify(q))!, c = who(v, CHIEF); v.players[0].jobs[1].name = c.name; wound(v, c, v.folk[0], 99, 0, 0); expect(v.players[0].jobs[1].got).toBe(true); });
});
