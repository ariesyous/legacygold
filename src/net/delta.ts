/** What has changed in a world since the last time, and nothing else. Both ends keep the same copy, so places in it can be called by number. */
import { STEP, type World } from '../sim/types';

type Obj = Record<string, unknown>;
/** Where a body was a step ago is worked out again on the other side. Nobody is told who else has been here. */
const SKIP = new Set(['px', 'pz', 'pf', 'events', 'friends']);
/** These go up by themselves, so the other side can count along. */
const CLOCKS = new Set(['t', 'calm']), SLACK = 0.03;
const short = (v: unknown) => (typeof v === 'number' && !Number.isInteger(v) ? Math.round(v * 1000) / 1000 : v === undefined ? null : v);
const deep = (v: unknown): v is Obj => typeof v === 'object' && v !== null;

/** Much quicker than going by way of text. */
export function copy<T>(v: T): T {
  if (!deep(v)) return v; if (Array.isArray(v)) { const a = new Array<unknown>(v.length); for (let i = 0; i < v.length; i++) a[i] = copy(v[i]); return a as T; }
  const o: Obj = {}; for (const k in v as Obj) o[k] = copy((v as Obj)[k]); return o as T;
}
function trim(v: unknown): unknown { if (!deep(v)) return short(v); if (Array.isArray(v)) return v.map(trim); const o: Obj = {}; for (const k in v) o[k] = k === 'events' || k === 'friends' ? [] : trim(v[k]); return o; }
/** A world with the long numbers cut short, to begin from. */
export const mirror = (w: World) => trim(w) as World;

function alike(a: Obj, b: Obj) { if (Array.isArray(a)) return Array.isArray(b) && a.length === b.length; if (Array.isArray(b)) return false; let n = 0; for (const k in a) { if (!(k in b)) return false; n++; } for (const k in b) { void k; n--; } return n === 0; }
/** Brings `was` up to date with `now`, and returns how: pairs of a place and what is there. A list is a change further down, `r` is something new altogether, and anything else is a value. */
export function diff(was: object, now: object): unknown[] | null {
  const a = was as Obj, b = now as Obj, out: unknown[] = []; let i = -1;
  for (const k in a) {
    i++; if (SKIP.has(k)) continue; const o = a[k], n = b[k];
    if (deep(n)) { if (deep(o) && alike(o, n)) { const d = diff(o, n); if (d) out.push(i, d); } else out.push(i, { r: (a[k] = trim(n)) }); continue; }
    const q = short(n); if (q === o || (CLOCKS.has(k) && typeof q === 'number' && typeof o === 'number' && Math.abs(q - o) < SLACK)) continue; a[k] = q; out.push(i, q);
  }
  return out.length ? out : null;
}
export function patch(was: object, d: unknown[]) {
  const a = was as Obj, keys = Object.keys(a);
  for (let i = 0; i + 1 < d.length; i += 2) { const k = keys[d[i] as number], v = d[i + 1]; if (k === undefined) throw new Error('A change to something that is not there'); if (Array.isArray(v)) patch(a[k] as object, v); else a[k] = deep(v) ? v.r : v; }
}
/** Both ends do this, just before the changes. */
export function count(w: World, steps: number) { for (const l of [w.players, w.folk, w.bandits, w.law]) for (const p of l) { p.t += steps * STEP; p.calm += steps * STEP; } }
