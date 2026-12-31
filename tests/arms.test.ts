import { describe, expect, it } from 'vitest';
import { OUTLAW } from '../src/sim/bandits';
import { ARMS, GUNS, ROLL, SHOT, SHOTS, STRIKE } from '../src/sim/feel';
import { morning, QUIVER, WHOLE, wound } from '../src/sim/fight';
import { rouse } from '../src/sim/folk';
import { clear } from '../src/sim/bodies';
import { mount } from '../src/sim/horse';
import { CAMPS, COUNTERS, FLETCHER } from '../src/sim/town';
import type { Arm, Bandit, InputFrame, World } from '../src/sim/types';
import { createWorld, step } from '../src/sim/world';

const still: InputFrame = { mx: 0, mz: 0, run: false };
const noon = (seed = 1) => { const w = createWorld(seed); w.sky.hour = 10; w.sky.rate = 0; w.sky.turn = -1; return w; };
const put = (o: { x: number; z: number; px: number; pz: number }, x: number, z: number) => { o.x = o.px = x; o.z = o.pz = z; };
/** Runs for so many steps and remembers everything that happened. */
const run = (w: World, n: number, f: (t: number) => InputFrame = () => still) => { const all: string[] = []; for (let t = 0; t < n; t++) { step(w, [f(t)]); all.push(...w.events.map((e) => e.kind)); } return all; };
/** Out on the trail with nobody about but these bandits, who do nothing by themselves. */
function field(arm: Arm, at: [number, number][] = []) { const w = noon(), p = w.players[0]; w.folk = []; w.deer = []; w.bandits = w.bandits.slice(0, at.length); w.bandits.forEach((b, i) => { b.camp = 0; b.inside = false; b.mode = 'chase'; b.stun = 999; b.arm = 'sword'; put(b, at[i][0], at[i][1]); }); put(p, 0, 0); p.facing = p.pf = 0; if (arm !== 'none') { p.arm = arm; p.out = true; } return { w, p, b: w.bandits as Bandit[] }; }
const look = (yaw: number, pitch = 0) => ({ ...still, yaw, pitch });
/** Level, or at the head of somebody so far off. */
/** Open ground, far enough from town for bandits to have business there. */
const OPEN = (() => { for (let r = 85; r < 130; r += 3) for (let a = 0; a < 6; a += 0.1) { const x = Math.sin(a) * r, z = Math.cos(a) * r; if (clear(x, z, 4)) return [x, z]; } throw new Error('nowhere'); })();
const chest = (d: number) => Math.atan2(1.1 - 1.45, d), crown = (d: number) => Math.atan2(1.72 - 1.45, d);

describe('the wheel', () => {
  it('brings out anything on it, and puts it away again', () => { const { w, p } = field('none'); ARMS.forEach((a, i) => { step(w, [{ ...still, pick: i }]); run(w, 20); expect(p.out ? p.arm : 'none').toBe(a); }); step(w, [{ ...still, draw: true }]); expect(p.out).toBe(false); run(w, 20); step(w, [{ ...still, draw: true }]); expect([p.out, p.arm]).toEqual([true, 'long']); });
  it('aiming and letting go never fires anything', () => { for (const a of ARMS) { const { w, p } = field(a); const seen = run(w, 200, (t) => ({ ...look(0), aim: t % 60 < 45 })); expect(seen.filter((e) => e === 'loose' || e === 'bang'), a).toEqual([]); expect(p.arrows).toBe(QUIVER); expect(p.shot).toBe(SHOT); } });
  it('aiming faces where you look, whichever way you walk', () => { for (const a of ARMS) { const { w, p } = field(a); run(w, 40, () => ({ mx: 1, mz: 0, run: true, yaw: 0, pitch: 0, aim: true })); expect(Math.abs(p.facing), a).toBeLessThan(0.05); expect(p.x, a).toBeGreaterThan(0.5); expect(p.speed, a).toBeLessThan(2.5); } });
});

