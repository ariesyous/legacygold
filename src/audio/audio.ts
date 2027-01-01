/** Every sound is made here out of noise and simple waves. Nothing is recorded, and nothing is downloaded. */
import { BUILDINGS, CREEK, footing, outOf, PROPS, shore } from '../sim/town';
import { hallAt, HALLS, outside, within } from '../sim/halls';
import { clamp, type Ev, type World } from '../sim/types';

const TAVERN = BUILDINGS.find((b) => b.kind === 'tavern')!, ROOM = BUILDINGS.indexOf(TAVERN), FIRES = PROPS.filter((p) => p.kind === 'brazier'), HEARTHS = HALLS.map((h) => { const p = h?.pieces.find((q) => q.kind === 'hearth'); return h && p ? within(h, p.u, p.v) : null; });
interface Ears { x: number; z: number; /** Where the camera looks. */ yaw: number }
interface Bed { gain: GainNode; pan?: StereoPannerNode }

export class Audio {
  muted = false;
  private c: AudioContext | null = null; private out!: GainNode; private hiss!: AudioBuffer; private beds: Record<string, Bed> = {}; private next: Record<string, number> = {}; private ears: Ears = { x: 0, z: 0, yaw: 0 }; private voices = 0; private note = 0;

  /** Browsers only allow sound after somebody has touched something. */
  constructor() { const wake = () => { try { this.start(); void this.c?.resume(); } catch { /* no sound on this machine */ } }; for (const e of ['pointerdown', 'keydown', 'touchend']) addEventListener(e, wake); document.addEventListener('visibilitychange', () => { if (document.hidden) void this.c?.suspend(); else void this.c?.resume(); }); }
  mute(on = !this.muted) { this.muted = on; if (this.c) this.out.gain.setTargetAtTime(on ? 0 : 0.8, this.c.currentTime, 0.05); return on; }

  private start() {
    if (this.c) return; const c = (this.c = new AudioContext()), squash = c.createDynamicsCompressor(); this.out = c.createGain(); this.out.gain.value = this.muted ? 0 : 0.8; this.out.connect(squash).connect(c.destination);
    this.hiss = c.createBuffer(1, c.sampleRate * 2, c.sampleRate); const d = this.hiss.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    const bed = (name: string, type: BiquadFilterType, f: number, q: number) => { const s = c.createBufferSource(), b = c.createBiquadFilter(), g = c.createGain(), p = c.createStereoPanner(); s.buffer = this.hiss; s.loop = true; s.loopStart = Math.random(); b.type = type; b.frequency.value = f; b.Q.value = q; g.gain.value = 0; s.connect(b).connect(g).connect(p).connect(this.out); s.start(0, Math.random() * 2); this.beds[name] = { gain: g, pan: p }; return b; };
    const wind = bed('wind', 'lowpass', 320, 0.6), lfo = c.createOscillator(), depth = c.createGain(); lfo.frequency.value = 0.09; depth.gain.value = 170; lfo.connect(depth).connect(wind.frequency); lfo.start();
    bed('rain', 'highpass', 1500, 0.4); bed('roof', 'bandpass', 520, 0.7); bed('creek', 'bandpass', 760, 0.8); bed('fire', 'bandpass', 240, 0.5); bed('room', 'bandpass', 430, 1.6); bed('rush', 'bandpass', 620, 0.5);
  }

