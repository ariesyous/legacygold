/** Everything that lives in the far valley, put into a world that does not have it yet. New games and old saves both come through here, so they end up the same. */
import { arm, eastBandits, makeBosses, makeRiders } from './bandits';
import { TROUBLE } from './feel';
import { eastFolk, fenceFolk, keepers } from './folk';
import { gangHorses } from './gang';
import { eastHorses } from './horse';
import { drawUp } from './jobs';
import { NUGGETS } from './town';
import type { World } from './types';
import { makeCrew } from './wagon';
import { eastDeer } from './wild';

/** The riders and their horses, and guns for those who carry them. Done the same way. */
export function settleGang(w: World) {
  const was = w.rng; w.rng = (w.seed ^ 0x2f6b81c3) | 0; makeRiders(w); w.horses.push(...gangHorses()); arm(w); w.rng = was;
}
/** Whoever runs the camps, and the duellist. */
export function settleBosses(w: World) { const was = w.rng; w.rng = (w.seed ^ 0x19d3a6e5) | 0; makeBosses(w); w.rng = was; }
/** And the two who buy what nobody else will. */
export function settleFences(w: World) { const was = w.rng; w.rng = (w.seed ^ 0x3c6ef35f) | 0; fenceFolk(w); w.rng = was; }
/** And everybody who only works indoors. */
export function settleKeepers(w: World) { const was = w.rng; w.rng = (w.seed ^ 0x5be0cd19) | 0; keepers(w); w.rng = was; }
/** The wagon, its driver, and the people paid to ride beside it. */
export function settleWagon(w: World) { const was = w.rng; w.rng = (w.seed ^ 0x6a09e667) | 0; makeCrew(w); w.rng = was; }
export const troubles = (w: World) => ({ road: TROUBLE.firstRoad, raid: TROUBLE.firstRaid[0] + ((w.seed >>> 0) % 97) / 97 * (TROUBLE.firstRaid[1] - TROUBLE.firstRaid[0]) });

export function settleEast(w: World) {
  // Chance is borrowed and put back, so that the first town carries on exactly as it would have.
  const was = w.rng; w.rng = (w.seed ^ 0x51ed270b) | 0; w.horses.push(...eastHorses()); eastFolk(w); eastBandits(w); eastDeer(w); drawUp(w, 1); w.rng = was;
  for (const [x, z, y] of NUGGETS.slice(w.nuggets.length)) w.nuggets.push({ x, z, y, back: 0 });
}
