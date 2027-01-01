import { MOUSE } from '../sim/feel';
import type { InputFrame } from '../sim/types';

type Tap = 'use' | 'hit' | 'fire' | 'shove' | 'whistle' | 'draw' | 'jump' | 'dodge' | 'reload' | 'mask';
const none = (): Record<Tap, boolean> & { pick?: number } => ({ use: false, hit: false, fire: false, shove: false, whistle: false, draw: false, jump: false, dodge: false, reload: false, mask: false });
const TAPS: Record<string, Tap> = { KeyE: 'use', Enter: 'use', KeyF: 'hit', KeyQ: 'shove', KeyH: 'whistle', KeyX: 'draw', Space: 'jump', KeyC: 'dodge', KeyR: 'reload', KeyV: 'mask' };
/** Standard pad: A jump, B melee, X use, Y reload, R1 roll, R2 fire, D-pad up whistle, D-pad down mask. */
const PAD: [number, Tap][] = [[0, 'jump'], [1, 'hit'], [2, 'use'], [3, 'reload'], [5, 'dodge'], [7, 'fire'], [12, 'whistle'], [13, 'mask']];
/** Held for less than this, the wheel button only puts things away. */
const TAPPED = 170, KEEP = 'legacy-gold-mouse';

/** Reads keyboard, mouse, touch and gamepad, and turns whichever is in use into one InputFrame. The cursor is locked while you play, so the mouse can turn you round and round. */
export class Input {
  onKey: (code: string) => void = () => {};
  /** The cursor has just been taken. */ onLock: () => void = () => {};
  /** The camera can be turned by hand, so the mouse, dragging and the right stick should do something. */
  free = false;
  /** How much slower to turn, for taking careful aim. */ steady = 1;
  /** From the slider, and whether up is down. */ speed = 1; flip = false;
  /** The mouse is turning the camera, so it should not wander off by itself. */ get hand() { return this.locked || (this.refused && this.moused); }
  /** The cursor was locked and has been let go, which is how people ask for a rest. */ lost = false;
  /** The wheel is open, and this is how far from its middle you have pushed. */ wheel = false; spin = { x: 0, y: 0 };
  /** Whatever was touched last, so that prompts can name the right button. */ useKey = 'E'; get hitKey() { return this.useKey === 'X' ? 'B' : 'F'; }

  private locked = false; private refused = false; private moused = false; private at = { x: 0.5, y: 0.5 };
  /** The last thing to touch the game was a finger, which needs help with aim. */ private finger = false; private letting = false;
  private right = false; private aiming = false; private since = 0; private byPad = false;
  private down = new Set<string>(); private stick = { x: 0, y: 0 }; private drag = { x: 0, y: 0 }; private quarter = 0; private once = none();
  private move = -1; private look = -1; private from = { x: 0, y: 0 }; private last = { x: 0, y: 0 }; private held = new Set<number>(); private roll = 0;