  /** How loud something is from here, and on which side. */
  /** The same, but through a door if one of you is indoors and the other is not. */
  private heard(e: { x: number; z: number }, far: number) { const at = this.ears; if (hallAt(e) === hallAt(at)) return this.place(e.x, e.z, far); const q = outside(e), o = outside(at); this.ears = { ...at, x: o.x, z: o.z }; const r = this.place(q.x, q.z, far); this.ears = at; return { k: r.k * 0.3, p: r.p }; }
  private place(x: number, z: number, far: number) { const dx = x - this.ears.x, dz = z - this.ears.z, d = Math.hypot(dx, dz); return { k: clamp(1 - d / far, 0, 1) ** 2, p: d < 0.5 ? 0 : clamp((dx * Math.cos(this.ears.yaw) - dz * Math.sin(this.ears.yaw)) / Math.max(d, 4), -1, 1) * 0.8 }; }
  private to(k: number, p: number) { const c = this.c!, g = c.createGain(), s = c.createStereoPanner(); g.gain.value = k; s.pan.value = p; g.connect(s).connect(this.out); return g; }
  /** A wave that slides from one pitch to another and dies away. */
  private tone(to: AudioNode, type: OscillatorType, f0: number, f1: number, secs: number, k: number, at = 0, soft = 0.004) {
    const c = this.c!, t = c.currentTime + at, o = c.createOscillator(), g = c.createGain(); o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + secs); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(k, t + soft); g.gain.exponentialRampToValueAtTime(0.0008, t + secs); o.connect(g).connect(to); o.start(t); o.stop(t + secs + 0.02); return o;
  }
  private puff(to: AudioNode, type: BiquadFilterType, f0: number, f1: number, secs: number, k: number, at = 0, q = 0.8) {
    const c = this.c!, t = c.currentTime + at, s = c.createBufferSource(), b = c.createBiquadFilter(), g = c.createGain(); s.buffer = this.hiss; b.type = type; b.Q.value = q; b.frequency.setValueAtTime(f0, t); b.frequency.exponentialRampToValueAtTime(f1, t + secs); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(k, t + 0.005); g.gain.exponentialRampToValueAtTime(0.0008, t + secs); s.connect(b).connect(g).connect(to); s.start(t, Math.random() * 1.5, secs + 0.05);
  }
  /** Not words, but the shape of them: a buzz through a mouth that opens and closes once for each syllable. */
  private voice(to: AudioNode, who: number, words: string, loud: boolean) {
    const c = this.c!, n = Math.min(loud ? 4 : 9, Math.max(1, Math.round(words.replace(/[^aeiouy]/gi, '').length * 0.8))), low = 95 + ((who * 37) % 11) * 13, each = loud ? 0.19 : 0.115; this.voices++; setTimeout(() => { this.voices--; }, n * each * 1000 + 100);
    for (let i = 0; i < n; i++) {
      const t = c.currentTime + i * each * (0.9 + Math.random() * 0.25), v = words.charCodeAt((i * 5) % words.length) % 5, [f1, f2] = [[720, 1150], [430, 1950], [320, 2250], [480, 880], [360, 760]][v], o = c.createOscillator(), g = c.createGain(), p = low * (loud ? 1.75 : 1) * (1 + (Math.random() - 0.5) * 0.12) * (1 + (i === 0 ? 0.1 : -0.03 * i));
      o.type = 'sawtooth'; o.frequency.setValueAtTime(p, t); o.frequency.linearRampToValueAtTime(p * (loud ? 0.82 : 0.94), t + each); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(loud ? 0.75 : 0.3, t + 0.025); g.gain.linearRampToValueAtTime(0, t + each * 0.92);
      for (const [f, q, k] of [[f1, 6, 1], [f2, 9, 0.55]]) { const b = c.createBiquadFilter(), m = c.createGain(); b.type = 'bandpass'; b.frequency.value = f * (1 + (low - 150) / 900); b.Q.value = q; m.gain.value = k; o.connect(b).connect(m).connect(g); } g.connect(to); o.start(t); o.stop(t + each);
    }
  }
  private pluck(to: AudioNode, f: number, k: number, at = 0) { this.tone(to, 'triangle', f, f * 0.998, 0.9, k, at, 0.002); this.tone(to, 'sawtooth', f * 2, f * 1.996, 0.22, k * 0.18, at, 0.002); }

  /** Something happened. */
  hear(e: Ev, w: World) {
    if (!this.c || this.muted || this.c.state !== 'running') return; const far = { shout: 70, bell: 160, horn: 400, tocsin: 700, bark: 80, bite: 20, whistle: 90, neigh: 80, hoof: 45, clink: 48, say: 13, thud: 26, fall: 26, splat: 30, cut: 34, slash: 22, stab: 18, steel: 26, bang: 260, ram: 20, ready: 20, click: 20, counter: 40, roll: 20, glint: 16, loose: 34, stuck: 30, slain: 40 }[e.kind as string] ?? 24, { k, p } = this.heard(e, far); if (k < 0.004 && !['caught', 'jailed', 'wanted', 'free', 'away', 'coin', 'died', 'hit', 'last', 'raid', 'tocsin'].includes(e.kind)) return; const r = 0.92 + Math.random() * 0.16;
    switch (e.kind) {
      case 'step': { const g = this.to(k * (0.12 + e.n * 0.16), p), boards = footing(e.x, e.z) > 0.12 && outOf(e.x, e.z) < 75; if (boards) this.tone(g, 'sine', 170 * r, 90, 0.07, 1.2); this.puff(g, 'lowpass', (boards ? 1500 : 800) * r, 200, 0.09, 1); break; }
      case 'hoof': { const g = this.to(k * (0.25 + e.n * 0.5), p); this.tone(g, 'sine', 150 * r, 55, 0.09, 1.1); this.puff(g, 'lowpass', 1300 * r, 260, 0.07, 0.7); this.tone(g, 'sine', 135 * r, 55, 0.08, 0.8, 0.075 + Math.random() * 0.02); break; }
      case 'splash': { const g = this.to(k * 0.5, p); this.puff(g, 'bandpass', 1500 * r, 500, 0.22, 1); this.puff(g, 'highpass', 2600, 1800, 0.12, 0.3, 0.05); break; }
      case 'whistle': { const g = this.to(k * 0.22, p); this.tone(g, 'sine', 1500, 2350, 0.18, 1, 0, 0.03); this.tone(g, 'sine', 2300, 1650, 0.32, 1, 0.24, 0.03); this.puff(g, 'bandpass', 2000, 2200, 0.45, 0.25, 0, 6); break; }
      case 'neigh': { const c = this.c, g = this.to(k * 0.32 * e.n, p), b = c.createBiquadFilter(); b.type = 'bandpass'; b.frequency.value = 1250; b.Q.value = 1.4; b.connect(g); const o = this.tone(b, 'sawtooth', 880 * r, 360, 0.95, 1, 0, 0.06), v = c.createOscillator(), d = c.createGain(); v.frequency.value = 13; d.gain.value = 95; v.connect(d).connect(o.frequency); v.start(); v.stop(c.currentTime + 1); this.puff(g, 'bandpass', 700, 420, 0.3, 0.5, 0.85); break; }
      // A latch, a creak, and it shuts behind.
      case 'door': { const g = this.to(k * 0.34, p); this.puff(g, 'bandpass', 2300, 1500, 0.03, 1, 0, 3); for (let i = 0; i < 5; i++) this.tone(g, 'sawtooth', (210 + i * 26) * r, (232 + i * 26) * r, 0.05, 0.16, 0.05 + i * 0.045, 0.01); this.tone(g, 'sine', 120 * r, 55, 0.13, 1.1, 0.3); this.puff(g, 'lowpass', 900, 220, 0.1, 0.8, 0.3); break; }
      case 'swish': case 'throw': this.puff(this.to(k * 0.22, p), 'bandpass', 500, 1700, 0.13, 1, 0, 1.2); break;
      case 'thud': { const g = this.to(k * e.n * 0.75, p); this.tone(g, 'sine', 170 * r, 48, 0.14, 1.2); this.puff(g, 'lowpass', 1400, 240, 0.08, 0.8); break; }
      case 'fall': { const g = this.to(k * 0.7, p); this.tone(g, 'sine', 95, 38, 0.24, 1.2, 0.16); this.puff(g, 'lowpass', 700, 160, 0.26, 0.9, 0.15); break; }
      case 'splat': { const g = this.to(k * (0.35 + e.n * 0.4), p); this.puff(g, 'lowpass', 1900 * r, 250, 0.16, 1.2); this.tone(g, 'sine', 210, 70, 0.09, 0.7); break; }
      case 'shout': if (this.voices < 6) this.voice(this.to(k * 0.62, p), e.who, e.s, true); break;
      case 'say': if (this.voices < 3) this.voice(this.to(k * 0.32, p), e.who, e.s, false); break;
      case 'bell': { const g = this.to(Math.max(0.12, k) * 0.3, p); for (let i = 0; i < 6; i++) for (const [m, a, s] of [[1, 1, 0.9], [2.42, 0.6, 0.5], [3.9, 0.35, 0.3], [5.4, 0.2, 0.16]]) this.tone(g, 'sine', 620 * m, 618 * m, s, a * 0.5, i * 0.21); break; }
      case 'clink': { const g = this.to(k * 0.24, p); for (const [f, a, s] of [[1720, 1, 0.5], [2890, 0.7, 0.35], [4630, 0.5, 0.18]]) this.tone(g, 'sine', f * r, f * r, s, a, 0, 0.001); this.puff(g, 'highpass', 3000, 2500, 0.03, 0.6); break; }
      case 'steel': { const g = this.to(k * 0.2, p); this.puff(g, 'bandpass', e.n === 1 ? 2200 : 4200, e.n === 1 ? 5200 : 2000, 0.24, 0.9, 0, 5); if (e.n === 1) for (const f of [2350, 3870, 5600]) this.tone(g, 'sine', f * r, f * r, 0.55, 0.35, 0.16, 0.002); break; }
      case 'slash': { const g = this.to(k * 0.4, p), deep = e.n === 2 ? 0.7 : 1; this.puff(g, 'bandpass', 650 * deep * r, 2600 * deep, 0.13, 1, 0, 1.6); this.puff(g, 'highpass', 4200, 6000, 0.09, 0.25, 0.02); break; }
      // Everything at once, then the hills giving it back.
      case 'bang': { const big = e.n > 1, g = this.to(Math.max(k, 0.05) * (big ? 1.5 : 1.05), p); this.puff(g, 'highpass', 5200, 1800, 0.05, 1.2); this.puff(g, 'lowpass', big ? 2600 : 3600, 110, big ? 0.6 : 0.38, 1.6); this.tone(g, 'sine', (big ? 120 : 165) * r, 30, big ? 0.42 : 0.26, 1.6, 0, 0.001); this.puff(g, 'lowpass', 700, 130, 0.5, 0.4, 0.24); this.puff(g, 'lowpass', 480, 100, 0.8, 0.22, 0.52); break; }
      case 'ram': { const g = this.to(k * 0.3, p), secs = e.n > 1 ? 2.1 : 1.25; for (let i = 0; i < 3; i++) { this.puff(g, 'bandpass', 1500, 2600, 0.14, 0.6, secs * (0.18 + i * 0.2), 4); this.tone(g, 'triangle', 420, 300, 0.05, 0.6, secs * (0.26 + i * 0.2), 0.001); } break; }
      case 'ready': { const g = this.to(k * 0.34, p); this.puff(g, 'bandpass', 3200, 2500, 0.03, 1, 0, 3); this.tone(g, 'square', 940, 720, 0.03, 0.35, 0, 0.001); this.puff(g, 'bandpass', 2300, 1700, 0.04, 1, 0.09, 3); this.tone(g, 'square', 620, 480, 0.04, 0.4, 0.09, 0.001); break; }
      case 'click': { const g = this.to(k * 0.4, p); this.puff(g, 'bandpass', 2600, 2000, 0.025, 1, 0, 3); this.tone(g, 'square', 500, 400, 0.03, 0.3, 0, 0.001); break; }
      case 'stab': { const g = this.to(k * 0.3, p); this.puff(g, 'bandpass', 1500 * r, 3800, 0.08, 1, 0, 2); break; }
      // Only you hear these two. They say that it landed, and how well.
      case 'hit': { if (e.s !== String(w.players[0].id)) break; const g = this.to(0.2, 0); if (e.n === 0) { this.tone(g, 'triangle', 520, 390, 0.14, 0.8, 0, 0.001); break; } if (e.n > 2) { this.tone(g, 'triangle', 330, 150, 0.16, 1.1, 0, 0.001); this.tone(g, 'triangle', 247, 110, 0.24, 0.9, 0.06, 0.001); } else this.tone(g, 'triangle', 980, 760, 0.045, 0.7, 0, 0.001); if (e.n % 2 === 0) for (const f of [2093, 3136]) this.tone(g, 'sine', f, f, 0.3, 0.5, 0.01, 0.001); break; }
      case 'last': { const g = this.to(0.26, 0); [110, 164.8, 220].forEach((f, i) => this.pluck(g, f, 1, i * 0.05)); break; }
      case 'counter': { const g = this.to(k * 0.5, p); for (const [f, a, s] of [[1480, 1, 0.6], [2510, 0.8, 0.45], [4120, 0.6, 0.3]]) this.tone(g, 'sine', f * r, f * r * 0.99, s, a, 0, 0.001); this.puff(g, 'highpass', 3800, 2600, 0.06, 1); this.puff(g, 'bandpass', 900, 300, 0.2, 0.6, 0.02); break; }
      // Two cracked notes, struck fast. Nothing like the bell for you.
      case 'tocsin': { const g = this.to(Math.max(0.09, k) * 0.34, p); for (let i = 0; i < 5; i++) for (const [m, a, s] of [[1, 1, 1.1], [1.52, 0.5, 0.7], [2.71, 0.45, 0.4], [4.1, 0.2, 0.2]]) this.tone(g, 'triangle', (i % 2 ? 233 : 311) * m, (i % 2 ? 231 : 309) * m, s, a * 0.55, i * 0.3); break; }
      case 'duel': if (e.n === 5) { const g = this.to(0.5, 0); for (const [m, a, s] of [[1, 1, 2.6], [2.02, 0.5, 1.7], [2.74, 0.4, 1.1], [5.4, 0.15, 0.5]]) this.tone(g, 'sine', 392 * m, 390 * m, s, a * 0.7, 0, 0.001); } else if (e.n === 0) { const g = this.to(0.16, 0); [147, 139].forEach((f, i) => this.pluck(g, f, 1.4, 0.5 + i * 0.9)); } else if (e.n === 1) { const g = this.to(0.2, 0); [392, 587, 784].forEach((f, i) => this.pluck(g, f, 0.8, 0.25 + i * 0.13)); } else if (e.n < 4) { const g = this.to(0.24, 0); [220, 175].forEach((f, i) => this.pluck(g, f, 0.9, 0.2 + i * 0.25)); } break;
      case 'raid': if (e.n === 2) { const g = this.to(0.2, 0); [392, 494, 587, 784].forEach((f, i) => this.pluck(g, f, 0.8, i * 0.13)); } else if (e.n === 3) { const g = this.to(0.24, 0); [294, 233, 175].forEach((f, i) => this.pluck(g, f, 0.8, i * 0.2)); } break;
      case 'fuse': { const g = this.to(k * 0.3, p); for (let i = 0; i < 4; i++) this.puff(g, 'highpass', 4200 + i * 300, 5600, 0.12, 0.8, i * 0.085, 2); break; }
      case 'blast': { const g = this.to(Math.max(k, 0.12) * 1.9, p); this.puff(g, 'lowpass', 1800, 60, 1.5, 1.8); this.tone(g, 'sine', 90, 22, 1.1, 1.9, 0, 0.001); this.puff(g, 'highpass', 3600, 1400, 0.09, 1); for (let i = 0; i < 6; i++) this.puff(g, 'bandpass', 900 * r, 320, 0.13, 0.5, 0.4 + i * 0.17, 2); this.puff(g, 'lowpass', 420, 80, 2.2, 0.5, 0.5); break; }
      case 'mask': { const g = this.to(k * 0.3, p); for (let i = 0; i < 2; i++) this.puff(g, 'bandpass', 1100 * r, 2400, 0.12, 0.9, i * 0.09, 1.4); break; }
      case 'glint': { const g = this.to(k * 0.16, p); this.tone(g, 'sine', 3300, 3900, 0.16, 1, 0, 0.004); break; }
      case 'roll': { const g = this.to(k * 0.4, p); for (let i = 0; i < 3; i++) this.puff(g, 'lowpass', 900 * r, 260, 0.12, 0.9, i * 0.12); break; }
      case 'cut': { const g = this.to(k * 0.75, p); this.puff(g, 'lowpass', 2300 * r, 260, 0.1, 1.1); this.tone(g, 'sine', 190 * r, 60, 0.13, 0.9); this.puff(g, 'bandpass', 3400, 1500, 0.06, 0.5, 0, 2); break; }
      case 'slain': { const g = this.to(k * 0.6, p); this.tone(g, 'sine', 120, 40, 0.5, 1); this.puff(g, 'lowpass', 600, 140, 0.35, 0.9, 0.24); break; }
      case 'pull': { const g = this.to(k * 0.16, p); for (let i = 0; i < 5; i++) this.puff(g, 'bandpass', (500 + i * 90) * r, 420 + i * 90, 0.05, 0.9, i * 0.075, 7); break; }
      case 'loose': { const g = this.to(k * 0.42, p); this.tone(g, 'triangle', 196 * r, 150, 0.22, 1, 0, 0.001); this.tone(g, 'triangle', 392 * r, 330, 0.09, 0.5, 0, 0.001); this.puff(g, 'highpass', 2400, 5200, 0.2, 0.35, 0.02); break; }
      case 'stuck': { const g = this.to(k * e.n * 0.45, p); this.tone(g, 'sine', 420 * r, 180, 0.06, 1.1, 0, 0.001); this.puff(g, 'lowpass', 1900, 500, 0.05, 0.9); break; }
      case 'died': { const g = this.to(0.3, 0); [220, 174.6, 146.8, 110].forEach((f, i) => this.pluck(g, f, 1, i * 0.42)); break; }
      case 'coin': { const g = this.to(0.16, 0); for (let i = 0; i < 2 + e.n; i++) { this.tone(g, 'sine', 2100 * (1 + i * 0.12), 2090 * (1 + i * 0.12), 0.28, 0.8, i * 0.07, 0.001); this.tone(g, 'sine', 5300, 5290, 0.12, 0.3, i * 0.07, 0.001); } break; }
      // Two notes from over the hill. They mean more people.
      case 'horn': { const g = this.to(Math.max(0.1, k) * 0.34, p), b = this.c.createBiquadFilter(); b.type = 'lowpass'; b.frequency.value = 900; b.connect(g); [[196, 0, 0.5], [294, 0.42, 1.3]].forEach(([f, at, s]) => { for (const d of [0.996, 1.004]) this.tone(b, 'sawtooth', f * d, f * d * 0.99, s, 0.6, at, 0.07); }); break; }
      case 'bark': { const g = this.to(k * 0.4, p); for (const at of Math.random() < 0.5 ? [0] : [0, 0.2]) { this.tone(g, 'sawtooth', 420 * r, 170, 0.12, 0.7, at); this.puff(g, 'bandpass', 900 * r, 480, 0.11, 1, at, 1.5); } break; }
      case 'bite': { const g = this.to(k * 0.5, p); this.tone(g, 'sawtooth', 120 * r, 80, 0.25, 0.8); this.puff(g, 'bandpass', 700, 380, 0.2, 0.9); break; }
      case 'wanted': { const g = this.to(0.34, 0); this.tone(g, 'sine', 130, 48, 0.3, 1.3); this.puff(g, 'lowpass', 900, 200, 0.12, 0.8); for (let i = 0; i < e.n; i++) this.tone(g, 'square', 98 * 1.06 ** e.n, 96, 0.1, 0.22, 0.16 + i * 0.13); break; }
      case 'jailed': case 'caught': { const g = this.to(0.9, 0); this.tone(g, 'sine', 90, 34, 0.9, 1.2); this.puff(g, 'lowpass', 500, 120, 0.5, 0.8); this.puff(g, 'lowpass', 1800, 400, 0.12, 0.7, 0.55); break; }
      case 'found': { const g = this.to(0.22, 0); [146.8, 220, 293.7, 349.2, 440].forEach((f, i) => this.pluck(g, f, 1, i * 0.16)); break; }
      case 'job': { const g = this.to(0.13, 0); [220, 329.6, 440].forEach((f, i) => this.pluck(g, f, 1, i * 0.12)); break; }
      case 'slept': { const g = this.to(0.16, 0); [440, 370, 293.7, 440, 587.3].forEach((f, i) => this.pluck(g, f, 1, 0.5 + i * 0.32)); break; }
      case 'free': case 'away': { const g = this.to(0.13, 0); [293.7, 440, 587.3].forEach((f, i) => this.pluck(g, f, 1, i * 0.13)); break; }
      default: break;
    }
    void w;
  }

  private every(name: string, secs: number, f: () => void) { const t = this.c!.currentTime; if (t < (this.next[name] ?? 0)) return; this.next[name] = t + secs * (0.6 + Math.random() * 0.8); f(); }
  /** What the place sounds like when nothing in particular is happening. */
  around(w: World, ears: Ears) {
    this.ears = ears; if (!this.c || this.muted) return; const hall = hallAt(ears), dull = hall ? 0.22 : 1; if (hall) ears = { ...ears, ...outside(ears) }; const c = this.c, s = w.sky, { x, z } = ears, me = w.players[0];
    const set = (n: string, k: number, p = 0) => { this.beds[n].gain.gain.setTargetAtTime(k, c.currentTime, 0.25); this.beds[n].pan!.pan.setTargetAtTime(p, c.currentTime, 0.2); };
    const out = clamp((outOf(x, z) - 55) / 60, 0, 1), light = clamp((s.hour - 5.2) * 0.8, 0, 1) * clamp((19.5 - s.hour) * 0.8, 0, 1), day = dull * light * (1 - s.rain) * (1 - s.fog * 0.6);
    set('wind', (0.05 + out * 0.09 + s.rain * 0.05 - s.fog * 0.03) * dull); set('rain', s.rain * 0.075 * dull); set('roof', s.rain * (hall ? 0.1 : 0.05)); const wet = Math.max(0, shore(x, z) - CREEK), gx = shore(x + 1, z) - shore(x - 1, z), gz = shore(x, z + 1) - shore(x, z - 1), gl = Math.hypot(gx, gz) || 1, cr = this.place(x - (gx / gl) * wet, z - (gz / gl) * wet, 34); set('creek', cr.k * 0.13 * dull, cr.p);
    set('rush', me.horse ? clamp((me.speed - 5) / 6, 0, 1) * 0.11 : 0);
    const near = hall ? HEARTHS[hall.i] : null, fire = (near ? [near] : hall ? [{ x: 1e5, z: 0 }] : FIRES).map((f) => ({ f, ...this.place(f.x, f.z, 13) })).sort((a, b) => b.k - a.k)[0]; set('fire', fire.k * 0.1, fire.p); if (fire.k > 0.03) this.every('crackle', 0.16, () => this.puff(this.to(fire.k * 0.4, fire.p), 'bandpass', 1500 + Math.random() * 2200, 1200, 0.025, 1, 0, 2));
    // The tavern fills up in the evening, and somebody in there owns a lute.
    const tv = hall ? { k: hall.i === ROOM ? 1 : 0, p: 0 } : this.place(TAVERN.x, TAVERN.z - 6, 36), busy = w.folk.filter((f) => !f.dead && (hallAt(f)?.i === ROOM || (f.inside && Math.hypot(f.x - TAVERN.x, f.z - TAVERN.z) < 9))).length, merry = clamp(busy / 4, 0, 1); set('room', tv.k * merry * 0.11 * (0.8 + Math.random() * 0.4), tv.p);
    if (merry > 0.2 && tv.k > 0.01) { const t = c.currentTime; if (!this.next.lute || this.next.lute < t - 1) this.next.lute = t + 0.05; while (this.next.lute < t + 0.25) { this.lute(this.next.lute - t, tv.k, tv.p); this.next.lute += 0.23; } }
    if (day > 0.4) this.every('bird', 3.4 - out * 1.8, () => { const g = this.to(0.02 + Math.random() * 0.03 + out * 0.02, Math.random() * 1.6 - 0.8), f = 2300 + Math.random() * 1900; for (let i = 0, n = 2 + Math.floor(Math.random() * 4); i < n; i++) this.tone(g, 'sine', f * (1 + (i % 2) * 0.16), f * (1.1 - (i % 2) * 0.2), 0.09, 1, i * 0.12, 0.015); });
    if (!hall && light < 0.2 && s.rain < 0.3) { this.every('cricket', 0.62, () => { const g = this.to(0.012 + out * 0.012, -0.5 + Math.random()); for (let i = 0; i < 3; i++) this.tone(g, 'triangle', 4300, 4280, 0.035, 1, i * 0.05, 0.005); }); this.every('owl', 19, () => { const g = this.to(0.05, Math.random() * 1.6 - 0.8); this.tone(g, 'sine', 390, 350, 0.3, 1, 0, 0.06); this.tone(g, 'sine', 400, 330, 0.6, 1, 0.5, 0.08); }); }
  }
  /** Two bars of nothing much in the old Dorian mode, over and over, wandering a little each time. */
  private lute(at: number, k: number, p: number) {
    const scale = [293.7, 329.6, 349.2, 392, 440, 493.9, 523.3, 587.3], tune = [0, -1, 4, 3, 2, -1, 3, 4, 2, 1, 0, -1, 1, -1, -1, -1, 0, -1, 4, 5, 6, -1, 5, 4, 3, 2, 1, -1, 0, -1, -1, -1], bass = [146.8, 0, 220, 0, 174.6, 0, 220, 0, 130.8, 0, 196, 0, 164.8, 0, 220, 0], i = this.note++, g = this.to(k * 0.2, p), t = tune[i % 32], turn = Math.floor(i / 32) % 3 === 2 && Math.random() < 0.3 ? 1 : 0;
    if (t >= 0) this.pluck(g, scale[Math.min(7, t + turn)], 0.7, at); if (bass[i % 16]) this.pluck(g, bass[i % 16], 0.5, at);
  }
}
