import { alone, nobody } from './sim/company';
import { createWorld } from './sim/world';
import { clearRoad } from './sim/holdup';
import { peace } from './sim/raid';
import { noDuel } from './sim/duel';
import { makeShops } from './sim/loot';
import { makeChests } from './sim/rooms';
import { makeLocks, makeVaults } from './sim/heist';
import { idleWagon } from './sim/wagon';
import { settleBosses, settleEast, settleFences, settleGang, settleKeepers, settleWagon, troubles } from './sim/settle';
import type { Job, Kit, World } from './sim/types';

/** Raise this whenever anything on `World` changes shape or meaning. Older games are then dropped, never half loaded, unless `brought` knows how to bring them along. */
export const VERSION = 10;
const KEY = 'legacy-gold';

/** Only the world and whoever it belongs to. Friends who are here now are kept as if they had just left. */
export const pack = (w: World) => JSON.stringify({ v: VERSION, w: { ...alone(w), events: [] } });
const keys = (o: object) => Object.keys(o).sort().join();
/** A game from before there was anything across the river. Everything in it stays, and the far valley is added. */
function brought(w: World): World {
  const more = (k: Kit) => { k.pouch ??= false; k.lock ??= false; };
  for (const p of w.players) { more(p.kit); p.news = []; } for (const q of w.packs) more(q.kit); w.cry.town = 0; w.seen.push(...new Array<number>(64 - w.seen.length).fill(0)); settleEast(w); return w;
}
/** And from before anybody rode for the gang. */
function joined(w: World): World {
  delete (w as unknown as { ambush?: number }).ambush; for (const b of w.bandits) b.sack = b.hold = b.level = 0; w.raid = peace(); w.stash = null; w.holdup = clearRoad(); w.hunted = { who: 0, t: 0, lost: 0, x: 0, z: 0 }; settleGang(w); w.trouble = troubles(w); return w;
}
/** And from before anybody in particular ran the camps. A bounty on the chief at Wolf Crown is on a poster now, and is paid at the door. */
function posted(w: World): World {
  w.posted = false; w.duel = noDuel(); settleBosses(w); const fort = (j: Job) => j.kind === 'bounty' && j.to === 3; w.jobs = w.jobs.filter((j) => !fort(j));
  for (const p of w.players) p.jobs = p.jobs.map((j) => (fort(j) ? { ...j, kind: 'head' as const, from: 0 } : j)); return w;
}
/** And from before you could rob anybody back. */
function crooked(w: World): World {
  for (const l of [w.folk, w.bandits, w.law]) for (const f of l) f.fear = f.stage = f.nerve = f.due = f.knew = 0;
  for (const p of w.players) { p.masked = p.told = false; p.veiled = p.mark = 0; p.sack = []; p.loot = []; } w.cry.known = w.cry.who > 0; w.cry.hid = 0; w.shops = makeShops(); w.fenced = false; settleFences(w); return w;
}
/** And from before there was anything worth blowing a door off for. */
function barred(w: World): World { for (const p of w.players) p.keg = p.door = p.work = p.noise = p.loud = 0; settleWagon(w); return w; }
/** And from before anybody could go in. */
function welcomed(w: World): World { for (const l of [w.folk, w.bandits, w.law]) for (const f of l) f.post = -1; while (w.shops.length < makeShops().length) w.shops.push(makeShops()[w.shops.length]); settleKeepers(w); return w; }
/** And from before anybody else could come. */
function shared(w: World): World { w.feud = false; w.friends = []; w.cry.pal = nobody(); return w; }
/** The world in a save, or null if it is damaged, from another version, or not the shape a world has now. */
export function unpack(s: string | null): World | null {
  try {
    const q = JSON.parse(s ?? '') as { v: number; w: World }; if (![3, 4, 5, 6, 7, 8, 9, VERSION].includes(q.v)) return null; if (q.v < 9) q.w.chests = makeChests(); if (q.v < 8) { q.w.locks = makeLocks(); q.w.vaults = makeVaults(); q.w.wagon = idleWagon(); } if (q.v < 7) q.w.shops = makeShops(); if (q.v < 6) q.w.quiet = [0, 0, 0, 0, 0]; /* Everything below draws up work, and asks. */ if (q.v < 4) brought(q.w); if (q.v < 5) joined(q.w); if (q.v < 6) posted(q.w); if (q.v < 7) crooked(q.w); if (q.v < 8) barred(q.w); if (q.v < 9) welcomed(q.w); if (q.v < 10) shared(q.w); const a = q.w, b = createWorld(1);
    if (keys(a) !== keys(b) || keys(a.sky) !== keys(b.sky) || !a.players.length || keys(a.players[0]) !== keys(b.players[0]) || !Number.isFinite(a.players[0].x + a.players[0].z + a.sky.hour)) return null;
    for (const k of ['folk', 'horses', 'bandits', 'deer', 'law', 'dogs'] as const) if (a[k].length !== b[k].length || a[k].some((o, i) => keys(o) !== keys(b[k][i]))) return null;
    // Friends are not worth losing a game over.
    a.friends = a.friends.filter((f) => f && keys(f.p) === keys(b.players[0])); return a;
  } catch { return null; }
}

/** One game, kept in this browser. Where that is not allowed, everything still works and nothing is kept. */
export class Keeper {
  ok = true; private last = 0;
  /** In somebody else's valley, where there is nothing of your own to keep. */ away = false;
  constructor() { try { localStorage.setItem(`${KEY}-try`, '1'); localStorage.removeItem(`${KEY}-try`); } catch { this.ok = false; } }
  load(): World | null { if (!this.ok) return null; try { return unpack(localStorage.getItem(KEY)); } catch { return null; } }
  save(w: World) { if (!this.ok || this.away) return; try { localStorage.setItem(KEY, pack(w)); } catch { this.ok = false; } }
  /** Call every frame. */
  tick(w: World, now: number) { if (now - this.last > 5) { this.last = now; this.save(w); } }
}
