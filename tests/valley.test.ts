import { describe, expect, it } from 'vitest';
import { CHIEF } from '../src/sim/bandits';
import { clear } from '../src/sim/bodies';
import { FORT, LANES, LEFT } from '../src/sim/country';
import { NAMED, seen, CELLS } from '../src/sim/find';
import { loose } from '../src/sim/fight';
import { driveTo, GALLOP, mount } from '../src/sim/horse';
import { fresh, route } from '../src/sim/paths';
import { ground, PLACES, PROPS, ROCKS, shore, START, TREES } from '../src/sim/town';
import type { InputFrame, World } from '../src/sim/types';
import { createWorld, step } from '../src/sim/world';
import old from './town.json';

const still: InputFrame = { mx: 0, mz: 0, run: false };
const noon = (seed = 1) => { const w = createWorld(seed); w.sky.hour = 10; w.sky.rate = 0; w.sky.turn = -1; return w; };
const put = (o: { x: number; z: number; px: number; pz: number }, x: number, z: number) => { o.x = o.px = x; o.z = o.pz = z; };

describe('the wider valley', () => {
  it('has not moved a thing in town', () => {
    const lost = (was: unknown[][], now: { kind: string; x: number; z: number }[], far: number) => (was as [string, number, number][]).filter(([k, x, z]) => Math.hypot(x, z) < far && !now.some((q) => q.kind === k && Math.hypot(q.x - x, q.z - z) < 0.02));
    expect(lost(old.trees, TREES, 74)).toEqual([]); expect(lost(old.rocks, ROCKS, 74)).toEqual([]); expect(lost(old.props, PROPS, 999)).toEqual([]);
  });
  it('can be crossed to every place, on foot and on horseback', () => { for (const s of PLACES) for (const wide of [false, true]) { const way = route(START.x, START.z, s.x + (s.id === 'fort' ? -4 : 0), s.z + (s.id === 'stones' ? 3 : 0), wide); expect(way, `${s.name} ${wide ? 'riding' : 'walking'}`).not.toBeNull(); } });
  it('keeps its roads clear and dry enough, and not too steep', () => {
    for (const l of LANES) for (let i = 1; i < l.pts.length; i++) { const [ax, az] = l.pts[i - 1], [bx, bz] = l.pts[i], d = Math.hypot(bx - ax, bz - az); for (let k = 0; k < d; k++) { const x = ax + ((bx - ax) * k) / d, z = az + ((bz - az) * k) / d; if (!PLACES.some((s) => Math.hypot(s.x - x, s.z - z) < s.flat)) expect(clear(x, z, 0.5), `${x.toFixed(1)}, ${z.toFixed(1)}`).toBe(true); } if (shore(ax, az) > 14 && shore(bx, bz) > 14) expect(Math.abs(ground(bx, bz) - ground(ax, az)) / d, `${ax.toFixed(0)}, ${az.toFixed(0)}`).toBeLessThan(0.75); }
  });
  it('leaves its gold where a hand can get to it', () => { for (const [x, z] of LEFT) { let ok = false; for (let a = 0; a < 24; a++) for (const r of [0.2, 0.7, 1.2]) if (clear(x + Math.sin(a) * r, z + Math.cos(a) * r, 0.3)) ok = true; expect(ok, `${x}, ${z}`).toBe(true); } });
  it('a horse with somewhere to go gets there, and the place is found', () => {
    for (const s of PLACES) {
      const w = noon(), p = w.players[0], h = w.horses[0]; w.bandits = []; w.folk = []; mount(w, p, h); let there = false;
      const tx = s.x + (s.id === 'fort' ? -4 : 0), tz = s.z + (s.id === 'stones' ? 4 : 0);
      for (let t = 0; t < 60 * 150 && !there; t++) { fresh(); there = driveTo(w, h, tx, tz, GALLOP, 5); const a = h.facing; step(w, [{ mx: Math.sin(a), mz: Math.cos(a), run: false }]); }
      expect(there, s.name).toBe(true); expect(w.found).toContain(s.id);
    }
  });
  it('remembers what you have seen, and says so once', () => {
    const w = noon(), p = w.players[0], s = PLACES[0]; w.bandits = []; let told = 0; const count = () => { let n = 0; for (let j = 0; j < CELLS; j++) for (let i = 0; i < CELLS; i++) if (seen(w, i, j)) n++; return n; };
    for (let t = 0; t < 30; t++) step(w, [still]); const first = count(); expect(first).toBeGreaterThan(8); expect(first).toBeLessThan(40); put(p, s.x, s.z); for (let t = 0; t < 90; t++) { step(w, [still]); told += w.events.filter((e) => e.kind === 'found').length; } expect(told).toBe(1); expect(count()).toBeGreaterThan(first); expect(NAMED.length).toBe(16);
  });
  it('Farthing comes from the far side of it', () => { const w = noon(), p = w.players[0], h = w.horses[0]; w.bandits = []; put(p, PLACES[4].x + 14, PLACES[4].z); step(w, [{ ...still, whistle: true }]); for (let t = 0; t < 60 * 45; t++) step(w, [still]); expect(Math.hypot(h.x - p.x, h.z - p.z)).toBeLessThan(5); });
});

describe('deer', () => {
  const by = (w: World, d: number, speed: number) => { const p = w.players[0], q = w.deer[0]; q.x = q.px = q.gx = q.hx; q.z = q.pz = q.gz = q.hz; put(p, q.x - d, q.z); w.bandits = []; w.folk = []; let ran = false; for (let t = 0; t < 60; t++) { p.speed = speed; step(w, [{ mx: 0, mz: speed ? (t % 40 < 20 ? 1 : -1) * 0.5 : 0, run: speed > 3 }]); if (q.mode === 'bolt') ran = true; } return ran; };
  it('let you stand and watch, and bolt when you run at them', () => { expect(by(noon(), 20, 0)).toBe(false); expect(by(noon(), 20, 4)).toBe(true); });
  it('can be brought down with an arrow, and carried home', () => {
    const w = noon(), p = w.players[0], d = w.deer[0]; w.bandits = []; w.folk = []; put(p, d.x - 12, d.z); loose(w, p, Math.PI / 2, 0.02, 44, 5); for (let t = 0; t < 60; t++) step(w, [still]); expect(d.dead).toBeGreaterThan(0);
    put(p, d.x - 1, d.z); step(w, [still]); expect(p.offer?.use).toBe('skin'); step(w, [{ ...still, use: true }]); expect(p.venison).toBe(1);
  });
});

describe('Wolf Crown', () => {
  it('has a chief who is worth the trouble', () => { const w = noon(3), c = w.bandits.find((b) => b.id === CHIEF)!; expect(c.hp).toBeGreaterThan(15); expect(c.pocket).toBeGreaterThan(30); expect(Math.hypot(c.x - FORT.x, c.z - FORT.z)).toBeLessThan(6); });
  it('comes out to meet you, and goes home again', () => {
    const w = noon(3), p = w.players[0], gang = w.bandits.filter((b) => b.camp === 3); w.folk = []; put(p, FORT.x - 12, FORT.z); for (let t = 0; t < 60; t++) step(w, [still]); expect(gang.filter((b) => b.mode === 'chase').length).toBe(6);
    put(p, 0, 0); for (let t = 0; t < 60 * 60; t++) step(w, [still]); for (const b of gang) expect(Math.hypot(b.x - FORT.x, b.z - FORT.z), b.name).toBeLessThan(90);
  });
});
