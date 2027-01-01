import { VertexBuffer } from '@babylonjs/core/Buffers/buffer';
import { Mesh } from '@babylonjs/core/Meshes/mesh';
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData';
import type { Scene } from '@babylonjs/core/scene';
import { STRIKE } from '../sim/feel';
import { footing } from '../sim/town';
import type { Ev, Person, World } from '../sim/types';
import type { Mark, V } from './geo';

const MOST = 260;
/** Smoke hangs, bits fall, and glow shines whatever the hour. */
const SMOKE = 0, BIT = 1, GLOW = 2;
interface Bit { x: number; y: number; z: number; vx: number; vy: number; vz: number; t: number; life: number; size: number; grow: number; kind: number; c: V; fall: number; drag: number }
const BLOOD: V = [0.36, 0.02, 0.02], DUST: V = [0.3, 0.23, 0.16], PALE: V = [3.2, 2.7, 2.1], /** Pale blue, because only gold is gold. */ STAR: V = [2.6, 3, 3.6], FIRE: V = [4.4, 2.2, 0.7];
const r = (k = 1) => (Math.random() - 0.5) * 2 * k;

/** Blood, powder smoke, flashes and dust: things that happen once and are gone. Only for looking at, so chance is welcome here. */
export class Sparks {
  readonly mesh: Mesh; private bits: Bit[] = []; private pos = new Float32Array(MOST * 12); private nor = new Float32Array(MOST * 12); private col = new Float32Array(MOST * 16); private tex = new Float32Array(MOST * 12); private flash: (Mark & { t: number; life: number })[] = [];
  constructor(scene: Scene) {
    const idx: number[] = []; for (let i = 0; i < MOST; i++) { idx.push(i * 4, i * 4 + 1, i * 4 + 2, i * 4, i * 4 + 2, i * 4 + 3); [[-1, -1], [1, -1], [1, 1], [-1, 1]].forEach(([a, b], k) => { this.nor[(i * 4 + k) * 3] = a; this.nor[(i * 4 + k) * 3 + 1] = b; }); }
    const m = (this.mesh = new Mesh('sparks', scene)), d = new VertexData(), e = scene.getEngine(); d.positions = this.pos; d.normals = this.nor; d.indices = idx; d.applyToMesh(m, true);
    m.setVerticesBuffer(new VertexBuffer(e, this.col, 'color', true, false, 4)); m.setVerticesBuffer(new VertexBuffer(e, this.tex, 'tex', true, false, 3)); m.isPickable = false; m.alwaysSelectAsActiveMesh = true; m.doNotSyncBoundingInfo = true;
  }
  /** Lamps that are only lit for a moment. */
  get lamps(): Mark[] { return this.flash.map((f) => ({ ...f, k: (f.k ?? 1) * (1 - f.t / f.life) })); }
  private add(kind: number, c: V, x: number, y: number, z: number, v: V, life: number, size: number, o: Partial<Bit> = {}) { if (this.bits.length >= MOST) this.bits.shift(); this.bits.push({ kind, c, x, y, z, vx: v[0], vy: v[1], vz: v[2], t: 0, life, size, grow: 0, fall: kind === BIT ? 9 : 0, drag: kind === SMOKE ? 2.6 : 0.6, ...o }); }
  private light(x: number, y: number, z: number, k: number, life: number) { this.flash.push({ kind: 'lamp', x, y, z, n: 4, k, t: 0, life }); }

