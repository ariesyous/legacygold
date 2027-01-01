import { ground } from '../../sim/town';
import { clamp, wrap } from '../../sim/types';
import type { V } from '../geo';
import type { Look } from './look';

let pitch = 0.16, idle = 0, fx = 0, fy = 0, fz = 0, first = true, up = 0, fast = 0, front = 0, close = 0, near = 0, view = 0, was = false, back = 9;
/** Look straight ahead, and stay that way for a moment. */
export const level = () => { pitch = 0.08; idle = 4; };
/** Over the shoulder with the horizon in view, and everyone a flat picture that turns in eight steps. */
export const behind: Look = {
  id: 'behind', name: 'Behind', says: 'Over the shoulder, flat pixel people, big sky and long views', grain: 420, flat: true, ways: 8, tilt: 0.16, density: 34, reach: 62, yaw: 0.9,
  finish: { palette: 0.85, dither: 0.045, edges: 0.5, bloom: 0.6, blur: 0, shafts: 0.42, vignette: 0.3 },
  frame(a, s) {
    const ease = (v: number, to: number, k: number) => v + (to - v) * (1 - Math.exp(-a.dt * k));
    this.yaw = wrap(this.yaw + a.turnX + (a.quarter * Math.PI) / 4); pitch = clamp(pitch + a.turnY, a.hand || a.aim ? -0.6 : -0.12, 0.95);
    idle = a.turnX || a.turnY ? 1.4 : idle - a.dt; up = ease(up, a.ride >= 0 ? 1 : 0, 4); fast = ease(fast, Math.max(0, a.ride), 2.5); front = ease(front, a.front ? 1 : 0, 6); close = ease(close, a.aim ? 1 : 0, 14); near = ease(near, a.aim ? a.zoom.near : 0, 14); view = ease(view, a.aim ? a.zoom.view : 0, 14); if (a.aim || a.hand) idle = 1.2;
    if (a.front && !was) { this.yaw = wrap(a.facing - 0.75); idle = 1; } was = a.front;
    // Left alone, it drifts round behind you, but never spins when you walk toward it. On a horse it keeps up better, because you cannot turn on the spot.
    if (a.moving && idle <= 0) this.yaw = wrap(this.yaw + Math.sin(wrap(a.facing - this.yaw)) * (0.9 + up * (0.5 + fast * 1.1)) * a.dt);
    const k = first || Math.hypot(a.x - fx, a.z - fz) > 12 ? 1 : 1 - Math.exp(-a.dt * (12 + up * 6 + close * 14)); first = false;
    fx += (a.x - fx) * k; fy += (a.y - fy) * k; fz += (a.z - fz) * k;
    // Indoors it comes in closer, and may back a little way through a wall, which only shows from the other side.
    let far = 5.6 + up * 1.5 + fast * 1.1 + front * 0.6; const r = a.room, sn = Math.sin(this.yaw), cs = Math.cos(this.yaw);
    if (r) { const out = 0.7, tx = sn > 0 ? (fx - r.x0 + out) / sn : sn < 0 ? (fx - r.x1 - out) / sn : 99, tz = cs > 0 ? (fz - r.z0 + out) / cs : cs < 0 ? (fz - r.z1 - out) / cs : 99; far = Math.min(4.3, Math.max(2.2, Math.min(tx, tz) / Math.cos(pitch))); }
    back = k === 1 || !r ? far : far < back ? ease(back, far, 20) : ease(back, far, 5); const away = Math.max(r ? 1.5 : 0, back - near * (r ? 0.55 : 1)) - close * up * 0.8; s.persp = true; s.aim(this.yaw, pitch + front * 0.08 - a.kick); s.hy = Math.tan(0.5 + fast * 0.09 - view) * Math.max(1, Math.sqrt((a.h / a.w) * 1.1)); s.hx = (s.hy * a.w) / a.h; s.near = 0.25; s.far = 620;
    const side = 0.55 * (1 - up * 0.4) + close * (0.32 + up * 0.25), jolt = a.shake ? Math.sin(a.shake * 9000) * a.shake : 0;
    const e: V = [fx - s.fwd[0] * away + s.right[0] * (side + jolt), fy + 1.75 + up * 0.75 - front * 0.4 - s.fwd[1] * away + jolt * 0.7, fz - s.fwd[2] * away + s.right[2] * (side + jolt)];
    e[1] = Math.max(e[1], ground(e[0], e[2]) + 0.5); s.eye = e;
    return { nx: 0, ny: 0, ax: 0, ay: 0 };
  },
};
