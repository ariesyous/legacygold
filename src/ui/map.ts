import { gap, outside } from '../sim/halls';
import { CELL, CELLS, COLS, NAMED, seen } from '../sim/find';
import { BOSSES, DENS } from '../sim/bandits';
import { GROUNDS } from '../sim/duel';
import { stashAt } from '../sim/raid';
import { BUILDINGS, CREEK, footprint, ground, noise, offRoad, shore, SPOTS, TOWNS, TREES } from '../sim/town';
import { CLAIM } from '../sim/country';
import { brief, goal } from '../sim/jobs';
import { GOODS, isFence, worthOf } from '../sim/loot';
import { rolling } from '../sim/wagon';
import type { World } from '../sim/types';

const $ = (id: string) => document.getElementById(id)!;
/** Metres to a dot of ink, and dots to a side. */
const DOT = 2, SIDE = (CELLS * CELL) / DOT, LONG = (COLS * CELL) / DOT, HALF = (CELLS * CELL) / 2;
type Ink = [number, number, number];
const SHEET: Ink = [205, 183, 146], SEPIA: Ink = [96, 66, 52], WATER: Ink = [105, 137, 138], ROAD: Ink = [167, 126, 92], WOOD: Ink = [92, 104, 72], HILL: Ink = [150, 122, 92], STAIN: Ink = [186, 161, 122];

/** A sheet of parchment that starts blank. Everything on it was drawn by walking there. */
export class Chart {
  open = false; onToggle: (on: boolean) => void = () => {};
  private land: Uint8ClampedArray | null = null; private sheet = document.createElement('canvas'); private paper = $('sheet') as HTMLCanvasElement;
  constructor(private world: World, private drop: (id: number) => void) {
    $('tasks').onclick = (e) => { e.stopPropagation(); const b = (e.target as HTMLElement).closest('button'); if (b) { this.drop(+b.dataset.id!); this.draw(); } };
    this.sheet.width = LONG; this.sheet.height = SIDE; $('map').onclick = () => this.toggle(false); $('place').onclick = () => this.toggle(true); addEventListener('resize', () => { if (this.open) this.draw(); });
  }
  toggle(on = !this.open) { if (on === this.open) return; this.open = on; $('map').hidden = !on; if (on) this.draw(); this.onToggle(on); }

