/** Everything that lives in the far valley, put into a world that does not have it yet. New games and old saves both come through here, so they end up the same. */
import { eastBandits } from './bandits';
import { eastFolk } from './folk';
import { eastHorses } from './horse';
import { drawUp } from './jobs';
import { NUGGETS } from './town';
import type { World } from './types';
import { eastDeer } from './wild';

export function settleEast(w: World) {
  // Chance is borrowed and put back, so that the first town carries on exactly as it would have.
  const was = w.rng; w.rng = (w.seed ^ 0x51ed270b) | 0; w.horses.push(...eastHorses()); eastFolk(w); eastBandits(w); eastDeer(w); drawUp(w, 1); w.rng = was;
  for (const [x, z, y] of NUGGETS.slice(w.nuggets.length)) w.nuggets.push({ x, z, y, back: 0 });
}