  happen(e: Ev, w: World) {
    const all: Person[] = [...w.players, ...w.folk, ...w.bandits, ...w.law], who = all.find((p) => p.id === e.who), me = w.players[0], y = footing(e.x, e.z) + (who ? who.up + (who.horse ? 1 : 0) : 0), away = Math.atan2(e.x - me.x, e.z - me.z), sx = Math.sin(away), sz = Math.cos(away);
    switch (e.kind) {
      case 'bang': {
        const p = w.players.find((q) => q.id === e.who); if (!p) break; const big = e.n > 1, reach = big ? 1.35 : 1, c = Math.cos(p.ap), dx = Math.sin(p.ay) * c, dy = Math.sin(p.ap), dz = Math.cos(p.ay) * c, h = footing(p.x, p.z) + p.up + (p.horse ? 2.35 : 1.42), x = p.x + dx * reach + Math.cos(p.ay) * 0.16, q = h + dy * reach, z = p.z + dz * reach - Math.sin(p.ay) * 0.16;
        this.add(GLOW, FIRE, x, q, z, [0, 0, 0], 0.07, big ? 0.42 : 0.28); this.add(GLOW, PALE, x + dx * 0.3, q + dy * 0.3, z + dz * 0.3, [0, 0, 0], 0.05, big ? 0.24 : 0.15); this.light(x, q, z, big ? 1.3 : 0.9, 0.16);
        for (let i = 0; i < (big ? 13 : 7); i++) { const s = 1.5 + Math.random() * (big ? 7 : 5); this.add(SMOKE, [1, 1, 1], x, q, z, [dx * s + r(1.1), dy * s + 0.5 + r(0.6), dz * s + r(1.1)], 0.7 + Math.random() * 1.1, 0.07, { grow: 0.22 + Math.random() * 0.22 }); }
        for (let i = 0; i < 7; i++) { const s = 6 + Math.random() * 8; this.add(GLOW, FIRE, x, q, z, [dx * s + r(1.6), dy * s + r(1.6), dz * s + r(1.6)], 0.1 + Math.random() * 0.16, 0.025); }
        // The pan flashes as well, right by the eye.
        for (let i = 0; i < 3; i++) this.add(SMOKE, [1, 1, 1], x - dx * reach * 0.8, q + 0.1, z - dz * reach * 0.8, [r(0.4), 0.9, r(0.4)], 0.9, 0.07, { grow: 0.35 }); break;
      }
      case 'fuse': for (let i = 0; i < 9; i++) this.add(GLOW, i % 3 ? FIRE : PALE, e.x, y + 0.85, e.z, [r(1.6), 1.2 + Math.random() * 1.8, r(1.6)], 0.16 + Math.random() * 0.24, 0.022, { fall: 7 }); this.light(e.x, y + 0.9, e.z, 0.5, 0.3); this.add(SMOKE, [1, 1, 1], e.x, y + 0.9, e.z, [r(0.3), 0.8, r(0.3)], 1, 0.06, { grow: 0.25 }); break;
      case 'blast': {
        this.light(e.x, y + 1.4, e.z, 3.2, 0.5); for (let i = 0; i < 4; i++) this.add(GLOW, i ? FIRE : PALE, e.x + r(0.6), y + 1 + r(0.5), e.z + r(0.6), [0, 0, 0], 0.12 + i * 0.03, 0.9 + Math.random() * 0.6);
        for (let i = 0; i < 46; i++) { const a = Math.random() * 6.28, s = 2 + Math.random() * 8; this.add(SMOKE, [1, 1, 1], e.x, y + 0.9, e.z, [Math.sin(a) * s, 0.8 + Math.random() * 4, Math.cos(a) * s], 1.4 + Math.random() * 2, 0.16, { grow: 0.5 + Math.random() * 0.4 }); }
        for (let i = 0; i < 34; i++) this.add(BIT, DUST, e.x, y + 1, e.z, [r(8), 3 + Math.random() * 7, r(8)], 3 + Math.random() * 3, 0.04 + Math.random() * 0.06); for (let i = 0; i < 26; i++) this.add(GLOW, FIRE, e.x, y + 1, e.z, [r(9), 2 + Math.random() * 7, r(9)], 0.3 + Math.random() * 0.5, 0.035, { fall: 9 }); break;
      }
      case 'cut': case 'slain': for (let i = 0; i < (e.kind === 'slain' ? 16 : 9); i++) { const s = Math.random() * 3.4; this.add(BIT, BLOOD, e.x + r(0.12), y + 1.15 + r(0.2), e.z + r(0.12), [sx * s + r(1.1), 1 + Math.random() * 2, sz * s + r(1.1)], 1 + Math.random() * 1.4, 0.025 + Math.random() * 0.035); }
        // The dead leave a mark on the ground that stays a while.
        if (e.kind === 'slain') for (let i = 0; i < 14; i++) { const a = Math.random() * 6.28, d = Math.random() * 0.75; this.add(BIT, BLOOD, e.x + Math.sin(a) * d, y + 0.5, e.z + Math.cos(a) * d, [0, 0, 0], 26 + Math.random() * 14, 0.06 + Math.random() * 0.07); } break;
      case 'hit': if (e.n === 2 || e.n === 4) for (let i = 0; i < 12; i++) this.add(BIT, BLOOD, e.x, y + 1.65, e.z, [sx * 3 * Math.random() + r(1.4), 1.5 + Math.random() * 2.4, sz * 3 * Math.random() + r(1.4)], 1.6, 0.03 + Math.random() * 0.03); break;
      case 'counter': { const x = e.x - sx * 0.6, z = e.z - sz * 0.6; this.add(GLOW, PALE, x, y + 1.4, z, [0, 0, 0], 0.09, 0.3); this.light(x, y + 1.4, z, 0.5, 0.12); for (let i = 0; i < 16; i++) this.add(GLOW, i % 2 ? PALE : FIRE, x, y + 1.4, z, [r(4), r(3) + 1, r(4)], 0.14 + Math.random() * 0.22, 0.022, { fall: 9 }); break; }
      case 'stuck': if (e.n >= 1) for (let i = 0; i < 5; i++) this.add(SMOKE, [1, 1, 1], e.x, (w.arrows.find((a) => a.x === e.x && a.z === e.z)?.y ?? y + 0.1), e.z, [r(0.8), 0.6 + r(0.4), r(0.8)], 0.6, 0.06, { grow: 0.3 }); break;
      case 'roll': for (let i = 0; i < 6; i++) this.add(BIT, DUST, e.x + r(0.3), y + 0.1, e.z + r(0.3), [r(1.4), 0.8 + Math.random(), r(1.4)], 0.5, 0.035); break;
      // The warning: a wink of light on the blade, high up where it is about to come from.
      case 'glint': if (who) { const a = who.facing, x = e.x + Math.cos(a) * 0.28, z = e.z - Math.sin(a) * 0.28; this.add(GLOW, PALE, x, y + 2.05, z, [0, 0, 0], STRIKE.land - STRIKE.flash, 0.13); this.add(GLOW, PALE, x, y + 2.05, z, [0, 0, 0], 0.12, 0.26); } break;
      default: break;
    }
  }
  private dizzy = 0;
  update(dt: number, w: World) {
    // Stars round the head of anybody who will be getting up again.
    if ((this.dizzy -= dt) < 0) { this.dizzy = 0.07; const me = w.players[0]; for (const f of [...w.folk, ...w.bandits, ...w.law]) if (f.act === 'down' && !f.dead && !f.inside && Math.hypot(f.x - me.x, f.z - me.z) < 28) for (let i = 0; i < 3; i++) { const a = w.tick * 0.06 + (i * Math.PI * 2) / 3 + f.id, x = f.x - Math.sin(f.facing) * 0.95, z = f.z - Math.cos(f.facing) * 0.95; this.add(GLOW, STAR, x + Math.sin(a) * 0.4, footing(x, z) + 0.7 + Math.sin(a * 2) * 0.06, z + Math.cos(a) * 0.4, [0, 0, 0], 0.2, 0.085); } }
    for (const f of this.flash) f.t += dt; this.flash = this.flash.filter((f) => f.t < f.life);
    for (const b of this.bits) {
      b.t += dt; const k = Math.exp(-dt * b.drag); b.vx *= k; b.vz *= k; b.vy = b.vy * k - b.fall * dt; b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt; b.size += b.grow * dt; if (b.kind === SMOKE) b.vy += 0.22 * dt;
      if (b.fall && b.kind === BIT) { const g = footing(b.x, b.z) + 0.02; if (b.y < g) { b.y = g; b.vx = b.vy = b.vz = b.fall = 0; } }
    }
    this.bits = this.bits.filter((b) => b.t < b.life);
    for (let i = 0; i < MOST; i++) { const b = this.bits[i]; for (let k = 0; k < 4; k++) { const j = i * 4 + k; if (!b) { this.nor[j * 3 + 2] = 0; this.pos.set([0, -99, 0], j * 3); continue; } this.pos.set([b.x, b.y, b.z], j * 3); this.nor[j * 3 + 2] = b.size; this.col.set([b.c[0], b.c[1], b.c[2], 1], j * 4); this.tex.set([b.kind, b.t / b.life, i % 17], j * 3); } }
    this.mesh.updateVerticesData('position', this.pos); this.mesh.updateVerticesData('normal', this.nor); this.mesh.updateVerticesData('color', this.col); this.mesh.updateVerticesData('tex', this.tex);
  }
}
