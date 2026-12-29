import { ground } from '../../sim/town';
import { clamp, wrap } from '../../sim/types';
import type { V } from '../geo';
import type { Look } from './look';

let pitch = 0.16, idle = 0, fx = 0, fy = 0, fz = 0, first = true, up = 0, fast = 0, front = 0, close = 0, was = false;
/** Over the shoulder with the horizon in view, and everyone a flat picture that turns in eight steps. */
export const behind: Look = {
  id: 'behind', name: 'Behind', says: 'Over the shoulder, flat pixel people, big sky and deep fog', grain: 420, flat: true, ways: 8, tilt: 0.16, density: 34, reach: 62, yaw: 0.9,
  finish: { palette: 0.85, dither: 0.045, edges: 0.5, bloom: 0.6, blur: 0, shafts: 0.42, vignette: 0.3 },
  frame(a, s) {
    const ease = (v: number, to: number, k: number) => v + (to - v) * (1 - Math.exp(-a.dt * k));
    this.yaw = wrap(this.yaw + a.turnX + (a.quarter * Math.PI) / 4); pitch = clamp(pitch + a.turnY, -0.12, 0.8);
    idle = a.turnX || a.turnY ? 1.4 : idle - a.dt; up = ease(up, a.ride >= 0 ? 1 : 0, 4); fast = ease(fast, Math.max(0, a.ride), 2.5); front = ease(front, a.front ? 1 : 0, 6); close = ease(close, a.aim ? 1 : 0, 9); if (a.aim) idle = 1.2;
    if (a.front && !was) { this.yaw = wrap(a.facing - 0.75); idle = 1; } was = a.front;
    // Left alone, it drifts round behind you, but never spins when you walk toward it. On a horse it keeps up better, because you cannot turn on the spot.
    if (a.moving && idle <= 0) this.yaw = wrap(this.yaw + Math.sin(wrap(a.facing - this.yaw)) * (0.9 + up * (0.5 + fast * 1.1)) * a.dt);
    const k = first || Math.hypot(a.x - fx, a.z - fz) > 12 ? 1 : 1 - Math.exp(-a.dt * (12 + up * 6)); first = false;
    fx += (a.x - fx) * k; fy += (a.y - fy) * k; fz += (a.z - fz) * k;
    const away = 5.6 + up * 1.5 + fast * 1.1 + front * 0.6 - close * (2.7 + up * 0.8); s.persp = true; s.aim(this.yaw, pitch + front * 0.08); s.hy = Math.tan(0.5 + fast * 0.09 - close * 0.07) * Math.max(1, Math.sqrt((a.h / a.w) * 1.1)); s.hx = (s.hy * a.w) / a.h; s.near = 0.25; s.far = 320;
    const side = 0.55 * (1 - up * 0.4) + close * (0.32 + up * 0.25), jolt = a.shake ? Math.sin(a.shake * 9000) * a.shake : 0;
    const e: V = [fx - s.fwd[0] * away + s.right[0] * (side + jolt), fy + 1.75 + up * 0.75 - front * 0.4 - s.fwd[1] * away + jolt * 0.7, fz - s.fwd[2] * away + s.right[2] * (side + jolt)];
    e[1] = Math.max(e[1], ground(e[0], e[2]) + 0.5); s.eye = e;
    return { nx: 0, ny: 0, ax: 0, ay: 0 };
  },
};