describe('guns', () => {
  it('fire at once from the hip, and with aim', () => { for (const a of ['pistol', 'long'] as const) for (const aim of [false, true]) { const { w, b } = field(a, [[0, 8]]), was = b[0].hp; run(w, 1, () => ({ ...look(0, chest(8)), aim, fire: true })); expect(w.events.some((e) => e.kind === 'bang')).toBe(true); run(w, 12); expect(b[0].hp).toBeCloseTo(Math.max(0, was - GUNS[a].harm), 5); } });
  it('hold two and one, then load themselves from what you carry', () => {
    for (const a of ['pistol', 'long'] as const) { const { w, p } = field(a), g = GUNS[a]; let seen = run(w, 60, (t) => ({ ...look(0), fire: t % 20 === 0 && t < g.holds * 20 })); expect(seen.filter((e) => e === 'bang').length).toBe(g.holds); expect(p.loaded[a]).toBe(0); expect(p.load).toBeGreaterThan(0); seen = run(w, Math.ceil(g.reload * 60)); expect(seen).toContain('ready'); expect(p.loaded[a]).toBe(g.holds); expect(p.shot).toBe(SHOT - g.holds); }
  });
  it('do nothing without shot, and more can be bought', () => {
    const { w, p } = field('pistol'); p.shot = 0; p.loaded.pistol = 0; expect(run(w, 100, (t) => ({ ...look(0), fire: t % 30 === 0 }))).not.toContain('bang');
    const v = noon(), q = v.players[0]; v.bandits = []; run(v, 60 * 60); v.jobs = []; q.arm = 'pistol'; q.out = true; q.shot = 0; put(q, COUNTERS[FLETCHER].x, COUNTERS[FLETCHER].z); step(v, [still]); expect(q.offer?.use).toBe('balls'); step(v, [{ ...still, use: true }]); expect(q.shot).toBeGreaterThan(4); expect(q.shot).toBeLessThanOrEqual(SHOTS); expect(q.purse).toBe(8);
  });
  it('hurt far more in the head', () => { let dead = 0; for (let i = 0; i < 12; i++) { const { w, b } = field('pistol', [[0, 6]]); w.rng = i * 977 + 5; run(w, 14, (t) => ({ ...look(0, crown(6)), aim: true, fire: t === 0 })); if (b[0].dead) dead++; } expect(dead).toBe(12); });
  it('do not go through walls', () => { const w = noon(), p = w.players[0]; w.bandits = []; const f = w.folk[7]; w.folk = [f]; rouse(f); put(f, -7.5, 27); f.chatT = 999; f.chat = f.id; put(p, -7.5, 4); p.arm = 'long'; p.out = true; const was = f.hp; run(w, 60, (t) => ({ ...look(0), aim: true, fire: t === 5 })); expect(f.hp).toBe(was); expect(w.arrows.length).toBe(0); });
  it('stray further from the hip, on the run and in the air', () => {
    const miss = (f: Partial<InputFrame>, jump = false) => { let off = 0; for (let s = 1; s < 30; s++) { const { w, p } = field('long'); w.rng = s * 7919; if (jump) { step(w, [{ ...still, jump: true }]); run(w, 8); } else run(w, 20, () => ({ ...look(0), ...f, fire: false })); step(w, [{ ...look(0), ...f, fire: true }]); const a = w.arrows[0]; off += Math.abs(Math.atan2(a.vx, a.vz)); void p; } return off / 29; };
    const aimed = miss({ aim: true }), hip = miss({}), running = miss({ mz: 1, run: true }); expect(aimed).toBeLessThan(0.002); expect(hip).toBeGreaterThan(aimed * 3); expect(running).toBeGreaterThan(hip); expect(miss({}, true)).toBeGreaterThan(hip);
  });
  it('wake a camp, and empty the street', () => {
    const w = noon(), p = w.players[0], c = CAMPS[0]; put(p, c.x + 45, c.z); p.arm = 'pistol'; p.out = true; w.bandits.forEach((b) => { b.facing = Math.PI / 2; }); step(w, [{ ...look(Math.PI / 2), fire: true }]); expect(w.bandits.filter((b) => b.camp === 0 && b.mode === 'chase').length).toBe(5);
    const v = noon(3), q = v.players[0]; run(v, 60 * 40); q.arm = 'pistol'; q.out = true; step(v, [{ ...look(0, 1.2), fire: true }]); expect(v.folk.filter((f) => f.mode === 'flee').length).toBeGreaterThan(1); run(v, 60 * 8); expect(v.cry.on).toBe(false);
  });
  it('a wounded townsperson still raises the cry', () => { const w = noon(), p = w.players[0]; w.bandits = []; const f = w.folk.find((q) => q.trade === 'smith')!; rouse(f); put(f, 0, 6); put(p, 0, 0); p.arm = 'pistol'; p.out = true; run(w, 60 * 3, (t) => ({ ...look(0, chest(6)), fire: t === 0 })); expect(w.cry.on).toBe(true); expect(w.cry.blood).toBeGreaterThan(0); });
  it('work from the saddle', () => { const { w, p, b } = field('pistol', [[8, 0]]); put(w.horses[0], 0, 0); mount(w, p, w.horses[0]); const was = b[0].hp; run(w, 20, (t) => ({ ...look(Math.PI / 2, Math.atan2(1.1 - 2.35, 8)), aim: true, fire: t === 5 })); expect(b[0].hp).toBeLessThan(was); });
});

