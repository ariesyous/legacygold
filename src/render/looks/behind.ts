import { ground } from '../../sim/town';
import { clamp, wrap } from '../../sim/types';
import type { V } from '../geo';
import type { Look } from './look';

let pitch = 0.16, idle = 0, fx = 0, fy = 0, fz = 0, first = true;
/** Over the shoulder with the horizon in view, and everyone a flat picture that turns in eight steps. */
export const behind: Look = {
  id: 'behind', name: 'Behind', says: 'Over the shoulder, flat pixel people, big sky and deep fog', grain: 420, flat: true, ways: 8, tilt: 0.16, density: 34, reach: 62, yaw: 0.9,
  finish: { palette: 0.85, dither: 0.045, edges: 0.5, bloom: 0.6, blur: 0, shafts: 0.42, vignette: 0.3 },
  frame(a, s) {
    this.yaw = wrap(this.yaw + a.turnX + (a.quarter * Math.PI) / 4); pitch = clamp(pitch + a.turnY, -0.12, 0.8);
    idle = a.turnX || a.turnY ? 1.4 : idle - a.dt;
    // Left alone, it drifts round behind you, but never spins when you walk toward it.
    if (a.moving && idle <= 0) this.yaw = wrap(this.yaw + Math.sin(wrap(a.facing - this.yaw)) * 0.9 * a.dt);
    const k = first || Math.hypot(a.x - fx, a.z - fz) > 12 ? 1 : 1 - Math.exp(-a.dt * 12); first = false;
    fx += (a.x - fx) * k; fy += (a.y - fy) * k; fz += (a.z - fz) * k;
    const away = 5.6; s.persp = true; s.aim(this.yaw, pitch); s.hy = Math.tan(0.5) * Math.max(1, Math.sqrt((a.h / a.w) * 1.1)); s.hx = (s.hy * a.w) / a.h; s.near = 0.25; s.far = 320;
    const e: V = [fx - s.fwd[0] * away + s.right[0] * 0.55, fy + 1.75 - s.fwd[1] * away, fz - s.fwd[2] * away + s.right[2] * 0.55];
    e[1] = Math.max(e[1], ground(e[0], e[2]) + 0.5); s.eye = e;
    return { nx: 0, ny: 0, ax: 0, ay: 0 };
  },
};
