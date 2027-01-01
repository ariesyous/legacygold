/**
 * Two people in one world. Only the host's is real. A friend sends what they are pressing, and the host sends back what changed.
 * A friend does not wait for that: their game runs ahead on a guess, and every time word comes it starts again from what is true and catches up.
 * Browsers do not all agree on the last digit of a sine, so two worlds running side by side would slowly become two different worlds.
 */
import { arrive, depart, SEATS } from '../sim/company';
import { note } from '../sim/say';
import type { Body, Ev, InputFrame, World } from '../sim/types';
import { wrap } from '../sim/types';
import { step } from '../sim/world';
import { copy, count, diff, mirror, patch } from './delta';
import type { Trouble, Wire } from './wire';

export const STILL: InputFrame = { mx: 0, mz: 0, run: false };
/** Steps between one message and the next: fifteen a second. */
const EVERY = 4;
/** Steps of a friend's that may be waiting before they are hurried along, and steps without any before they are taken to have stopped. */
const MANY = 8, GONE = 20;
/** Steps a friend may run ahead on a guess. */
const AHEAD = 90;
const HELD = ['run', 'using', 'aim', 'seek'] as const, TAPS = ['use', 'hit', 'shove', 'whistle', 'draw', 'jump', 'fire', 'reload', 'dodge', 'mask'] as const;
const num = (v: unknown, most: number, fine = 1000) => (typeof v === 'number' && Number.isFinite(v) ? Math.round(Math.max(-most, Math.min(most, v)) * fine) / fine : 0);

/** The only way that anything pressed on another machine gets in. It also leaves out whatever is not pressed, which is most of it. */
export function tidy(v: unknown): InputFrame {
  const q = (v && typeof v === 'object' ? v : {}) as Record<string, unknown>, f: InputFrame = { mx: num(q.mx, 1), mz: num(q.mz, 1), run: q.run === true };
  for (const k of [...HELD, ...TAPS]) if (q[k] === true) f[k] = true; if (typeof q.yaw === 'number') f.yaw = num(q.yaw, 1e4, 1e4); if (typeof q.pitch === 'number') f.pitch = num(q.pitch, 2, 1e4);
  if (Number.isInteger(q.pick) && (q.pick as number) >= 0 && (q.pick as number) < 6) f.pick = q.pick as number; if (Number.isInteger(q.drop)) f.drop = q.drop as number; return f;
}
/** What is still held down when nothing new has come. */
export function held(f: InputFrame): InputFrame { const q = { ...f }; for (const k of TAPS) delete q[k]; delete q.pick; delete q.drop; return q; }
/** Two steps in one: where they are by the second, with everything pressed in either. */
function both(a: InputFrame, b: InputFrame): InputFrame { const q = { ...b }; for (const k of TAPS) if (a[k]) q[k] = true; q.pick ??= a.pick; q.drop ??= a.drop; if (q.pick === undefined) delete q.pick; if (q.drop === undefined) delete q.drop; return q; }