describe('a bow', () => {
  it('draws while you aim, and looses only when told to', () => { const { w, p, b } = field('bow', [[0, 9]]); run(w, 50, () => ({ ...look(0, 0.03), aim: true })); expect(p.pull).toBeGreaterThan(0.7); expect(w.arrows.length).toBe(0); step(w, [{ ...look(0, 0.03), aim: true, fire: true }]); expect(p.arrows).toBe(QUIVER - 1); run(w, 40); expect(b[0].hp).toBeLessThan(7); });
  it('can be let off quickly without aiming', () => { const { w, p } = field('bow'); step(w, [{ ...look(1), fire: true }]); expect(p.arrows).toBe(QUIVER - 1); expect(Math.abs(p.facing - 1)).toBeLessThan(0.05); });
});

describe('a knife', () => {
  it('is quicker than a sword and does not reach as far', () => {
    const blows = (a: Arm) => { const { w } = field(a); return run(w, 60, () => ({ ...still, fire: true })).filter((e) => e === 'stab' || e === 'slash').length; }; expect(blows('knife')).toBeGreaterThan(blows('sword'));
    const cut = (a: Arm, d: number) => { const { w, b } = field(a, [[0, d]]), was = b[0].hp; run(w, 12, (t) => ({ ...still, fire: t === 0 })); return was - b[0].hp; }; expect(cut('knife', 1.2)).toBeGreaterThan(0); expect(cut('sword', 2.05)).toBeGreaterThan(0); expect(cut('knife', 2.05)).toBe(0);
  });
  it('from behind, on somebody who has not noticed, is one kill that the rest do not hear', () => {
    const go = (from: number) => { const { w, p, b } = field('knife', [[0, 1.2], [0, 9]]); for (const q of b) { q.mode = 'live'; q.facing = q.pf = from; } step(w, [{ ...look(0), fire: true }]); b.forEach((q) => { q.mode = 'live'; }); p.t = 0.069; step(w, [still]); return b; };
    const back = go(0); expect(back[0].dead).toBeGreaterThan(0); expect(back[1].mode).toBe('live'); const front = go(Math.PI); expect(front[0].dead).toBe(0); expect(front[1].mode).toBe('chase');
  });
});

describe('a counter', () => {
  /** Presses at a moment in the other one's blow. */
  const at = (when: number, arm: Arm = 'sword', dodge = false) => { const { w, p, b } = field(arm, [[0, 1.4]]), f = b[0]; f.camp = 2; put(p, OPEN[0], OPEN[1]); put(f, OPEN[0], OPEN[1] + 1.4); f.stun = 0; f.cool = 0; f.facing = Math.PI; f.act = 'strike'; f.t = 0; f.out = true; const seen: string[] = []; for (let t = 0; t < 60; t++) { const now = f.act === 'strike' && f.t + 1 / 60 >= when && !seen.includes('pressed'); if (now) seen.push('pressed'); step(w, [now ? { ...still, hit: !dodge, dodge } : still]); seen.push(...w.events.map((e) => e.kind)); if (t > 42) break; } return { hp: p.hp, f, seen }; };
  it('works while the blow is coming, with anything in hand', () => { for (const a of ARMS) { const r = at(STRIKE.flash + 0.15, a); expect(r.seen, a).toContain('counter'); expect(r.hp, a).toBe(WHOLE); if (a !== 'none') expect(r.f.hp, a).toBeLessThan(7); expect(r.f.act, a).not.toBe('strike'); } });
  it('does nothing too early or too late', () => { expect(at(0.05).seen).not.toContain('counter'); const late = at(STRIKE.land + 0.03); expect(late.seen).not.toContain('counter'); expect(late.hp).toBeLessThan(WHOLE); });
  it('is not needed by those who roll', () => { const r = at(STRIKE.land - 0.12, 'sword', true); expect(r.seen).toContain('roll'); expect(r.hp).toBe(WHOLE); });
});

describe('a roll', () => {
  it('covers ground, passes under arrows, and has to be waited for', () => {
    const { w, p } = field('none'); step(w, [{ mx: 1, mz: 0, run: false, dodge: true }]); w.arrows.push({ x: p.x - 3, y: 1.2, z: 0, vx: 30, vy: 0, vz: 0, harm: 3, by: OUTLAW, name: 'x', rest: 0, ball: false, push: 0, stun: 0 }); run(w, 10); expect(p.hp).toBe(WHOLE); expect(w.arrows.some((a) => a.x > p.x)).toBe(true); run(w, 25); expect(p.x).toBeGreaterThan(2.2); expect(p.roll).toBe(0);
    const again = field('none'); expect(run(again.w, Math.ceil((ROLL.secs + ROLL.wait) * 60) - 2, () => ({ mx: 1, mz: 0, run: false, dodge: true })).filter((e) => e === 'roll').length).toBe(1);
  });
  it('is what jumping does while you aim', () => { const { w, p } = field('pistol'); run(w, 5, () => ({ ...look(0), aim: true })); step(w, [{ mx: 1, mz: 0, run: false, yaw: 0, pitch: 0, aim: true, jump: true }]); expect(p.act).toBe('roll'); expect(p.up).toBe(0); });
});