  constructor(private canvas: HTMLElement, private base: HTMLElement, private knob: HTMLElement) {
    try { const q = JSON.parse(localStorage.getItem(KEEP) ?? '{}') as { speed?: number; flip?: boolean }; if (q.speed! > 0.1 && q.speed! < 5) this.speed = q.speed!; this.flip = !!q.flip; } catch { /* as it comes */ }
    addEventListener('keydown', (e) => {
      if (e.ctrlKey || e.metaKey || e.altKey || (e.target as HTMLElement).tagName === 'INPUT') return;
      if (e.code === 'Space' || e.code.startsWith('Arrow')) e.preventDefault();
      // Tab is the wheel, unless somebody is using it to get about the buttons.
      if (e.code === 'Tab') { const on = document.activeElement; if (on && on !== document.body && on !== canvas) return; e.preventDefault(); if (!e.repeat) { this.since = performance.now(); this.byPad = false; } }
      if (!e.repeat) { this.onKey(e.code); if (e.code === 'KeyZ') this.quarter--; if (e.code === 'KeyC' && !this.free) this.quarter++; if (/^Digit[1-6]$/.test(e.code)) this.once.pick = +e.code[5] - 1; const tap = TAPS[e.code]; if (tap) { this.once[tap] = true; this.useKey = 'E'; } }
      this.down.add(e.code);
    });
    addEventListener('keyup', (e) => { this.down.delete(e.code); if (e.code === 'Tab' && this.since && !this.byPad) this.letGo(); });
    addEventListener('blur', () => { this.down.clear(); this.right = this.pressing = this.wheel = false; this.since = 0; });

    // The mouse. Each button sends its own press and release here, which pointer events do not do.
    canvas.addEventListener('contextmenu', (e) => e.preventDefault());
    canvas.addEventListener('mousedown', (e) => {
      (document.activeElement as HTMLElement | null)?.blur?.(); this.moused = true; this.finger = false;
      if (this.free && !this.locked && !this.refused) { this.take(); return; }
      if (e.button === 0) this.once.fire = true; if (e.button === 2) this.right = true; this.useKey = 'E';
    });
    addEventListener('mouseup', (e) => { if (e.button === 2) this.right = false; });
    addEventListener('mousemove', (e) => {
      this.at = { x: e.clientX / innerWidth, y: e.clientY / innerHeight }; if (!this.locked && !this.wheel && !(this.refused && e.target === canvas)) return;
      // Some browsers now and then report one enormous jump that never happened.
      const x = Math.abs(e.movementX) > 500 ? 0 : e.movementX, y = Math.abs(e.movementY) > 500 ? 0 : e.movementY; if (this.wheel) { this.push(x, y); return; }
      const k = MOUSE * this.speed * this.steady; this.drag.x += x * k; this.drag.y += y * k * (this.flip ? -1 : 1);
    });
    canvas.addEventListener('wheel', (e) => { e.preventDefault(); if (this.free && !this.locked && !this.refused) return; this.roll += Math.sign(e.deltaY); }, { passive: false });
    document.addEventListener('pointerlockchange', () => { const was = this.locked; this.locked = document.pointerLockElement === canvas; if (this.locked) { this.lost = this.refused = false; this.onLock(); } else if (was) { this.lost = !this.letting; this.right = this.wheel = false; this.since = 0; } this.letting = false; });

    // Fingers. The left half walks and the right half looks.
    canvas.addEventListener('pointerdown', (e) => {
      if (e.pointerType === 'mouse') return; e.preventDefault(); this.finger = true; try { canvas.setPointerCapture(e.pointerId); } catch { /* already gone */ }
      if (e.clientX < innerWidth * 0.5 && this.move < 0) {
        this.move = e.pointerId; this.from = { x: e.clientX, y: e.clientY }; this.base.style.cssText = `display:block;left:${e.clientX}px;top:${e.clientY}px`; this.knob.style.transform = '';
      } else if (this.look < 0) { this.look = e.pointerId; this.last = { x: e.clientX, y: e.clientY }; }
    });
    canvas.addEventListener('pointermove', (e) => {
      if (e.pointerId === this.move) {
        let x = (e.clientX - this.from.x) / 52, y = (e.clientY - this.from.y) / 52; const l = Math.hypot(x, y); if (l > 1) { x /= l; y /= l; }
        this.stick = { x, y: -y }; this.knob.style.transform = `translate(${x * 40}px,${y * 40}px)`;
      } else if (e.pointerId === this.look) { const k = 0.0085 * this.steady; this.drag.x += (e.clientX - this.last.x) * k; this.drag.y += (e.clientY - this.last.y) * k * 0.8; this.last = { x: e.clientX, y: e.clientY }; }
    });
    const up = (e: PointerEvent) => { if (e.pointerId === this.move) { this.move = -1; this.stick = { x: 0, y: 0 }; this.base.style.display = 'none'; } if (e.pointerId === this.look) this.look = -1; };
    canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', up);
  }

  /** Take the cursor. Browsers only allow it just after somebody has pressed something, and some pages never do. */
  take() {
    if (!this.free || this.refused || this.locked || !this.moused) return; const c = this.canvas as HTMLElement & { requestPointerLock?: (o?: object) => Promise<void> | void }; if (!c.requestPointerLock) { this.no(); return; }
    // Unaltered movement if there is any, or ordinary movement if not.
    try { const p = c.requestPointerLock({ unadjustedMovement: true }); if (!p) document.addEventListener('pointerlockerror', () => this.no(), { once: true }); else p.catch((e: Error) => { if (e.name === 'NotSupportedError') { const q = c.requestPointerLock!(); if (q) q.catch(() => this.no()); } else this.no(e); }); } catch { this.no(); }
  }
  /** Asked too soon after Esc is not a refusal. */
  private no(e?: Error) { if (this.lost && (!e || e.name !== 'WrongDocumentError')) return; if (e && /user gesture|exited the lock/i.test(e.message)) return; this.refused = true; }
  release() { if (this.locked) { this.letting = true; document.exitPointerLock(); } this.lost = false; }
  save() { try { localStorage.setItem(KEEP, JSON.stringify({ speed: this.speed, flip: this.flip })); } catch { /* next time, then */ } }

