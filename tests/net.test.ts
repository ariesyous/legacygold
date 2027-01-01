import { describe, expect, it } from 'vitest';
import { copy, count, diff, mirror, patch } from '../src/net/delta';
import { clean, STILL, tidy } from '../src/net/play';
import type { Wire } from '../src/net/wire';
import { arrive } from '../src/sim/company';
import type { World } from '../src/sim/types';
import { createWorld, step } from '../src/sim/world';
import { calm, link } from './link';

describe('what has changed', () => {
  it('is enough to keep a copy true', () => {
    const w = createWorld(3); arrive(w, 'k', 'Sam'); const a = mirror(w), b = copy(JSON.parse(JSON.stringify(a)) as World); let most = 0;
    for (let t = 0; t < 2400; t++) { step(w, [{ mx: Math.sin(t / 80), mz: Math.cos(t / 80), run: true, fire: t % 50 === 0, pick: t === 100 ? 4 : undefined }, { mx: 1, mz: 0, run: false }]); if (t % 4 === 3) { count(a, 4); const d = JSON.stringify(diff(a, w) ?? []); most = Math.max(most, d.length); count(b, 4); patch(b, JSON.parse(d)); } }
    expect(JSON.stringify(b)).toBe(JSON.stringify(a)); expect(a.players[0].x).toBeCloseTo(w.players[0].x, 2); for (const [i, f] of w.folk.entries()) { expect(a.folk[i].x).toBeCloseTo(f.x, 2); expect(Math.abs(a.folk[i].t - f.t)).toBeLessThan(0.05); expect(a.folk[i].mode).toBe(f.mode); } expect(most).toBeLessThan(60000); expect(a.friends).toEqual([]);
  });
});

describe('what comes in from outside', () => {
  it('is only ever buttons', () => {
    expect(tidy(null)).toEqual(STILL); expect(tidy({ mx: 1e9, mz: NaN, run: 1, fire: true, yaw: Infinity, pick: 99, purse: 1000, drop: 1.5 })).toEqual({ mx: 1, mz: 0, run: false, fire: true, yaw: 0 }); expect(clean('<b>Sam</b> the "Great" and Terrible')).toBe('bSamb the Grea'); expect(clean('<img src=x>')).not.toMatch(/[<>=]/);
    const { host, w, down } = link(1); for (const t of ['', '{', '[]', 'null', '{"k":"i"}', '{"k":"i","s":1,"l":[null,5,"x"]}', '{"k":"hi"}', '{"k":"i","s":1e9,"l":[{"mx":"1"}]}']) host.hear(down, t); for (let i = 0; i < 30; i++) host.step(STILL); expect(Number.isFinite(w.players[1].x)).toBe(true);
  });
  it('is turned away if it is another version, or there is no room', () => {
    const a = link(1, 5, 'another'); let why = ''; a.guest.onRefused = (q) => { why = q; }; expect(a.guest.live).toBe(false); a.guest.hear('{"k":"no","why":"old"}'); expect(why).toBe('old');
    const b = link(1), said: string[] = [], third: Wire = { send: (t) => said.push(t), close: () => {}, busy: false }; b.host.hear(third, JSON.stringify({ k: 'hi', v: 'b', key: 'somebody', name: 'Jo' })); expect(said[0]).toContain('full'); expect(b.w.players.length).toBe(2);
    // The same friend again, before anybody has noticed that they went.
    b.host.hear(third, JSON.stringify({ k: 'hi', v: 'b', key: 'key', name: 'Sam' })); expect(b.w.players.length).toBe(2); expect(said[1]).toContain('"in"'); b.host.gone(third); expect(b.w.players.length).toBe(1); expect(b.host.live).toBe(false);
  });
});

describe('a friend who is some way off', () => {
  it('moves at once, and is where the host thinks they are', () => {
    for (const late of [2, 6, 12]) {
      const { w, mine, turn } = link(late, 5, 'b', calm(createWorld(5))), me = mine.players[0]; expect(me.name).toBe('Sam'); expect(mine.players[1].id).toBe(1); const from = { x: mine.players[0].x, z: mine.players[0].z }; turn(STILL, { mx: 1, mz: 0, run: true }); turn(STILL, { mx: 1, mz: 0, run: true }); turn(STILL, { mx: 1, mz: 0, run: true });
      expect(Math.hypot(mine.players[0].x - from.x, mine.players[0].z - from.z), `late ${late}`).toBeGreaterThan(0.02); let worst = 0; for (let t = 0; t < 400; t++) { const was = { ...mine.players[0] }; turn({ mx: Math.sin(t / 70), mz: 1, run: true }, { mx: Math.cos(t / 90), mz: Math.sin(t / 90), run: true }); const d = Math.hypot(mine.players[0].x - was.x, mine.players[0].z - was.z); if (d < 300) worst = Math.max(worst, d); /* Further is a door. */ }
      // Nobody is ever snatched about: no step is much longer than a running stride.
      expect(worst, `late ${late}`).toBeLessThan(0.6); for (let t = 0; t < late * 4 + 20; t++) turn(STILL, STILL); expect(mine.players[0].x).toBeCloseTo(w.players[1].x, 1); expect(mine.players[0].z).toBeCloseTo(w.players[1].z, 1); expect(mine.players[1].x).toBeCloseTo(w.players[0].x, 1);
    }
  });
  it('hears each thing once', () => {
    const { w, mine, turn, heard } = link(6, 5, 'b', calm(createWorld(5))); w.folk.forEach((f) => { f.inside = true; }); w.bandits.forEach((b) => { b.inside = true; b.back = 1e9; }); for (let t = 0; t < 60; t++) turn(STILL, { ...STILL, pick: t === 20 ? 4 : undefined }); heard.length = 0;
    for (let t = 0; t < 60; t++) turn({ ...STILL, whistle: t === 30 }, { ...STILL, fire: t === 5, yaw: 0, pitch: 0 }); for (let t = 0; t < 60; t++) turn(STILL, STILL); const of = (k: string) => heard.filter((e) => e.kind === k); expect(mine.players[0].arm).toBe('pistol'); expect(of('bang').length).toBe(1); expect(of('bang')[0].who).toBe(mine.players[0].id); expect(of('whistle').length).toBe(1); expect(w.players[1].loaded.pistol).toBe(mine.players[0].loaded.pistol);
  });
  it('stops guessing when nothing comes, and carries on when it does', () => {
    const { mine, guest, host, w, down } = link(1, 5, 'b', calm(createWorld(5))); for (let t = 0; t < 200; t++) guest.step({ mx: 1, mz: 0, run: false }); expect(guest.waiting).toBe(true); guest.send(); const x = mine.players[0].x; expect(guest.step({ mx: 1, mz: 0, run: false })).toBe(false); expect(mine.players[0].x).toBe(x); expect(w.players.length).toBe(2); host.gone(down);
  });
  it('uses little enough of anybody\'s connection', () => { const { turn, rate } = link(5), was = rate(); for (let t = 0; t < 1200; t++) turn({ mx: 1, mz: 0, run: true }, { mx: 0, mz: 1, run: true }); const now = rate(), each = (now.sent - was.sent) / ((now.now - was.now) / 60) / 1024; console.log(`${each.toFixed(0)} KB a second, biggest ${(now.biggest / 1024).toFixed(1)} KB`); expect(each).toBeLessThan(110); });
});
