import { Guest, Host, STILL } from '../src/net/play';
import type { Wire } from '../src/net/wire';
import type { Ev, InputFrame, World } from '../src/sim/types';
import { createWorld } from '../src/sim/world';

/** Two games and a wire between them that takes `late` steps each way, give or take. */
export function link(late: number, seed = 5, build = 'b', w = createWorld(seed)) {
  const mine = createWorld(1), post: { at: number; to: 'host' | 'guest'; t: string }[] = []; let now = 0, sent = 0, biggest = 0, last = { host: 0, guest: 0 }; const wobble = () => late + ((now * 7919) % 3);
  const wire = (to: 'host' | 'guest'): Wire => ({ send: (t) => { const at = (last[to] = Math.max(last[to], now + wobble())); if (to === 'guest' && now) { sent += t.length; biggest = Math.max(biggest, t.length); } post.push({ at, to, t: String(t) }); }, close: () => {}, busy: false });
  const down = wire('guest'), up = wire('host'), host = new Host(w, 'b'), heard: Ev[] = [], guest = new Guest(up, mine, build, 'key', 'Sam');
  const turn = (a: InputFrame, b: InputFrame) => {
    now++; for (const m of post.filter((q) => q.at <= now)) if (m.to === 'host') host.hear(down, m.t); else guest.hear(m.t); for (let i = post.length - 1; i >= 0; i--) if (post[i].at <= now) post.splice(i, 1);
    host.step(a); if (!guest.live) return; guest.catchUp(); heard.push(...guest.told()); if (guest.step(b)) heard.push(...mine.events); guest.send();
  };
  for (let i = 0; i < late * 4 + 20; i++) turn(STILL, STILL); return { w, mine, host, guest, turn, heard, down, rate: () => ({ sent, biggest, now }) };
}
export const calm = (w: World) => { w.sky.turn = -1; w.sky.hour = 11; w.trouble = { road: 1e9, raid: 1e9 }; return w; };