  private push(x: number, y: number) { this.spin.x += x; this.spin.y += y; const l = Math.hypot(this.spin.x, this.spin.y); if (l > 90) { this.spin.x *= 90 / l; this.spin.y *= 90 / l; } }
  private letGo() { if (!this.wheel) this.once.draw = true; this.wheel = false; this.since = 0; }
  turn(n: number) { this.quarter += n; }
  tap(t: Tap) { this.once[t] = true; }
  touched() { this.finger = true; }
  choose(n: number) { this.once.pick = n; }
  /** Notches the scroll wheel has turned since last time. */
  scrolled() { const n = this.roll; this.roll = 0; return n; }
  /** The prompt is being held down with a finger or the mouse. */ pressing = false;
  /** Held down by a button on the screen. */ hurry = false;
  get aim() { return this.aiming; } set aim(on: boolean) { this.aiming = on; }
  /** Buttons that count once each time they go down. Reading them lets go of them. */
  taps() {
    const g = this.pad(); if (g) for (const [b, t] of PAD) { const k = 100 + b, on = g.buttons[b]?.pressed || (b === 7 && (g.buttons[b]?.value ?? 0) > 0.4); if (on) { if (!this.held.has(k)) { this.once[t] = true; this.useKey = 'X'; } this.held.add(k); } else this.held.delete(k); }
    const out = this.once; this.once = none(); return out;
  }
  /** The one button that has to work while everything else is stopped. */
  asked() { const g = this.pad(), on = !!g?.buttons[8]?.pressed, was = this.held.has(108); if (on) this.held.add(108); else this.held.delete(108); return on && !was; }
  private pad() { try { return [...navigator.getGamepads()].find((g) => g && g.mapping === 'standard') ?? null; } catch { return null; } }

  /** `yaw` is where the camera looks, so that up on the stick means away from you. */
  frame(yaw: number): InputFrame {
    const on = (...c: string[]) => (c.some((q) => this.down.has(q)) ? 1 : 0), dead = (v: number) => (Math.abs(v) < 0.18 ? 0 : v), g = this.pad();
    // The wheel opens once its button has been held for a moment.
    const l1 = !!g?.buttons[4]?.pressed; if (l1 && !this.held.has(104)) { this.since = performance.now(); this.byPad = true; this.held.add(104); } else if (!l1 && this.held.delete(104) && this.byPad) this.letGo();
    if (this.since && !this.wheel && performance.now() - this.since > TAPPED) { this.wheel = true; this.spin = { x: 0, y: 0 }; } if (this.wheel && this.byPad && g && Math.hypot(g.axes[2], g.axes[3]) > 0.4) this.spin = { x: g.axes[2] * 90, y: g.axes[3] * 90 };
    // Arrows turn the camera where it can be turned, and walk where it cannot.
    let x = on('KeyD') - on('KeyA') + this.stick.x, y = on('KeyW') - on('KeyS') + this.stick.y; if (!this.free) { x += on('ArrowRight') - on('ArrowLeft'); y += on('ArrowUp') - on('ArrowDown'); }
    if (g) { x += dead(g.axes[0]); y -= dead(g.axes[1]); }
    const l = Math.hypot(x, y); if (l > 1) { x /= l; y /= l; } const thumb = !!g && (g.buttons[6]?.pressed || (g.buttons[6]?.value ?? 0) > 0.4);
    return { using: this.pressing || !!on('KeyE', 'Enter') || !!(g && g.buttons[2]?.pressed), aim: this.right || this.aiming || !!on('KeyG') || thumb, seek: this.finger || this.aiming || thumb || !this.free || (!!g && this.useKey === 'X'), mx: Math.cos(yaw) * x + Math.sin(yaw) * y, mz: -Math.sin(yaw) * x + Math.cos(yaw) * y, run: this.hurry || !!on('ShiftLeft', 'ShiftRight') || (this.move >= 0 && Math.hypot(this.stick.x, this.stick.y) > 0.92) || !!(g && g.buttons[10]?.pressed) };
  }
  /** How far the camera has been asked to turn since last time. */
  turned(dt: number) {
    const g = this.pad(), dead = (v: number) => (Math.abs(v) < 0.18 ? 0 : v); let { x, y } = this.drag;
    if (this.free) { x += ((this.down.has('ArrowRight') ? 1 : 0) - (this.down.has('ArrowLeft') ? 1 : 0)) * dt * 2; y += ((this.down.has('ArrowDown') ? 1 : 0) - (this.down.has('ArrowUp') ? 1 : 0)) * dt; }
    // Without a lock the cursor runs out of window, so leaning on the edge keeps the view going round.
    if (this.refused && this.moused && !this.wheel) { const edge = (v: number) => (v < 0.06 ? v / 0.06 - 1 : v > 0.94 ? (v - 0.94) / 0.06 : 0); x += edge(this.at.x) * dt * 2.6 * this.steady; }
    if (g && !this.wheel) { x += dead(g.axes[2]) * dt * 3.2 * this.steady; y += dead(g.axes[3]) * dt * 2 * this.steady * (this.flip ? -1 : 1); }
    const out = { x: this.free ? x : 0, y: this.free ? y : 0, quarter: this.quarter }; this.drag = { x: 0, y: 0 }; this.quarter = 0; return out;
  }
}