  /** Both valleys in ink. Done once, the first time anybody looks. */
  private survey(): Uint8ClampedArray {
    const out = new Uint8ClampedArray(LONG * SIDE * 3), metre = (i: number) => (i + 0.5) * DOT - HALF, put = (i: number, j: number, c: Ink) => { if (i >= 0 && j >= 0 && i < LONG && j < SIDE) out.set(c, (j * LONG + i) * 3); };
    for (let j = 0; j < SIDE; j++) for (let i = 0; i < LONG; i++) {
      const x = metre(i), z = -metre(j), wet = shore(x, z) - CREEK, off = offRoad(x, z), y = ground(x, z), fall = ground(x - 2, z + 2) - y;
      let c = noise(x * 0.04, z * 0.04) > 0.62 ? STAIN : SHEET;
      // Hills are hatched on the side away from the light, more closely the steeper they are.
      if (fall > 0.55 && (i + j) % 3 === 0) c = HILL; if (fall > 1.5 && (i + j) % 3 === 1) c = HILL;
      if (wet < 0) c = WATER; else if (wet < DOT) c = SEPIA; else if (off < 0) c = ROAD;
      put(i, j, c);
    }
    const at = (x: number, z: number): [number, number] => [Math.floor((x + HALF) / DOT), Math.floor((HALF - z) / DOT)];
    for (const t of TREES) if (t.kind !== 'bush') { const [i, j] = at(t.x, t.z); put(i, j, WOOD); put(i, j - 1, WOOD); }
    for (const b of BUILDINGS) { const f = footprint(b), [i0, j1] = at(f.x0, f.z0), [i1, j0] = at(f.x1, f.z1); for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) put(i, j, SEPIA); }
    return out;
  }

  /** What you have taken on, with a way out of each. */
  private list() { this.bag(); const me = this.world.players[0]; $('tasks').replaceChildren(...me.jobs.map((j) => { const l = document.createElement('li'), s = document.createElement('span'), b = document.createElement('button'); s.textContent = brief(this.world, me, j); b.textContent = j.kind === 'sacks' ? 'Keep it' : 'Drop it'; b.dataset.id = String(j.id); l.append(s, b); return l; })); }
  /** What is in the sack, and what it would fetch on each side of the river. */
  private bag() { const me = this.world.players[0], b = $('bag'); b.hidden = !me.sack.length; if (!me.sack.length) return; b.textContent = `In the sack: ${me.sack.map((g) => `${GOODS[g.kind][0]} from ${TOWNS[g.town].name}`).join(', ')}. Worth ${worthOf(me, 0)} pence at the Drowned Shaft, and ${worthOf(me, 1)} at the caves beyond Tollmere.`; }
  draw() {
    this.list(); const w = this.world, land = (this.land ??= this.survey()), g = this.sheet.getContext('2d')!, img = g.createImageData(LONG, SIDE), step = CELL / DOT;
    for (let j = 0; j < SIDE; j++) for (let i = 0; i < LONG; i++) {
      // The edge of what is known is ragged, because nobody draws in squares.
      const x = i / step + (noise(i * 0.13, j * 0.13) - 0.5) * 1.5, y = j / step + (noise(i * 0.13 + 50, j * 0.13) - 0.5) * 1.5, known = seen(w, Math.floor(x), CELLS - 1 - Math.floor(y)), q = (j * LONG + i) * 3, o = (j * LONG + i) * 4, c = known ? [land[q], land[q + 1], land[q + 2]] : SHEET;
      img.data[o] = c[0]; img.data[o + 1] = c[1]; img.data[o + 2] = c[2]; img.data[o + 3] = 255;
    }
    g.putImageData(img, 0, 0);
    // Both valleys side by side if there is room, and otherwise the one you are in.
    const up = innerHeight > innerWidth, sack = w.players[0].sack.length, side = !up && (sack || w.players[0].jobs.length) ? 372 : 0, tall = innerHeight - 76 - (up ? w.players[0].jobs.length * 54 + (sack ? 110 : 0) : 0), both = innerWidth - 24 > tall * 1.15, ratio = both ? LONG / SIDE : 1, wide = Math.floor(Math.min(innerWidth - 24 - side, tall * ratio)), size = Math.floor(wide / ratio), left = both ? -HALF : Math.max(-HALF, Math.min(HALF * -1 + (COLS - CELLS) * CELL, outside(w.players[0]).x - HALF));
    const dpr = Math.min(3, devicePixelRatio || 1), p = this.paper; p.style.width = `${wide}px`; p.style.height = `${size}px`; p.width = wide * dpr; p.height = size * dpr;
    const c = p.getContext('2d')!; c.scale(dpr, dpr); c.imageSmoothingEnabled = false; c.drawImage(this.sheet, (left + HALF) / DOT, 0, SIDE * ratio, SIDE, 0, 0, wide, size);
    const k = size / (HALF * 2), at = (x: number, z: number): [number, number] => [(x - left) * k, (HALF - z) * k], font = Math.max(16, Math.min(22, size / 30));
    c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineJoin = 'round';
    const used: { x: number; y: number; w: number }[] = [];
    const say = (s: string, x: number, y: number, colour: string) => {
      const half = c.measureText(s).width / 2 + 3; if (x < -half || x > wide + half) return; x = Math.max(half, Math.min(wide - half, x)); for (let n = 0; n < 5 && used.some((u) => Math.abs(u.x - x) < u.w + half && Math.abs(u.y - y) < font * 0.9); n++) y += font * 0.95;
      used.push({ x, y, w: half }); c.strokeStyle = '#cdb792'; c.lineWidth = 5; c.strokeText(s, x, y); c.fillStyle = colour; c.fillText(s, x, y);
    };
    c.font = `${font * 1.25}px 'Jacquard 24', serif`; say('Cutpurse Creek', ...at(0, 34), '#3a2620'); c.font = `${font}px 'Jersey 15', monospace`;
    for (const s of NAMED) if (w.found.includes(s.id)) { const [x, y] = at(s.x, s.z); c.fillStyle = '#3a2620'; c.fillRect(x - 3, y - 3, 6, 6); say(s.name, x, y + font * 0.95, '#3a2620'); }
    if (w.claim.stage) { const [x, y] = at(CLAIM.x, CLAIM.z); c.fillStyle = '#3a2620'; c.fillRect(x - 4, y - 4, 8, 8); say('Yours', x, y + font * 0.9, '#3a2620'); }
    const mine = w.players[0]; for (const r of [...mine.jobs.map((j) => goal(w, mine, j)), ...w.packs.filter((q) => q.owner === mine.id).map((q) => ({ x: q.x, z: q.z, text: 'The last stranger' })), ...(mine.sack.length || w.fenced ? w.folk.filter((f) => isFence(f) && !f.dead && (mine.sack.length || w.found.includes('shaft') && f.x < 300)).map((f) => ({ ...SPOTS[f.spot], text: 'Buys anything' })) : []), ...(rolling(w) && w.wagon.seen ? [{ x: w.wagon.x, z: w.wagon.z, text: 'Gold wagon' }] : []), ...(w.raid.stage !== 'none' ? [{ x: TOWNS[w.raid.town].x, z: TOWNS[w.raid.town].z, text: 'Raid' }] : []), ...(w.stash ? [{ ...stashAt(w.stash), text: 'Stolen gold' }] : []), ...(w.holdup.stage === 'stop' ? [{ x: w.holdup.x, z: w.holdup.z, text: 'Robbery' }] : []), ...(w.duel.stage === 'wait' ? [{ ...GROUNDS[w.duel.town], text: 'Duel' }] : []), ...(w.posted ? w.bandits.filter((b) => BOSSES[b.id] && !b.dead && !b.inside).map((b) => ({ x: DENS[b.camp].x, z: DENS[b.camp].z, text: b.name })) : [])]) { if (!r) continue; const [x, y] = at(r.x, r.z); c.strokeStyle = '#86382a'; c.lineWidth = 3; c.beginPath(); c.ellipse(x, y, 13, 11, 0.4, 0.3, 6.9); c.stroke(); say(r.text, x, y - font, '#86382a'); }
    // Where they last saw you, and how far round it they are looking.
    if (w.cry.on && w.cry.lost > 1) { const q = outside(w.cry), [x, y] = at(q.x, q.z), r = (16 + w.cry.lost * 0.7) * k; c.fillStyle = '#b0302a33'; c.strokeStyle = '#9c2a26'; c.lineWidth = 2.5; c.setLineDash([7, 5]); c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); c.stroke(); c.setLineDash([]); say('They are searching', x, y + r + font * 0.6, '#9c2a26'); }
    const me = w.players[0], h = w.horses.find((q) => q.owner === me.id);
    if (h && !me.horse) { const [x, y] = at(h.x, h.z); c.fillStyle = '#4c3329'; c.beginPath(); c.arc(x, y, 4, 0, 7); c.fill(); if (gap(h, me) > 12) say(h.name, x, y - font * 0.8, '#4c3329'); }
    const pal = w.players[1]; if (pal) { const q = outside(pal), [x, y] = at(q.x, q.z); c.fillStyle = '#2f6a78'; c.strokeStyle = '#1a1112'; c.lineWidth = 2; c.beginPath(); c.arc(x, y, 6, 0, 7); c.fill(); c.stroke(); say(pal.name, x, y - font * 0.9, '#1f4d58'); }
    const o = outside(me), [x, y] = at(o.x, o.z); c.save(); c.translate(x, y); c.rotate(me.facing); c.beginPath(); c.moveTo(0, -11); c.lineTo(7, 8); c.lineTo(0, 4); c.lineTo(-7, 8); c.closePath(); c.fillStyle = '#a64c30'; c.strokeStyle = '#1a1112'; c.lineWidth = 2.5; c.stroke(); c.fill(); c.restore();
    c.fillStyle = '#4c3329'; c.fillText('N', wide - 20, 18); c.fillRect(wide - 21, 30, 2, 16);
  }
}