export const clean = (s: unknown, most = 14) => String(s ?? '').replace(/[^\p{L}\p{N} '.-]/gu, '').replace(/\s+/g, ' ').trim().slice(0, most);
const read = (t: string): Record<string, unknown> | null => { try { const m = JSON.parse(t) as unknown; return m && typeof m === 'object' ? (m as Record<string, unknown>) : null; } catch { return null; } };
const brief = (e: Ev): Ev => ({ ...e, x: Math.round(e.x * 100) / 100, z: Math.round(e.z * 100) / 100, n: Math.round(e.n * 1000) / 1000 });

interface Guesting { wire: Wire; id: number; key: string; queue: { s: number; f: InputFrame }[]; last: InputFrame; ack: number; dry: number; sent: World; at: number; events: Ev[] }
export class Host {
  private guests: Guesting[] = [];
  onCome: (name: string) => void = () => {}; onGo: (name: string) => void = () => {};
  constructor(private world: World, private build: string) {}
  get live() { return this.guests.length > 0; }

  hear(wire: Wire, text: string) {
    const m = text.length < 60000 ? read(text) : null, w = this.world; if (!m) return; let g = this.guests.find((q) => q.wire === wire);
    if (m.k === 'hi' && !g) {
      const no = (why: Trouble) => wire.send(JSON.stringify({ k: 'no', why })), key = clean(m.key, 40); if (m.v !== this.build || !key) { no('old'); return; }
      // Somebody whose page was closed or whose line dropped may be back before anybody has noticed that they went.
      const again = this.guests.find((q) => q.key === key); if (again) { this.gone(again.wire); again.wire.close(); } if (w.players.length >= SEATS) { no('full'); return; }
      let name = clean(m.name) || 'Friend'; if (w.players.some((p) => p.name === name)) name = `${name.slice(0, 12)} 2`; const p = arrive(w, key, name);
      g = { wire, id: p.id, key, queue: [], last: STILL, ack: 0, dry: 0, sent: mirror(w), at: w.tick, events: [] }; this.guests.push(g); wire.send(JSON.stringify({ k: 'in', you: p.id, w: g.sent })); this.onCome(name);
    } else if (g && m.k === 'i' && Array.isArray(m.l) && Number.isInteger(m.s)) { let s = m.s as number; for (const f of m.l.slice(0, 120)) { if (s > g.ack && s > (g.queue.at(-1)?.s ?? 0)) g.queue.push({ s, f: tidy(f) }); s++; } if (g.queue.length > 300) g.queue.splice(0, g.queue.length - 300); }
  }
  gone(wire: Wire) { const g = this.guests.find((q) => q.wire === wire); if (!g) return; this.guests = this.guests.filter((q) => q !== g); const name = this.world.players.find((p) => p.id === g.id)?.name; depart(this.world, g.id); if (name) this.onGo(name); }

  private saying: string[] = [];
  /** Something for everybody to read. */
  tellAll(s: string) { this.saying.push(s); }
  /** One step, with the host's own buttons and the next of everybody else's. */
  step(mine: InputFrame) {
    const w = this.world, next = (g: Guesting): InputFrame => {
      let q = g.queue.shift(); if (!q) { g.dry++; return (g.last = g.dry > GONE ? STILL : held(g.last)); } g.dry = 0; let f = q.f; g.ack = q.s;
      // Too many in hand means that everything they do is late, so take two at once.
      for (let n = Math.ceil((g.queue.length - MANY) / 20); n > 0 && (q = g.queue.shift()); n--) { f = both(f, q.f); g.ack = q.s; } return (g.last = f);
    };
    const inputs = w.players.map((p, i) => { if (!i) return mine; const g = this.guests.find((q) => q.id === p.id); return g ? next(g) : STILL; });
    step(w, inputs); for (const s of this.saying.splice(0)) for (const p of w.players) note(w, 'note', p, 1, s); for (const g of this.guests) { for (const e of w.events) g.events.push(brief(e)); if (w.tick - g.at >= EVERY && !g.wire.busy) this.tell(g, mine); }
  }
  private tell(g: Guesting, mine: InputFrame) {
    const w = this.world; count(g.sent, w.tick - g.at); const d = diff(g.sent, w) ?? []; g.wire.send(JSON.stringify({ k: 's', n: w.tick - g.at, a: g.ack, d, e: g.events, h: tidy(held(mine)) })); g.at = w.tick; g.events = [];
  }
  close() { for (const g of [...this.guests]) this.gone(g.wire); }
}

/** These wait for the host. Being told that you died, and then that you did not, is worse than being told late. */
const SURE = new Set<Ev['kind']>(['died', 'jailed', 'caught', 'slept', 'free', 'duel', 'raid', 'found', 'away', 'wanted', 'note', 'job', 'coin', 'last']);
const LISTS = ['players', 'folk', 'bandits', 'law', 'horses', 'deer', 'dogs'] as const;
/** Further out than this, somebody has gone somewhere, and is not slid there. */
const JUMP = 2.5;
const nameOf = (e: Ev) => `${e.kind}|${e.who}|${e.kind === 'hit' || e.kind === 'cut' || e.kind === 'counter' ? e.s : ''}`;
export class Guest {
  you = 0; private base: World | null = null; private seq = 0; private sent = 0; private ahead: { s: number; f: InputFrame }[] = []; private other: InputFrame = STILL; private stale = false;
  private guessed = new Map<string, number[]>(); private news: Ev[] = []; private slips = new Map<number, { x: number; z: number; f: number }>(); private leant = false;
  onStart: () => void = () => {}; onRefused: (why: Trouble) => void = () => {};
  /** `world` is the one on the screen. It is always a guess, a little ahead of the truth. */
  constructor(private wire: Wire, private world: World, build: string, key: string, name: string) { wire.send(JSON.stringify({ k: 'hi', v: build, key, name })); }
  get live() { return !!this.base; }
  /** Nothing has come for so long that guessing on would be pointless. */
  get waiting() { return this.ahead.length > AHEAD; }

  hear(text: string) {
    const m = read(text); if (!m) return;
    if (m.k === 'no') this.onRefused(m.why as Trouble);
    else if (m.k === 'in') { this.base = m.w as World; this.you = m.you as number; this.ahead = []; this.seq = this.sent = 0; this.stale = true; this.catchUp(); this.news = []; this.slips.clear(); this.onStart(); }
    else if (m.k === 's' && this.base) {
      count(this.base, m.n as number); patch(this.base, m.d as unknown[]); this.other = tidy(m.h); this.ahead = this.ahead.filter((q) => q.s > (m.a as number)); this.stale = true;
      for (const e of m.e as Ev[]) { const l = this.guessed.get(nameOf(e)), i = l ? l.findIndex((s) => this.seq - s < 150) : -1; if (i >= 0) l!.splice(0, i + 1); else if (this.news.length < 80) this.news.push(e); }
    }
  }
  /** Start again from what is true, and do again everything that the host has not heard of yet. Once a frame is enough, however much has come. */
  catchUp() {
    if (!this.stale || !this.base) return; this.stale = false; const w = copy(this.base), was = this.world; w.events = []; w.friends = [];
    const me = w.players.findIndex((p) => p.id === this.you); if (me > 0) w.players.unshift(...w.players.splice(me, 1)); for (const k of LISTS) for (const b of w[k]) { b.px = b.x; b.pz = b.z; b.pf = b.facing; }
    for (const { f } of this.ahead) step(w, [f, this.other]);
    // Whatever turns out to be somewhere else is slid there, and not snatched.
    LISTS.forEach((k, n) => { const old = new Map(was[k].map((b) => [b.id, b])); for (const b of w[k]) { const o = old.get(b.id), id = n * 1e4 + b.id; if (!o) continue; const s = this.slips.get(id), x = o.x - b.x + (s?.x ?? 0), z = o.z - b.z + (s?.z ?? 0), d = Math.hypot(x, z); if (d > JUMP) { this.slips.delete(id); continue; } const f = wrap(o.facing - b.facing + (s?.f ?? 0)); if (d > 0.004 || Math.abs(f) > 0.02) this.slips.set(id, { x, z, f }); else this.slips.delete(id); } });
    w.events = []; Object.assign(was, w);
  }
  /** One step of your own. Afterwards `world.events` is what you should see and hear. */
  step(f: InputFrame): boolean {
    if (this.waiting) return false; const q = tidy(f); this.ahead.push({ s: ++this.seq, f: q }); step(this.world, [q, this.other]);
    this.world.events = this.world.events.filter((e) => { if (SURE.has(e.kind)) return false; const k = nameOf(e), l = this.guessed.get(k); if (l) { l.push(this.seq); if (l.length > 40) l.splice(0, 20); } else this.guessed.set(k, [this.seq]); return true; }); return true;
  }
  /** Things the host says have happened that you had not guessed. */
  told(): Ev[] { const l = this.news; this.news = []; return l; }
  /** Once a frame: everything pressed since last time. */
  send() { const l = this.ahead.filter((q) => q.s > this.sent); if (!l.length) return; this.wire.send(JSON.stringify({ k: 'i', s: l[0].s, l: l.map((q) => q.f) })); this.sent = this.seq; }
  /** Around drawing: everybody is where they seemed to be, easing towards where they are. */
  lean(on: boolean, dt = 0) {
    if (on === this.leant) return; this.leant = on; if (!on) { for (const [b, x, z, px, pz, f, pf] of this.held) { b.x = x; b.z = z; b.px = px; b.pz = pz; b.facing = f; b.pf = pf; } this.held = []; return; }
    const e = Math.exp(-dt * 11); for (const [id, s] of this.slips) { s.x *= e; s.z *= e; s.f *= e; if (Math.abs(s.x) + Math.abs(s.z) < 0.004 && Math.abs(s.f) < 0.01) this.slips.delete(id); }
    if (this.slips.size) LISTS.forEach((l, n) => { for (const b of this.world[l]) { const s = this.slips.get(n * 1e4 + b.id); if (!s) continue; this.held.push([b, b.x, b.z, b.px, b.pz, b.facing, b.pf]); b.x += s.x; b.z += s.z; b.px += s.x; b.pz += s.z; b.facing += s.f; b.pf += s.f; } });
  }
  private held: [Body, number, number, number, number, number, number][] = [];
}
