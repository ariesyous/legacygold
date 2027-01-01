import { company, HOST } from '../sim/company';
import type { Ev, InputFrame, World } from '../sim/types';
import { step } from '../sim/world';
import { copy } from './delta';
import { clean, Guest, Host } from './play';
import { Room, type Trouble, Visit } from './wire';

declare const __BUILD__: string;
/** Two people can only share a world if their games are exactly the same. */
const BUILD = __BUILD__, KEY = 'legacy-gold-friend';
export type Mode = 'alone' | 'opening' | 'open' | 'joining' | 'visiting';

/** Who is playing with whom, and how each step is taken because of it. The rest of the game asks for a step and is told what happened. */
export class Party {
  mode: Mode = 'alone'; code = ''; why: Trouble | '' = ''; name = ''; private key = '';
  private room: Room | null = null; private host: Host | null = null; private visit: Visit | null = null; guest: Guest | null = null; private home: World | null = null;
  /** Something to show has changed. */ onChange: () => void = () => {};
  /** The world on the screen has become a different one. */ onWorld: (visiting: boolean) => void = () => {};
  onNote: (s: string) => void = () => {};
  constructor(private world: World) {
    try { const q = JSON.parse(localStorage.getItem(KEY) ?? '{}') as { name?: string; key?: string }; this.name = clean(q.name); this.key = clean(q.key, 40); } catch { /* somebody new */ }
    if (!this.key) this.key = [...crypto.getRandomValues(new Uint8Array(16))].map((n) => n.toString(16).padStart(2, '0')).join(''); this.keep();
  }
  private keep() { try { localStorage.setItem(KEY, JSON.stringify({ name: this.name, key: this.key })); } catch { /* they will be somebody new next time */ } }
  call(name: string) { this.name = clean(name); this.keep(); if (this.mode === 'open' || this.mode === 'opening') this.world.players[0].name = this.name || 'Host'; }
  /** Somebody else is here, so the world cannot wait for anybody. */
  get live() { return company(this.world); }
  get visiting() { return this.mode === 'visiting'; }
  get friend() { return this.world.players[1]; }

  open() {
    if (this.mode !== 'alone') return; this.why = ''; this.mode = 'opening'; const h = (this.host = new Host(this.world, BUILD)); this.world.players[0].name = this.name || 'Host';
    h.onCome = (n) => { this.onNote(`${n} has come to play`); this.onChange(); }; h.onGo = (n) => { this.onNote(`${n} has gone`); this.onChange(); };
    this.room = new Room({ code: (c) => { this.code = c; this.mode = 'open'; this.onChange(); }, text: (wire, t) => h.hear(wire, t), gone: (wire) => h.gone(wire), trouble: (why) => this.leave(why) }); void this.room.open(); this.onChange();
  }
  join(code: string) {
    if (this.mode !== 'alone' || !code) return; this.why = ''; this.code = code; this.mode = 'joining'; this.onChange();
    this.visit = new Visit({
      open: (wire) => {
        const g = new Guest(wire, this.world, BUILD, this.key, this.name); g.onRefused = (why) => this.leave(why);
        g.onStart = () => { this.mode = 'visiting'; this.onWorld(true); this.onNote(`You are in ${this.friend?.name ?? 'somebody'}'s valley`); this.onChange(); };
        // Kept to come back to. Nothing that happens in somebody else's valley touches it.
        this.home = copy(this.world); this.guest = g;
      },
      text: (t) => { try { this.guest?.hear(t); } catch (e) { console.warn(e); this.leave('lost'); } }, closed: (why) => this.leave(why),
    }); void this.visit.join(code);
  }
  /** Back to playing alone, in your own valley. */
  leave(why: Trouble | '' = '') {
    const away = this.mode === 'visiting'; this.why = why; this.host?.close(); this.room?.close(); this.visit?.close(); this.host = this.room = this.visit = this.guest = null;
    if (away && this.home) { Object.assign(this.world, this.home); this.onWorld(false); } this.home = null; this.mode = 'alone'; if (this.world.players[0].id === HOST) this.world.players[0].name = 'You'; this.onChange();
  }
  /** Whether the two of you can hurt each other. The host decides. */
  feud(on: boolean) { if (this.visiting) return; this.world.feud = on; this.host?.tellAll(on ? 'You can hurt each other now' : 'You cannot hurt each other any more'); }

  /** Once a frame, before any steps: what has come from the host. */
  before(): Ev[] { const g = this.guest; if (!g || !this.visiting) return []; g.catchUp(); return g.told(); }
  /** One step. Returns what should be seen and heard because of it. */
  step(f: InputFrame): Ev[] { const w = this.world; if (this.guest && this.visiting) return this.guest.step(f) ? w.events : []; if (this.host) this.host.step(f); else step(w, [f]); return w.events; }
  /** Once a frame, after the steps. */
  after() { if (this.visiting) this.guest?.send(); }
}
