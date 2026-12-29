import type { V } from '../geo';
import { type Look, swing } from './look';

let want = 0, fx = 0, fy = 0, fz = 0, first = true;
/** A model village seen through a long lens: flat people, solid houses, and only the middle distance sharp. */
export const diorama: Look = {
  id: 'diorama', name: 'Diorama', says: 'Flat pixel people in a solid toy town, blurred near and far', grain: 860, flat: true, ways: 8, tilt: 0.4, density: 28, reach: 42, yaw: 0,
  finish: { palette: 0.3, dither: 0.02, edges: 0.35, bloom: 0.95, blur: 1, shafts: 0.38, vignette: 0.55 },
  frame(a, s) {
    want += (a.quarter * Math.PI) / 2; this.yaw = swing(this.yaw, want, a.dt);
    const k = first || Math.hypot(a.x - fx, a.z - fz) > 12 ? 1 : 1 - Math.exp(-a.dt * 6); first = false;
    fx += (a.x - fx) * k; fy += (a.y - fy) * k; fz += (a.z - fz) * k;
    const away = 20.5; s.persp = true; s.aim(this.yaw, this.tilt); s.hy = Math.tan(0.235) * Math.max(1, Math.sqrt((a.h / a.w) * 1.1)); s.hx = (s.hy * a.w) / a.h; s.near = 1.5; s.far = 260;
    s.eye = [fx - s.fwd[0] * away, fy + 1.7 - s.fwd[1] * away, fz - s.fwd[2] * away] as V;
    return { nx: 0, ny: 0, ax: 0, ay: 0 };
  },
};
