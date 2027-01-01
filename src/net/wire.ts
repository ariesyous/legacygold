import type { DataConnection, Peer } from 'peerjs';

/**
 * The wire between two browsers. PeerJS's free public service introduces them, and then they talk directly.
 * Each can see the other's internet address, as with any direct connection. Nothing about the game goes through the service.
 */
export type Trouble = 'nobody' | 'blocked' | 'lost' | 'old' | 'full';
export interface Wire { send(t: string): void; close(): void; /** So much is waiting to go that there is no point in adding to it. */ readonly busy: boolean }

const LETTERS = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789', ROOM = 'legacy-gold-', QUIET = 20000, PATIENCE = 20000;
export const cleanCode = (s: string) => s.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6);
const newCode = () => [...crypto.getRandomValues(new Uint8Array(6))].map((n) => LETTERS[n % LETTERS.length]).join('');
/** Only for trying this out against a service of one's own. */
const where = () => (globalThis as { lgPeer?: object }).lgPeer ?? {};
const load = async () => (await import('peerjs')).Peer;

/** A connection that says when it has gone quiet. */
function tend(c: DataConnection, text: (t: string) => void, gone: () => void, open: () => void): Wire {
  let heard = 0, beat = 0, over = false;
  const end = () => { if (over) return; over = true; clearInterval(beat); clearTimeout(slow); c.close(); gone(); }, slow = window.setTimeout(end, PATIENCE);
  c.on('open', () => {
    clearTimeout(slow); heard = performance.now(); open();
    beat = window.setInterval(() => { if (c.open) c.send('.'); if (performance.now() - heard > QUIET) end(); }, 2000);
  });
  c.on('data', (d) => { heard = performance.now(); if (typeof d === 'string' && d !== '.' && !over) text(d); });
  c.on('close', end); c.on('error', end);
  return { send: (t) => { if (c.open) c.send(t); }, close: end, get busy() { return (c.dataChannel?.bufferedAmount ?? 0) > 200000; } };
}

abstract class Line {
  protected peer: Peer | null = null; protected done = false;
  constructor() { document.addEventListener('visibilitychange', this.wake); }
  /** Phones cut the introductions off while the browser is in the background, such as while a link is being sent. */
  protected wake = () => { if (!document.hidden && this.peer?.disconnected && !this.peer.destroyed && !this.done) this.peer.reconnect(); };
  close() { this.done = true; document.removeEventListener('visibilitychange', this.wake); const p = this.peer; setTimeout(() => p?.destroy(), 200); }
}

export interface RoomEvents { code(code: string): void; text(wire: Wire, text: string): void; gone(wire: Wire): void; trouble(why: Trouble): void }
/** The host's side: a door with a code on it. */
export class Room extends Line {
  private wires = new Set<Wire>(); private tries = 0;
  constructor(private on: RoomEvents) { super(); }
  async open() {
    let P: typeof Peer; try { P = await load(); } catch { this.on.trouble('blocked'); return; }
    if (this.done) return; const code = newCode(), peer = (this.peer = new P(ROOM + code, where())); let ready = false;
    // Where the service cannot be reached at all, it may never say so.
    const late = window.setTimeout(() => { if (!ready && !this.done) this.on.trouble('blocked'); }, 15000);
    peer.on('open', () => { clearTimeout(late); if (ready) return; ready = true; if (!this.done) this.on.code(code); });
    peer.on('connection', (c) => {
      if (this.wires.size > 3) { c.close(); return; }
      const wire: Wire = tend(c, (t) => this.on.text(wire, t), () => { if (this.wires.delete(wire) && !this.done) this.on.gone(wire); }, () => {}); this.wires.add(wire);
    });
    // Once the door is open, trouble with one visitor is no trouble for the door.
    peer.on('error', (e) => { if (e.type === 'unavailable-id' && this.tries++ < 3) { clearTimeout(late); peer.destroy(); void this.open(); } else if (!ready && !this.done) { clearTimeout(late); this.on.trouble('blocked'); } });
    peer.on('disconnected', () => setTimeout(this.wake, 1500));
  }
  override close() { super.close(); for (const w of [...this.wires]) w.close(); this.wires.clear(); }
}

export interface VisitEvents { open(wire: Wire): void; text(text: string): void; closed(why: Trouble): void }
/** A friend's side: one wire, to the host. */
export class Visit extends Line {
  private wire: Wire | null = null; private patience = 0; private opened = false;
  constructor(private on: VisitEvents) { super(); }
  async join(code: string) {
    let P: typeof Peer; try { P = await load(); } catch { this.on.closed('blocked'); return; }
    if (this.done) return; const peer = (this.peer = new P(where())), fail = (why: Trouble) => { if (this.done) return; this.close(); this.on.closed(why); };
    peer.on('open', () => { if (this.wire || this.done) return; this.wire = tend(peer.connect(ROOM + code, { reliable: true }), (t) => this.on.text(t), () => fail(this.opened ? 'lost' : 'blocked'), () => { this.opened = true; clearTimeout(this.patience); this.on.open(this.wire!); }); });
    peer.on('error', (e) => { if (!this.opened) fail(e.type === 'peer-unavailable' ? 'nobody' : 'blocked'); });
    this.patience = window.setTimeout(() => { if (!this.opened) fail('blocked'); }, PATIENCE);
  }
  override close() { super.close(); clearTimeout(this.patience); this.wire?.close(); }
}