it('a press during a blow is not lost', () => { const { w } = field('sword'); expect(run(w, 60, (t) => ({ ...still, fire: t === 0 || t === 6 })).filter((e) => e === 'slash').length).toBe(2); });
it('any mixture of weapons leaves the world whole, and the same every time', () => {
  const go = () => { const w = createWorld(9), p = w.players[0]; w.sky.hour = 12; put(p, CAMPS[0].x + 20, CAMPS[0].z); for (let t = 0; t < 60 * 60; t++) step(w, [{ mx: Math.sin(t * 0.02), mz: Math.cos(t * 0.017), run: t % 200 < 90, yaw: Math.sin(t * 0.01) * 3, pitch: 0, aim: t % 130 < 60, fire: t % 23 === 0, hit: t % 57 === 0, pick: t % 240 === 0 ? (t / 240) % 6 : undefined, dodge: t % 311 === 0, reload: t % 401 === 0, jump: t % 173 === 0, draw: t % 977 === 0 }]); return JSON.stringify(w); };
  const a = go(); expect(a).toBe(go()); expect(a).not.toMatch(/NaN/);
});

describe('the dead', () => {
  /** One townsperson who stands still, and you, close enough to hit them. */
  const pair = (arm: Arm, d = 1.1) => { const w = noon(), p = w.players[0], f = w.folk.find((q) => q.name === 'Nell Hob')!; w.bandits = []; w.folk = [f]; rouse(f); put(p, 0, 0); put(f, 0, d); f.chatT = 9999; f.chat = p.id; p.facing = 0; if (arm !== 'none') { p.arm = arm; p.out = true; } return { w, p, f }; };
  const marks = (w: World, n: number, f: (t: number) => InputFrame) => { const all: number[] = []; for (let t = 0; t < n; t++) { step(w, [f(t)]); for (const e of w.events) if (e.kind === 'hit') all.push(e.n); } return all; };
  it('stay dead where they fell, whatever killed them', () => {
    for (const arm of ['knife', 'sword', 'bow', 'pistol', 'long'] as Arm[]) {
      const { w, p, f } = pair(arm, 1.2); for (let t = 0; t < 900 && !f.dead; t++) { p.held = 0; if (t % 40 === 0) { put(p, f.x - 1, f.z); p.facing = Math.PI / 2; } step(w, [{ ...look(Math.atan2(f.x - p.x, f.z - p.z), -0.2), fire: t % 40 === 0 }]); } expect(f.dead, arm).toBeGreaterThan(0);
      const name = f.name; run(w, 60); const { x, z } = f; put(p, x + 2, z); for (let t = 0; t < 60 * 60; t++) { step(w, [still]); if (f.act !== 'dead' || !f.dead || f.name !== name || Math.hypot(f.x - x, f.z - z) > 0.5) throw new Error(`${arm}: ${f.act} after ${t / 60} s`); }
    }
  });
  it('are never confused with those who are only knocked out', () => {
    const { w, p, f } = pair('none'); const m = marks(w, 60 * 4, (t) => { p.held = 0; return { ...look(Math.atan2(f.x - p.x, f.z - p.z)), fire: f.act !== 'down' && t % 40 === 0 }; }); expect(f.dead).toBe(0); expect(f.act).toBe('down'); expect(m).toContain(0); expect(Math.max(...m)).toBeLessThan(3);
  });
  it('a gun butt is a weapon, and kills like one', () => { for (const arm of ['pistol', 'long', 'bow'] as Arm[]) { const { w, p, f } = pair(arm); const m = marks(w, 60 * 6, (t) => { p.held = 0; if (t % 50 === 0 && !f.dead) { put(p, f.x - 1, f.z); p.facing = Math.PI / 2; } return { ...look(Math.atan2(f.x - p.x, f.z - p.z)), hit: t % 50 === 0, mz: 0 }; }); expect(f.act, arm).toBe('dead'); expect(Math.max(...m), arm).toBeGreaterThan(2); } });
  it('are not replaced by breakfast', () => { for (let s = 1; s < 12; s++) { const w = noon(s), f = w.folk[3]; w.sky.hour = 9; f.hp = 0.5; wound(w, f, { id: 0, x: 0, z: 0, name: 'x' }, 9, 0, 0); morning(w, true); run(w, 60 * 60); expect(f.dead, String(s)).toBeGreaterThan(0); } });
});
