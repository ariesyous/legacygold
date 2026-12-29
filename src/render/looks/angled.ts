import { dot3 } from '../shot';
import type { V } from '../geo';
import { type Look, swing } from './look';

/** Pixels to the metre, the same as the textures, so that every painted pixel lands on about one of ours. */
const PER = 24;
let want = Math.PI / 4;
/** High and square, with no perspective. Thirty degrees down is the old trick: walls and roofs run two pixels along for each one up. */
export const angled: Look = {
  id: 'angled', name: 'Angled', says: 'High fixed camera, every body solid, real light on pixel art', grain: 480, flat: false, ways: 16, tilt: 0, density: 28, reach: 30, yaw: Math.PI / 4,
  finish: { palette: 1, dither: 0.038, edges: 1, bloom: 0.55, blur: 0, shafts: 0.1, vignette: 0.25 },
  frame(a, s) {
    want += (a.quarter * Math.PI) / 2; this.yaw = swing(this.yaw, want, a.dt);
    s.persp = false; s.aim(this.yaw, Math.PI / 6); s.hx = a.w / 2 / PER; s.hy = a.h / 2 / PER; s.near = 1; s.far = 190;
    const f: V = [a.x, a.y + 1, a.z], u = dot3(f, s.right) * PER, v = dot3(f, s.up) * PER, d = dot3(f, s.fwd) - 90, su = Math.round(u), sv = Math.round(v);
    s.eye = [0, 1, 2].map((i) => (s.right[i] * su) / PER + (s.up[i] * sv) / PER + s.fwd[i] * d) as V;
    return { nx: u - su, ny: v - sv, ax: ((su % 4096) + 4096) % 4096, ay: ((sv % 4096) + 4096) % 4096 };
  },
};
