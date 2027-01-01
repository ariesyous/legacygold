import type { Shot } from '../shot';

/** How the last steps treat the picture. */
export interface Finish { /** 0 to 1 */ palette: number; dither: number; edges: number; bloom: number; blur: number; shafts: number; vignette: number }
export interface Aim { x: number; y: number; z: number; facing: number; /** Extra turn asked for by the player, in radians, since the last frame. */ turnX: number; turnY: number; /** Quarter turns asked for. */ quarter: number; moving: boolean; /** 0 to 1, for how fast a horse is going, or -1 on foot. */ ride: number; /** Held in the stocks, so show the crowd as well. */ front: boolean; /** Taking aim, so come in close and look along it, and by how much for this weapon. */ aim: boolean; zoom: { near: number; view: number }; /** The camera is being turned by hand, so it stays exactly where it is put. */ hand: boolean; /** Radians a gun has thrown it upward. */ kick: number; /** Metres the ground shakes. */ shake: number; /** The room this is happening in, if it is indoors. */ room: { x0: number; x1: number; z0: number; z1: number; h: number } | null; dt: number; w: number; h: number }

/** A look is only a camera, a choice between solid figures and flat pictures of them, and some finishing. The world is the same in all of them. */
export interface Look {
  id: string; name: string; says: string;
  /** Roughly how many pixels across the picture should be, as the side of a square with the same area. */
  grain: number;
  /** Flat pictures, or solid figures. */
  flat: boolean; /** Ways a body can face. */ ways: number;
  /** For flat pictures: how far above they are taken from, and how many pixels to the metre. */
  tilt: number; density: number;
  finish: Finish;
  /** Metres round the hero that get sharp shadows. */ reach: number;
  yaw: number;
  /** Point the camera. Returns how far the picture has to slide to make up for the camera only standing on whole pixels. */
  frame(a: Aim, s: Shot): { nx: number; ny: number; /** Whole pixels the picture has moved over the world, so that dots can stay put on the ground. */ ax: number; ay: number };
}
/** Ease a camera round to the quarter it should be on. */
export const swing = (yaw: number, to: number, dt: number) => { const d = to - yaw; return Math.abs(d) < 0.002 ? to : yaw + d * (1 - Math.exp(-dt * 9)); };
