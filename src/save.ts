import { createWorld } from './sim/world';
import type { World } from './sim/types';

/** Raise this whenever anything on `World` changes shape or meaning. Older games are then dropped, never half loaded. */
export const VERSION = 3;
const KEY = 'legacy-gold';

export const pack = (w: World) => JSON.stringify({ v: VERSION, w: { ...w, events: [] } });
const keys = (o: object) => Object.keys(o).sort().join();
/** The world in a save, or null if it is damaged, from another version, or not the shape a world has now. */
export function unpack(s: string | null): World | null {
  try {
    const q = JSON.parse(s ?? '') as { v: number; w: World }; if (q.v !== VERSION) return null; const a = q.w, b = createWorld(1);
    if (keys(a) !== keys(b) || keys(a.sky) !== keys(b.sky) || !a.players.length || keys(a.players[0]) !== keys(b.players[0]) || !Number.isFinite(a.players[0].x + a.players[0].z + a.sky.hour)) return null;
    for (const k of ['folk', 'horses', 'bandits', 'deer', 'law', 'dogs'] as const) if (a[k].length !== b[k].length || a[k].some((o, i) => keys(o) !== keys(b[k][i]))) return null;
    return a;
  } catch { return null; }
}

/** One game, kept in this browser. Where that is not allowed, everything still works and nothing is kept. */
export class Keeper {
  ok = true; private last = 0;
  constructor() { try { localStorage.setItem(`${KEY}-try`, '1'); localStorage.removeItem(`${KEY}-try`); } catch { this.ok = false; } }
  load(): World | null { if (!this.ok) return null; try { return unpack(localStorage.getItem(KEY)); } catch { return null; } }
  save(w: World) { if (!this.ok) return; try { localStorage.setItem(KEY, pack(w)); } catch { this.ok = false; } }
  /** Call every frame. */
  tick(w: World, now: number) { if (now - this.last > 5) { this.last = now; this.save(w); } }
}
