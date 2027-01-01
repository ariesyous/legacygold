import { expect, it } from 'vitest';
import { STILL } from '../src/net/play';
import type { InputFrame } from '../src/sim/types';
import { link } from './link';

it('can play a long, rough game', () => {
  const { w, mine, turn, guest } = link(7, 8); let r = 5; const rnd = () => (r = (r * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff, a = [0, 0], t0 = Date.now(); let steps = 0;
  const act = (i: number, t: number): InputFrame => { if (rnd() < 0.02) a[i] = rnd() * 6.3; return { mx: Math.sin(a[i]), mz: Math.cos(a[i]), run: true, yaw: a[i], pitch: 0, aim: t % 700 > 560, fire: rnd() < 0.02, hit: rnd() < 0.01, use: rnd() < 0.03, using: rnd() < 0.5, whistle: rnd() < 0.003, pick: rnd() < 0.005 ? Math.floor(rnd() * 6) : undefined, jump: rnd() < 0.01 }; };
  for (let t = 0; t < 60 * 75; t++) { turn(act(0, t), act(1, t)); steps++; guest.lean(true, 1 / 60); expect(Number.isFinite(mine.players[0].x)).toBe(true); guest.lean(false); } console.log(`${((Date.now() - t0) / steps).toFixed(2)} ms a step for both`);
  for (let t = 0; t < 80; t++) turn(STILL, STILL); const me = mine.players[0], real = w.players[1]; expect(Math.hypot(me.x - real.x, me.z - real.z)).toBeLessThan(0.3); expect(me.purse).toBe(real.purse); expect(mine.cry.on).toBe(w.cry.on); expect(mine.folk.filter((f) => f.dead).length).toBe(w.folk.filter((f) => f.dead).length);
});
