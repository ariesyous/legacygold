/** The cast: how each person is put together, and how they move. People face +z with their feet at 0, about 1.8 m tall. */
import { ROLL, STRIKE } from '../../sim/feel';
import { clamp, type Act, type Arm, type Trade } from '../../sim/types';
import { type Geo, Kind, type Paint, rand, tone } from '../geo';
import { T } from '../textures';

export const BONES = 24;
const [HIPS, TORSO, HEAD, ARM_L, FORE_L, ARM_R, FORE_R, LEG_L, SHIN_L, LEG_R, SHIN_R, CAPE, TOOL, BACK, MUG, BLADE, BOW, BELT, KNIFE, PISTOL, LONGGUN, SLUNG, MASK, LOOT] = Array.from({ length: BONES }, (_, i) => i);
/** Each bone's parent and where it joins on. */
type Joints = [number, number, number, number][];
const JOINTS: [number, number, number, number][] = [
  [-1, 0, 0.87, 0], [HIPS, 0, 0.05, 0], [TORSO, 0, 0.53, 0.01], [TORSO, -0.225, 0.45, 0], [ARM_L, 0, -0.29, 0], [TORSO, 0.225, 0.45, 0], [ARM_R, 0, -0.29, 0],
  [HIPS, -0.105, 0, 0], [LEG_L, 0, -0.41, 0], [HIPS, 0.105, 0, 0], [LEG_R, 0, -0.41, 0], [TORSO, 0, 0.46, -0.1],
  // Things in the hand and things on the back, which come and go.
  [FORE_R, 0, -0.28, 0], [TORSO, 0, 0, 0], [FORE_R, 0, 0, 0], [FORE_R, 0, -0.28, 0], [FORE_L, 0, -0.28, 0], [HIPS, 0, 0, 0],
  [FORE_R, 0, -0.28, 0], [FORE_R, 0, -0.28, 0], [FORE_R, 0, -0.28, 0], [TORSO, 0, 0, 0],
  // A neckerchief pulled up, and whatever did not belong to you.
  [HEAD, 0, 0, 0], [TORSO, 0, 0, 0],
];

export interface Look {
  skin: number; hair: number; tunic: number; legs: number; boots: number;
  hat: 'none' | 'brim' | 'hood' | 'coif' | 'helm' | 'veil' | 'cap' | 'tonsure'; hatC: number;
  skirt: 'none' | 'tunic' | 'coat' | 'robe'; skirtC: number;
  cape?: number; scarf?: number; apron?: number; beard?: boolean; tool?: 'pick' | 'fork' | 'staff' | 'spear' | 'basket' | 'hammer' | 'sword'; arms?: Arm[]; mask?: number; /** A pistol in the other hand as well. */ twin?: boolean; /** A club that was a tree. */ huge?: boolean; stout: number; tall: number;
}
const SKINS = [0xd9a27c, 0xc48a62, 0x9a6848, 0x74492f, 0xe0b08c], HAIRS = [0x3a2a22, 0x6a4428, 0x8a5a38, 0x2a2630, 0x8d8780];

/** You: a wide hat and an oilskin coat, the outline of every stranger who ever rode into a town like this. */
export const HERO: Look = { skin: 0xcf9870, hair: 0x3a2a22, tunic: 0x54707a, legs: 0x4d4038, boots: 0x33261f, hat: 'brim', hatC: 0x47352a, skirt: 'coat', skirtC: 0x3c5a66, cape: 0x3c5a66, scarf: 0xb0402c, tool: 'sword', arms: ['sword', 'bow', 'knife', 'pistol', 'long'], stout: 1, tall: 1 };
/** Every stranger after the first is somebody else, but the hat and the coat are always of a kind. */
export function hero(n: number): Look {
  if (!n) return HERO; const r = (k: number) => rand(n * 17 + k), from = (l: number[], k: number) => l[Math.floor(r(k) * l.length)], coat = [0x6a3b35, 0x4a5a3c, 0x5a4a6a, 0x4f4a44, 0x3c5a66][n % 5];
  return { ...HERO, skin: from(SKINS, 1), hair: from(HAIRS, 2), skirtC: coat, cape: coat, tunic: from([0x7d5a44, 0x54707a, 0x6a6048], 3), hatC: from([0x47352a, 0x5a4a3c, 0x33303a, 0x6a4a34], 4), scarf: from([0xb0402c, 0x4d6a5c, 0xc8bca2, 0x5f4a6a], 5), beard: r(6) > 0.6, stout: 0.95 + r(7) * 0.12, tall: 0.96 + r(8) * 0.07 };
}

/** Bandits who are somebody: the chief at the fort, two pistols, a huge club, a long gun in the trees, and whoever is waiting in the square. */
const SORTS: Record<number, Partial<Look>> = {
  2: { hat: 'helm', hatC: 0x6a6a70, cape: 0x7a2a22, skirt: 'coat', skirtC: 0x4a2620, tunic: 0x5a5a60, stout: 1.26, tall: 1.1, mask: undefined },
  3: { hat: 'brim', hatC: 0x17161c, hair: 0x1c1a20, cape: 0x1f1e28, skirt: 'coat', skirtC: 0x23222c, tunic: 0x7a2430, legs: 0x23222c, scarf: 0xb03a34, stout: 0.96, tall: 1.03, mask: undefined, beard: false, twin: true },
  4: { hat: 'none', hair: 0x7a3420, skirt: 'tunic', skirtC: 0x3a2c26, tunic: 0x55382c, apron: 0x2c2422, legs: 0x3a302a, stout: 1.5, tall: 1.24, mask: undefined, scarf: undefined, huge: true },
  5: { hat: 'hood', hatC: 0x24282c, cape: 0xc9ced2, skirt: 'coat', skirtC: 0x24282c, tunic: 0xb9bfc4, legs: 0x24282c, mask: 0x24282c, scarf: undefined, stout: 0.92, tall: 1.02, beard: false },
  6: { hat: 'brim', hatC: 0x2b2230, cape: 0x4a2c4e, skirt: 'coat', skirtC: 0x4a2c4e, tunic: 0xd6cbb6, legs: 0x3a3440, boots: 0x1c181c, scarf: 0xd8ccb8, stout: 0.98, tall: 1.04, mask: undefined },
};
export function lookOf(trade: Trade, n: number, arm: Arm = 'none'): Look {
  const r = (k: number) => rand(n * 13 + k), from = <V,>(l: V[], k: number) => l[Math.floor(r(k) * l.length)];
  const sort = trade === 'bandit' ? Math.floor(n / 10000) : 0, base: Look = { skin: from(SKINS, 1), hair: from(HAIRS, 2), tunic: from([0x7d5a44, 0x6a6048, 0x84705a, 0x5f5e58], 3), legs: from([0x4a4038, 0x5a4a3c, 0x3f434c], 4), boots: 0x3a2b22, hat: 'none', hatC: 0x6a553f, skirt: 'tunic', skirtC: 0, stout: 0.94 + r(5) * 0.16, tall: 0.95 + r(6) * 0.09 };
  const out = ((): Partial<Look> => {
    switch (trade) {
      case 'digger': return { hat: from(['cap', 'hood', 'brim'] as const, 7) as Look['hat'], hatC: from([0x6a553f, 0x5a5348, 0x7a4436], 8), tool: 'pick', beard: r(9) > 0.35 };
      case 'merchant': return { tunic: from([0x7a3f4a, 0x3f5f6a, 0x5f4a6a], 7), skirt: 'coat', hat: 'cap', hatC: 0x3a2f3c, stout: 1.14, beard: r(8) > 0.5 };
      case 'reeve': if (n >= 20000) return { tunic: 0x6f7a72, hat: 'helm', hatC: 0x9a938a, skirt: 'tunic', skirtC: 0x3c5c48, cape: 0x3c5c48, scarf: 0xb8ae9c, tool: 'spear', stout: 1.06 };
        return { tunic: 0x7a8088, hat: 'helm', hatC: 0x8a909a, skirt: 'tunic', skirtC: 0x2f4666, cape: 0x2f4666, tool: 'spear', stout: 1.06 };
      case 'monk': return { tunic: 0x54463c, skirt: 'robe', hat: r(7) > 0.5 ? 'hood' : 'tonsure', hatC: 0x54463c, tool: 'staff' };
      case 'washer': return { tunic: 0x9c8f7a, skirt: 'robe', skirtC: 0x6d5560, apron: 0xc8bca2, hat: 'coif', hatC: 0xc8bca2, tool: 'basket' };
      case 'smith': return { tunic: 0x5c5650, apron: 0x6a4630, hat: 'none', tool: 'hammer', stout: 1.18 };
      case 'lady': return { tunic: 0x6d2f42, skirt: 'robe', cape: 0x3a2c40, hat: 'veil', hatC: 0xc9bfae };
      case 'bandit': return { tunic: from([0x4a4f3c, 0x5a4038, 0x43444e], 7), legs: 0x3a332e, skirt: from(['tunic', 'coat'] as const, 8) as Look['skirt'], skirtC: from([0x3f3a34, 0x4d3a30, 0x384038], 9), hat: from(['hood', 'brim', 'hood', 'none'] as const, 10) as Look['hat'], hatC: from([0x3a3a34, 0x4a332c, 0x2f3138], 11), mask: from([0x7a2f28, 0x2f2b30, 0x5f5546], 12), scarf: 0x4d2f2a, beard: r(13) > 0.7, arms: [arm] };
      case 'posse': return { tunic: from([0x6a5a44, 0x5a4a3c, 0x7a6a54], 7), skirt: 'coat', skirtC: from([0x4a4038, 0x5d4b3a, 0x43392f], 8), hat: 'brim', hatC: from([0x4a3a2c, 0x33291f, 0x5d4b3a], 9), scarf: 0x2f4666, beard: r(10) > 0.55, arms: [arm] };
      case 'hunter': return { tunic: 0x2f2b2a, legs: 0x2a2624, skirt: 'coat', skirtC: from([0x26221f, 0x3a2a22, 0x2a2c33], 7), cape: from([0x26221f, 0x3a2a22, 0x2a2c33], 7), hat: from(['brim', 'hood'] as const, 8) as Look['hat'], hatC: 0x1f1b19, mask: from([0x7d7468, 0x4d4640], 9), stout: 1.05, tall: 1.03, arms: [arm] };
      case 'rider': return { tunic: 0x8c2230, legs: 0xb8ae9c, boots: 0x1f1a1a, skirt: 'coat', skirtC: 0x7a1c2a, cape: 0x26304a, hat: 'helm', hatC: 0xb4bac4, scarf: 0xd2cabb, stout: 1.08, tall: 1.05, arms: [arm] };
      case 'hermit': return { tunic: 0x5f665a, skirt: 'robe', skirtC: 0x565c50, hat: 'hood', hatC: 0x4a5246, tool: 'staff', hair: 0xb0a89c, beard: true, scarf: 0x7a5a48 };
      case 'fisher': return { tunic: 0x5f7a78, hat: 'brim', hatC: 0x77705a, skirt: 'coat', skirtC: 0x4d5f60, tool: 'basket', stout: 1.12, scarf: 0x8a5a4a };
      case 'farmer': return { tunic: from([0x8a7a5e, 0x6f7a62, 0x7f6650], 7), hat: 'brim', hatC: 0x9a8258, skirt: 'tunic', apron: r(8) > 0.5 ? 0x8d8168 : undefined, tool: 'fork', scarf: from([0x6a7f86, 0x8a4a36], 9), stout: 1.08 };
      case 'clerk': return { tunic: 0x33363f, skirt: 'robe', skirtC: 0x2f323c, cape: from([0x5a2b3a, 0x2f4a4c, 0x4a3c5c], 7), hat: 'cap', hatC: 0x24252c, scarf: 0xcfc6b2, beard: r(8) > 0.5 };
      case 'carter': return { tunic: 0x6b5a4a, hat: 'brim', hatC: 0x5f5244, skirt: 'coat', skirtC: 0x57606a, scarf: 0x9a5a40, stout: 1.14 };
      case 'courier': return { tunic: 0x7a3f38, legs: 0x4a4038, hat: 'cap', hatC: 0x2f4a56, skirt: 'coat', skirtC: 0x2f4a56, cape: 0x2f4a56, scarf: 0xc4b89e };
      case 'keeper': return { tunic: from([0x6a5a50, 0x5d6a5c, 0x74604a, 0x58606e], 7), apron: from([0xc0b498, 0x8d8168, 0xa89a84], 8), skirt: 'tunic', hat: from(['none', 'coif', 'cap'] as const, 9) as Look['hat'], hatC: 0xb8ae9c, scarf: from([0x8a4a36, 0x4d6a5c, 0x57506c], 10), stout: 1.1, beard: r(11) > 0.6 };
      case 'fence': return { tunic: from([0x4a3f52, 0x3f4a46], 7), hat: 'hood', hatC: from([0x2f2c38, 0x38322c], 8), cape: 0x2f2c38, skirt: 'robe', skirtC: from([0x3a3644, 0x463c34], 9), scarf: 0x7a4a5c, stout: 1.12, arms: ['pistol'] };
      case 'guard': return { tunic: 0x5b4468, legs: 0x3a3a44, hat: 'helm', hatC: 0x8a929e, cape: 0x3a2f4a, skirt: 'coat', skirtC: 0x4a3a58, scarf: 0xc8bca2, stout: 1.08, beard: r(8) > 0.5 };
      case 'driver': return { tunic: 0x6f5a44, hat: 'brim', hatC: 0x5a4636, skirt: 'coat', skirtC: 0x54443a, scarf: 0x5b4468, stout: 1.16, beard: true };
      case 'drover': return { tunic: 0x7a6a50, hat: 'brim', hatC: 0x7d6648, skirt: 'coat', skirtC: 0x5d4b3a, tool: 'fork', scarf: from([0x8a4a36, 0x4d6a5c], 7), beard: r(8) > 0.6 };
    }
  })();
  const l: Look = { ...base, ...out, ...(SORTS[sort] ?? {}), ...(sort === 2 || sort === 4 ? { beard: r(13) > 0.4 } : {}) }; if (!l.skirtC) l.skirtC = tone(l.tunic, 0.92);
  // Anybody might have something under the counter.
  if (!l.arms && trade !== 'reeve' && trade !== 'bandit') l.arms = ['knife', 'pistol']; return l;
}

export function person(g: Geo, row: number, l: Look) {
  g.row = row;
  const s = l.stout, on = (b: number) => { g.bone = b; return g; }, C = (c: number): Paint => ({ c, t: T.cloth }), S: Paint = { c: l.skin, t: T.skin }, H: Paint = { c: l.hair, t: T.skin }, W: Paint = { c: 0x6d5440, t: T.beam }, M: Paint = { c: 0x9aa0ac, t: T.skin, k: Kind.metal };
  on(HIPS).tube(0, 0.02, 0, 0.15 * s, 0.11 * s, 0.165 * s, 0.12 * s, 0.18, 8, C(l.legs));
  if (l.skirt === 'tunic') g.tube(0, -0.1, 0, 0.225 * s, 0.185 * s, 0.17 * s, 0.13 * s, 0.32, 8, C(l.skirtC));
  if (l.skirt === 'coat') { g.tube(0, -0.2, -0.015, 0.265 * s, 0.225 * s, 0.175 * s, 0.135 * s, 0.52, 8, C(l.skirtC)); g.box(0, -0.2, 0.19, 0.05, 0.5, 0.05, C(tone(l.skirtC, 0.55)), { rx: -0.17 }); }
  if (l.skirt === 'robe') { g.tube(0, -0.42, 0, 0.275 * s, 0.25 * s, 0.17 * s, 0.13 * s, 0.94, 9, C(l.skirtC)); g.tube(0, -0.86, 0, 0.285 * s, 0.26 * s, 0.272 * s, 0.245 * s, 0.07, 9, C(tone(l.skirtC, 0.65))); }
  if (l.apron !== undefined) g.box(0, -0.2, 0.185 * s, 0.26 * s, 0.56, 0.04, C(l.apron), { rx: -0.14 });
  g.tube(0, 0.1, 0, 0.182 * s, 0.14 * s, 0.182 * s, 0.14 * s, 0.065, 8, { c: 0x3a2a20, t: T.skin }); g.box(0, 0.1, 0.14 * s, 0.07, 0.07, 0.03, M);
  on(TORSO).tube(0, 0.23, 0, 0.165 * s, 0.12 * s, 0.222 * s, 0.135 * s, 0.36, 8, C(l.tunic)); g.tube(0, 0.445, 0, 0.222 * s, 0.135 * s, 0.1, 0.09, 0.1, 8, C(l.tunic));
  if (l.apron !== undefined) g.box(0, 0.22, 0.135 * s, 0.22, 0.36, 0.03, C(l.apron));
  if (l.scarf !== undefined) { g.tube(0, 0.49, 0.01, 0.135, 0.125, 0.105, 0.1, 0.11, 8, C(l.scarf)); g.box(-0.07, 0.36, 0.15, 0.085, 0.24, 0.035, C(tone(l.scarf, 0.9)), { rz: 0.12 }); }
  if (l.hat === 'hood') g.tube(0, 0.47, 0, 0.2 * s, 0.15, 0.1, 0.1, 0.14, 8, C(tone(l.hatC, 0.85)));
  on(HEAD); g.place(0, 0, 0, 0, () => {
  g.tube(0, 0, 0, 0.055, 0.055, 0.055, 0.055, 0.12, 6, S); g.ball(0, 0.155, 0.01, 0.112, 0.142, 0.122, S, { n: 8 }); g.box(0, 0.14, 0.135, 0.035, 0.05, 0.04, S);
  for (const e of [-1, 1]) g.box(e * 0.045, 0.172, 0.122, 0.03, 0.026, 0.02, { c: 0x1c1720, t: T.skin });
  if (l.mask !== undefined) { g.ball(0, 0.095, 0.035, 0.118, 0.085, 0.112, C(l.mask), { n: 8 }); }
  if (l.beard) { g.ball(0, 0.075, 0.06, 0.1, 0.09, 0.085, H, { n: 7 }); }
  if (l.hat !== 'helm' && l.hat !== 'coif' && l.hat !== 'veil') { g.ball(0, 0.185, -0.025, 0.125, 0.135, 0.125, H, { n: 8 }); if (l.hat === 'tonsure') g.ball(0, 0.245, -0.02, 0.085, 0.09, 0.085, S, { n: 7 }); }
  const K = C(l.hatC);
  if (l.hat === 'brim') { g.tube(0, 0.243, 0, 0.272, 0.285, 0.255, 0.27, 0.035, 10, K); g.tube(0, 0.33, -0.005, 0.135, 0.145, 0.1, 0.115, 0.16, 8, K); g.tube(0, 0.275, -0.005, 0.14, 0.15, 0.137, 0.147, 0.045, 8, C(tone(l.hatC, 0.5))); }
  if (l.hat === 'cap') { g.tube(0, 0.262, -0.01, 0.135, 0.14, 0.15, 0.155, 0.07, 8, K); g.ball(0, 0.3, -0.02, 0.15, 0.065, 0.155, K, { n: 8 }); }
  if (l.hat === 'hood') { g.ball(0, 0.19, -0.03, 0.152, 0.165, 0.15, K, { n: 8 }); g.tube(0, 0.05, -0.05, 0.16, 0.13, 0.13, 0.11, 0.16, 8, K); g.ball(0, 0.25, -0.17, 0.06, 0.06, 0.09, K, { n: 6 }); g.ball(0, 0.15, 0.052, 0.1, 0.12, 0.09, S, { n: 8 }); }
  if (l.hat === 'coif' || l.hat === 'veil') { g.ball(0, 0.185, -0.025, 0.133, 0.142, 0.13, K, { n: 8 }); if (l.hat === 'veil') g.box(0, 0.05, -0.13, 0.24, 0.38, 0.04, K, { rx: 0.14 }); }
  if (l.hat === 'helm') { g.ball(0, 0.2, 0, 0.138, 0.15, 0.142, M, { n: 8 }); g.tube(0, 0.2, 0, 0.2, 0.21, 0.145, 0.15, 0.04, 9, M); g.box(0, 0.16, 0.145, 0.03, 0.1, 0.03, M); }
  }, 1.17);
  for (const [a, f] of [[ARM_L, FORE_L], [ARM_R, FORE_R]]) {
    on(a).tube(0, -0.13, 0, 0.06 * s, 0.062 * s, 0.078 * s, 0.08 * s, 0.32, 6, C(tone(l.skirt === 'coat' ? l.skirtC : l.tunic, 0.95)));
    on(f).tube(0, -0.11, 0, 0.052, 0.054, 0.06, 0.062, 0.24, 6, C(tone(l.skirt === 'coat' ? l.skirtC : l.tunic, 0.88))); g.ball(0, -0.27, 0, 0.05, 0.06, 0.055, S, { n: 6 });
  }
  for (const [a, f] of [[LEG_L, SHIN_L], [LEG_R, SHIN_R]]) {
    on(a).tube(0, -0.21, 0, 0.068, 0.074, 0.088 * s, 0.095 * s, 0.46, 6, C(l.legs)); on(f).tube(0, -0.12, 0, 0.062, 0.066, 0.068, 0.074, 0.26, 6, C(l.legs));
    const B: Paint = { c: l.boots, t: T.skin }; g.tube(0, -0.33, 0, 0.062, 0.068, 0.076, 0.08, 0.28, 6, B); g.box(0, -0.44, 0.055, 0.12, 0.09, 0.27, B);
  }
  if (l.cape !== undefined) { on(TORSO).tube(0, 0.41, -0.01, 0.285 * s, 0.185, 0.13, 0.11, 0.2, 8, C(tone(l.cape, 1.12))); on(CAPE); for (const [y0, y1, a, b, c] of [[0, -0.42, 0.2, 0.235, 1], [-0.42, -0.88, 0.235, 0.31, 0.86]]) { const z = (y: number) => -0.05 + y * 0.1; g.convex([[-a * s, y0, z(y0)], [a * s, y0, z(y0)], [b * s, y1, z(y1)], [-b * s, y1, z(y1)], [-a * 0.7 * s, y0, z(y0) - 0.09], [a * 0.7 * s, y0, z(y0) - 0.09], [b * 0.7 * s, y1, z(y1) - 0.1], [-b * 0.7 * s, y1, z(y1) - 0.1]], [[0, 1, 2, 3], [4, 5, 6, 7], [0, 1, 5, 4], [2, 3, 7, 6], [1, 2, 6, 5], [3, 0, 4, 7]], [0, 0, 0], C(tone(l.cape, c)), { round: true }); } }
  const hand = -0.28;
  if (l.tool === 'pick') { on(TOOL).pole([0, 0, -0.32], [0, 0, 0.62], 0.024, W); g.pole([0, -0.3, 0.52], [0, 0, 0.62], 0.032, M); g.pole([0, 0, 0.62], [0, 0.28, 0.54], 0.032, M); on(BACK).pole([0.22, -0.18, -0.2], [-0.16, 0.62, -0.18], 0.022, W); g.pole([-0.36, 0.44, -0.18], [-0.14, 0.62, -0.19], 0.03, M); g.pole([-0.14, 0.62, -0.19], [0.1, 0.68, -0.18], 0.03, M); g.box(-0.04, 0.2, -0.17, 0.26, 0.28, 0.1, C(0x6a5a44)); }
  if (l.tool === 'fork') { on(TOOL).pole([0, 0, -0.4], [0, 0, 0.95], 0.022, W); for (const x of [-0.08, 0, 0.08]) g.pole([x, 0, 0.95], [x, -0.03, 1.25], 0.012, M); }
  on(MUG).tube(0, hand, 0.09, 0.055, 0.055, 0.062, 0.062, 0.14, 7, { c: 0x8c6a48, t: T.planks }); g.box(0, hand + 0.07, 0.09, 0.1, 0.03, 0.1, C(0xd8ccb0));
  if (l.tool === 'staff') on(TOOL).pole([0.02, -0.62, 0.1], [0, 0.95, 0.06], 0.024, W);
  if (l.tool === 'spear') { on(TOOL).pole([0.02, -0.6, 0.08], [0, 1.45, 0.04], 0.022, W); g.convex([[-0.05, 0, 0], [0.05, 0, 0], [0, 0, 0.02], [0, 0, -0.02], [0, 0.26, 0], [0, -0.06, 0]], [[0, 2, 4], [2, 1, 4], [1, 3, 4], [3, 0, 4], [0, 2, 5], [2, 1, 5], [1, 3, 5], [3, 0, 5]], [0, 1.5, 0.04], M); }
  if (l.tool === 'basket') { on(FORE_L).tube(0.02, hand - 0.08, 0.08, 0.13, 0.16, 0.18, 0.21, 0.17, 8, { c: 0x94744e, t: T.straw }); g.ball(0.02, hand + 0.02, 0.08, 0.15, 0.08, 0.17, C(0xb8b2a4), { n: 7 }); }
  if (l.tool === 'hammer') { on(FORE_R).pole([0, hand, -0.06], [0, hand, 0.34], 0.02, W); g.box(0, hand, 0.34, 0.09, 0.17, 0.09, M); }
  if (l.arms?.includes('sword')) {
    // Too broad and too bright for a real sword, so that it still reads as one at three pixels wide.
    on(BLADE).box(0, 0, 0, 0.035, 0.04, 0.22, W); g.box(0, 0, 0.12, 0.2, 0.05, 0.04, M); g.box(0, 0, 0.53, 0.03, 0.085, 0.8, { c: 0xcfd6e0, t: T.skin, k: Kind.metal }); g.box(0, 0, 0.96, 0.025, 0.045, 0.1, { c: 0xcfd6e0, t: T.skin, k: Kind.metal });
  }
  // Everything is a little thicker than it ought to be, for the same reason.
  const iron: Paint = { c: 0x8a929e, t: T.skin, k: Kind.metal }, stock: Paint = { c: 0x7a5234, t: T.beam };
  if (l.arms?.includes('knife')) { on(KNIFE).box(0, 0, -0.02, 0.035, 0.045, 0.14, W); g.box(0, 0, 0.06, 0.1, 0.04, 0.03, M); g.box(0, 0, 0.21, 0.028, 0.07, 0.28, { c: 0xdfe5ec, t: T.skin, k: Kind.metal }); g.box(0, 0.012, 0.37, 0.022, 0.035, 0.07, { c: 0xdfe5ec, t: T.skin, k: Kind.metal }); }
  if (l.arms?.includes('pistol')) { on(PISTOL).box(0, -0.05, -0.02, 0.05, 0.15, 0.07, stock, { rx: 0.35 }); g.box(0, 0.045, 0.12, 0.055, 0.055, 0.26, stock); for (const x of [-0.024, 0.024]) g.pole([x, 0.085, 0.02], [x, 0.085, 0.46], 0.022, iron); g.box(0.04, 0.09, 0.03, 0.03, 0.07, 0.09, M); }
  if (l.twin) { on(FORE_L).box(0, -0.27, 0.01, 0.05, 0.08, 0.13, stock); g.box(0, -0.4, 0.05, 0.055, 0.24, 0.055, stock); for (const x of [-0.024, 0.024]) g.pole([x, -0.3, 0.085], [x, -0.72, 0.085], 0.022, iron); }
  if (l.arms?.includes('long')) {
    const gun = () => { g.box(0, -0.03, -0.32, 0.055, 0.15, 0.26, stock); g.box(0, 0.015, -0.1, 0.05, 0.085, 0.26, stock, { rx: 0.12 }); g.box(0, 0.035, 0.3, 0.055, 0.055, 0.62, stock); g.pole([0, 0.075, 0], [0, 0.075, 0.98], 0.026, iron); g.box(0.04, 0.08, 0.02, 0.035, 0.08, 0.12, M); };
    on(LONGGUN); gun(); on(SLUNG); g.place(0.02, 0.24, -0.27, 0, () => { g.pole([-0.26, -0.42, 0], [-0.1, -0.14, 0], 0.055, stock); g.pole([-0.1, -0.14, 0], [0.14, 0.32, 0], 0.036, stock); g.pole([-0.06, -0.08, -0.02], [0.3, 0.62, -0.02], 0.024, iron); });
  }
  if (l.huge) { on(BLADE).pole([0, 0, -0.2], [0, 0, 0.6], 0.045, W); g.pole([0, 0, 0.5], [0, 0, 1.35], 0.13, W); for (const [a, z] of [[0, 0.8], [2.1, 0.9], [4.2, 1], [1, 1.12], [3.1, 1.2], [5.2, 1.24]]) g.box(Math.sin(a) * 0.14, Math.cos(a) * 0.14, z, 0.07, 0.07, 0.08, M); }
  else if (l.arms?.includes('club')) { on(BLADE).pole([0, 0, -0.14], [0, 0, 0.42], 0.03, W); g.pole([0, 0, 0.36], [0, 0, 0.78], 0.062, W); for (const a of [0, 2.1, 4.2]) g.box(Math.sin(a) * 0.07, Math.cos(a) * 0.07, 0.66, 0.04, 0.04, 0.05, M); }
  if (l.arms?.includes('bow')) {
    const Y: Paint = { c: 0x7a5234, t: T.beam }, string: Paint = { c: 0xd8ccb0, t: T.skin }; on(BOW); for (const e of [-1, 1]) { g.pole([0, 0, 0], [0, 0.05, e * 0.36], 0.028, Y); g.pole([0, 0.05, e * 0.36], [0, 0.24, e * 0.66], 0.02, Y); g.pole([0, 0.24, e * 0.66], [0, 0.5, 0], 0.008, string); } g.pole([0, -0.14, 0], [0, 0.5, 0], 0.012, string);
    if (l.tool === 'sword') { on(BACK).pole([0.3, -0.24, -0.17], [0.12, 0.2, -0.22], 0.024, Y); g.pole([0.12, 0.2, -0.22], [-0.24, 0.62, -0.17], 0.024, Y); g.pole([0.3, -0.24, -0.17], [-0.24, 0.62, -0.17], 0.008, string); }
    on(TORSO).pole([0.16, 0.02, -0.19], [0.24, 0.42, -0.21], 0.06, { c: 0x4a3226, t: T.skin }); for (const [x, y] of [[0.22, 0.55], [0.27, 0.53], [0.25, 0.6]]) g.pole([x - 0.02, y - 0.15, -0.21], [x, y, -0.21], 0.016, C(0xc8bca2));
  }
  // Only strangers need either of these. Both are hidden until they are wanted.
  if (l.tool === 'sword') {
    on(MASK); g.place(0, 0, 0, 0, () => { g.ball(0, 0.095, 0.035, 0.122, 0.088, 0.116, C(l.scarf ?? 0xb0402c), { n: 8 }); g.convex([[-0.085, 0.07, 0.13], [0.085, 0.07, 0.13], [0, -0.1, 0.12], [-0.085, 0.07, 0.08], [0.085, 0.07, 0.08], [0, -0.1, 0.07]], [[0, 1, 2], [3, 4, 5], [0, 1, 4, 3], [1, 2, 5, 4], [2, 0, 3, 5]], [0, 0, 0], C(tone(l.scarf ?? 0xb0402c, 0.86))); }, 1.17);
    on(LOOT).ball(-0.06, 0.06, -0.27, 0.2, 0.22, 0.16, C(0x8a7658), { n: 8, rough: 0.15 }); g.cyl(-0.02, 0.28, -0.22, 0.045, 0.09, 0.11, 7, C(0x8a7658)); g.pole([-0.02, 0.3, -0.2], [0.16, 0.46, 0.1], 0.02, W);
  }
  if (l.tool === 'sword') { on(HIPS).box(-0.21 * s, -0.16, -0.12, 0.045, 0.74, 0.06, { c: 0x33261f, t: T.skin }, { rx: 0.5 }); on(BELT); g.box(-0.21 * s, 0.14, 0.045, 0.06, 0.035, 0.17, M, { rx: 0.5 }); g.box(-0.21 * s, 0.22, 0.09, 0.035, 0.15, 0.035, W, { rx: 0.5 }); }
}

/** One pose: a turn about x, y and z for each bone, and how far the hips have moved. */
export type Pose = { r: number[]; y: number; z: number; /** Bones that are not there at the moment. */ hide?: number[]; /** In bed, with nothing but the head to be seen. */ under?: boolean };
const TAU = Math.PI * 2;
export const FRAMES = 8;
/** Where someone is in their stride, out of eight pictures. Runs cover more ground with each. */
export const strideFrame = (gone: number, speed: number) => Math.floor((gone / (speed > 3.2 ? 2.7 : 1.45)) * FRAMES) % FRAMES;

export function pose(speed: number, frame: number, tick: number, l: Look): Pose {
  const r = new Array<number>(BONES * 3).fill(0), set = (b: number, x: number, y = 0, z = 0) => { r[b * 3] = x; r[b * 3 + 1] = y; r[b * 3 + 2] = z; };
  const holding = l.tool === 'staff' || l.tool === 'spear';
  if (speed < 0.25) {
    // Standing: a slow breath, the weight on one leg, and a look about now and then.
    const b = Math.floor(tick / 5) % 6 < 3 ? 0 : 1, look = Math.floor(tick / 23) % 4;
    set(TORSO, 0.02 + b * 0.015); set(HEAD, 0.02, look === 1 ? 0.6 : look === 3 ? -0.5 : 0);
    set(ARM_L, 0.04, 0, -0.1 - b * 0.02); set(ARM_R, holding ? -0.35 : 0.04, 0, 0.1 + b * 0.02); set(FORE_L, -0.18); set(FORE_R, holding ? -0.85 : -0.18);
    if (holding) set(ARM_R, 0.1, 0, 0.16), set(FORE_R, -0.1);
    set(LEG_L, 0.05, 0, -0.03); set(LEG_R, -0.06, 0, 0.05); set(SHIN_R, 0.08); set(CAPE, 0.02 + b * 0.02);
    return { r, y: -0.008 - b * 0.006, z: 0 };
  }
  const run = speed > 3.2, a = ((frame + 0.5) / FRAMES) * TAU, s = Math.sin(a), c = Math.cos(a), robe = l.skirt === 'robe' ? 0.55 : 1;
  const swing = (run ? 0.95 : 0.52) * robe, knee = (run ? 1.55 : 0.8) * robe, arm = run ? 1 : 0.5;
  // The leg that is coming forward bends at the knee; the one behind pushes off straight.
  set(LEG_L, -s * swing - (run ? 0.15 : 0.04)); set(SHIN_L, Math.max(0, c) * knee + (run ? 0.25 : 0.08)); set(LEG_R, s * swing - (run ? 0.15 : 0.04)); set(SHIN_R, Math.max(0, -c) * knee + (run ? 0.25 : 0.08));
  set(ARM_L, s * arm, 0, -0.1); set(ARM_R, -s * arm, 0, 0.1); set(FORE_L, run ? -1.35 : -0.35); set(FORE_R, run ? -1.35 : -0.35);
  if (holding) { set(ARM_R, -0.12 - s * 0.16, 0, 0.16); set(FORE_R, 0.05); }
  if (l.tool === 'basket') { set(ARM_L, -0.25, 0, -0.12); set(FORE_L, -0.9); }
  set(TORSO, run ? 0.24 : 0.06, -s * (run ? 0.2 : 0.1)); set(HEAD, run ? -0.16 : -0.03, s * 0.08); set(HIPS, 0, s * 0.1);
  set(CAPE, (run ? 0.58 : 0.22) + c * c * 0.12);
  return { r, y: (run ? -0.03 + Math.abs(c) * 0.075 : -0.022 + Math.abs(c) * 0.026), z: 0 };
}

/** What a body has in its hands, beyond what it is doing. */
export interface Extra { arm?: Arm; /** Pointing it at something, seconds since it last went off, and seconds left of loading it. */ aim?: boolean; kick?: number; load?: number; /** 1 on the way up, -1 on the way down. */ air?: number; out?: boolean; swing?: number; /** Seconds left of a swing from the saddle. */ cut?: number; /** Whether a bow is drawn, how far round from where they face, and how high. */ bow?: boolean; twist?: number; pitch?: number; /** The neckerchief is up, and there is something in the sack. */ masked?: boolean; loot?: boolean }
const LONG: Look['tool'][] = ['staff', 'spear'];
/** What somebody looks like while they are doing something. `t` is how long they have been at it, and `up` is the pose they would otherwise be in. */
export function actPose(act: Act, t: number, up: Pose, l: Look, n: number, lift = 0, x: Extra = {}): Pose {
  const long = LONG.includes(l.tool), hide: number[] = [];
  if (act !== 'drink') hide.push(MUG); if (!x.masked) hide.push(MASK); if (!x.loot) hide.push(LOOT);
  const has: Arm = act === 'dead' || act === 'down' || !l.arms?.length ? 'none' : x.out ? x.arm ?? 'none' : (act === 'aim' || x.bow) && x.arm === 'bow' ? 'bow' : 'none', bends = has === 'bow' && (act === 'aim' || !!x.bow || !!x.aim), steel = has === 'sword' || has === 'club' || has === 'knife', edge = has === 'knife' ? KNIFE : BLADE, rifle = has === 'long';
  if (has !== 'sword' && has !== 'club') hide.push(BLADE); else hide.push(BELT); if (has !== 'bow') hide.push(BOW); else hide.push(BACK); if (has !== 'knife') hide.push(KNIFE); if (has !== 'pistol') hide.push(PISTOL); hide.push(rifle ? SLUNG : LONGGUN);
  if (long ? !['none', 'talk', 'cry', 'hurt', 'strike'].includes(act) : act !== 'swing') hide.push(TOOL);
  if (!long && act === 'swing') hide.push(BACK);
  if (act === 'none' && (has === 'none' || has === 'bow') && !x.air) return { ...up, hide };
  const r = [...up.r], set = (b: number, x: number, y = 0, z = 0) => { r[b * 3] = x; r[b * 3 + 1] = y; r[b * 3 + 2] = z; }, legs = (a: number, k: number, wide = 0) => { set(LEG_L, a, 0, -wide); set(LEG_R, a, 0, wide); set(SHIN_L, k); set(SHIN_R, k); };
  const beat = Math.floor(t * 6) + n * 3, odd = beat % 2; let y = up.y, z = up.z; t = Math.floor(t * 15) / 15;
  if (steel) { set(ARM_R, up.r[ARM_R * 3] * 0.35 - 0.42, 0, 0.22); set(FORE_R, -0.55); set(edge, 0.25); }
  const kick = Math.max(0, 0.2 - (x.kick ?? 1)) * 1.6, p = (x.pitch ?? 0) + kick;
  /** Whatever the arm is doing, this points a gun so far above level. */
  const level = (b: number, u: number) => set(b, -u - r[TORSO * 3] - r[ARM_R * 3] - r[FORE_R * 3]);
  if (x.load && (has === 'pistol' || rifle)) {
    // Muzzle up, with the other hand working the rod.
    const work = Math.floor(t * 6) % 2 ? 0.25 : 0; set(TORSO, 0.1, 0.25); set(HEAD, 0.25, 0.1); set(ARM_R, rifle ? -0.35 : -0.6, -0.3, 0.05); set(FORE_R, -1.15); level(rifle ? LONGGUN : PISTOL, 1.25); set(ARM_L, (rifle ? -1.35 : -0.9) + work, 0.75, 0); set(FORE_L, -0.75 - work);
  } else if (has === 'pistol') { set(ARM_R, up.r[ARM_R * 3] * 0.35 - 0.4, 0, 0.16); set(FORE_R, -0.6); level(PISTOL, -0.35); }
  else if (rifle) { set(TORSO, up.r[TORSO * 3], 0.35); set(ARM_R, -0.2, -0.2, 0.12); set(FORE_R, -0.95); level(LONGGUN, 0.6); set(ARM_L, -0.7, 0.55, 0); set(FORE_L, -0.85); }
  /** Pointing a gun, on foot or from the saddle, turned so far from where the legs are. */
  const point = (w: number) => {
    if (rifle) { const a = clamp(w + 0.6, -1.9, 1.9), q = w - a; set(TORSO, 0, a); set(HEAD, -p * 0.7 + 0.08, q, 0.12); set(ARM_R, -0.95 - p, q); set(FORE_R, -1.25); set(LONGGUN, 2.2); set(ARM_L, -1.5 - p, q + 0.66); set(FORE_L, -0.05); }
    else { const a = clamp(w - 0.4, -1.9, 1.9), q = w - a; set(TORSO, 0, a); set(HEAD, -p * 0.7, q); set(ARM_R, -1.5 - p - kick, q, 0); set(FORE_R, -0.05); set(PISTOL, 1.55); set(ARM_L, 0.15, 0, -0.2); set(FORE_L, -0.4); }
  };
  // Knees up to clear it, then reaching for the ground.
  if (x.air) { const u = x.air > 0; set(TORSO, u ? 0.22 : 0.05); set(LEG_L, u ? -1.15 : -0.5); set(SHIN_L, u ? 1.35 : 0.35); set(LEG_R, u ? -0.35 : 0.2); set(SHIN_R, u ? 1.2 : 0.55); set(ARM_L, u ? -0.9 : -0.35, 0, u ? -0.45 : -1); set(FORE_L, -0.5); if (!steel) { set(ARM_R, u ? -0.7 : -0.3, 0, u ? 0.5 : 1.05); set(FORE_R, -0.45); } set(CAPE, u ? 0.1 : 0.85); set(HEAD, -0.08); }
  switch (act) {
    // Right to left, back again, and then down through the middle.
    case 'slash': {
      const k = t < 0.05 ? 0 : t < 0.12 ? 0.55 : 1, e = x.swing === 1 ? -1 : 1;
      if (x.swing === 2) { set(TORSO, -0.25 + k * 0.85, 0.15); set(ARM_R, -2.9 + k * 2.1, 0, 0.1); set(FORE_R, -0.7 + k * 0.6); set(ARM_L, -2.4 + k * 1.7, 0.3, 0.1); set(FORE_L, -0.9); set(BLADE, 0.2 + k * 0.7); set(HEAD, 0.1 - k * 0.3); }
      else { set(TORSO, 0.16, e * (0.85 - k * 1.6)); set(ARM_R, -1.35, e * (0.55 - k * 1.1), 0.1); set(FORE_R, -0.12); set(BLADE, 1.35); set(ARM_L, 0.35, 0, -0.55); set(FORE_L, -0.8); set(HEAD, 0, e * (-0.6 + k * 1.2)); }
      set(LEG_L, -0.6); set(SHIN_L, 0.55); set(LEG_R, 0.5); set(SHIN_R, 0.15); set(CAPE, 0.45); y -= 0.08; break;
    }
    // Everybody else gives you time to see it.
    case 'strike': {
      const k = t < STRIKE.land - 0.02 ? 0 : t < STRIKE.land + 0.15 ? 1 : 0.7;
      if (long) { set(TORSO, 0.1 + k * 0.28, 0.75 - k * 1.1); set(ARM_R, k ? -1.35 : 0.35, 0, 0.12); set(FORE_R, k ? -0.1 : -1.75); set(TOOL, Math.PI + (k ? 0 : 0.12)); set(ARM_L, -0.8 - k * 0.3, 0.3, -0.05); set(FORE_L, -0.8); }
      else { set(TORSO, -0.22 + k * 0.72, 0.4 - k * 0.55); set(ARM_R, -2.75 + k * 1.95, 0, 0.18); set(FORE_R, -0.6 + k * 0.45); set(BLADE, k ? 0.8 : -0.35); set(ARM_L, -0.9 + k * 0.8, 0, -0.35); set(FORE_L, -0.7); }
      set(LEG_L, -0.25 - k * 0.35); set(SHIN_L, 0.45); set(LEG_R, 0.4); set(SHIN_R, 0.2); y -= 0.05; break;
    }
    // Straight in, twice, and then up from below.
    case 'stab': {
      const k = t < 0.05 ? 0 : t < 0.15 ? 1 : 0.5, e = x.swing === 1 ? -1 : 1;
      if (x.swing === 2) { set(TORSO, 0.35 - k * 0.45, -0.4 + k * 0.5); set(ARM_R, 0.35 - k * 1.95, 0, 0.1); set(FORE_R, -0.8 + k * 0.4); set(KNIFE, 0.3 - k * 0.3); } else { set(TORSO, 0.22 + k * 0.12, 0.45 - k * 1.05); set(ARM_R, 0.25 - k * 1.7, k * 0.5 + e * 0.12, 0.08); set(FORE_R, -1.7 + k * 1.6); set(KNIFE, 1.5 - k * 0.15); }
      set(ARM_L, -0.7, 0, -0.25); set(FORE_L, -1.5); set(HEAD, -0.1, 0.1); set(LEG_L, -0.35 - k * 0.35); set(SHIN_L, 0.55); set(LEG_R, 0.5); set(SHIN_R, 0.2); set(CAPE, 0.4); y -= 0.1; break;
    }
    // The other end of whatever it is.
    case 'butt': { const k = t < 0.1 ? 0 : t < 0.26 ? 1 : 0.4; set(TORSO, 0.05 + k * 0.3, -0.7 + k * 1.3); set(ARM_R, -0.7 - k * 0.6, 0, 0.35); set(FORE_R, -1.6 + k * 0.9); set(ARM_L, -0.9 - k * 0.5, 0.3, 0); set(FORE_L, -1.1 + k * 0.5); if (rifle) level(LONGGUN, 1.4 - k * 1.1); if (has === 'pistol') level(PISTOL, 1.2 - k); set(LEG_L, -0.5); set(SHIN_L, 0.45); set(LEG_R, 0.42); set(SHIN_R, 0.12); y -= 0.05; break; }
    case 'roll': { const k = clamp(t / ROLL.secs, 0, 1); r.fill(0); set(HIPS, k * TAU); set(TORSO, 0.75); set(HEAD, 0.55); legs(-1.75, 2, 0.1); set(ARM_L, -1.3, 0.3); set(ARM_R, -1.3, -0.3); set(FORE_L, -1.5); set(FORE_R, -1.5); set(CAPE, 0.1); y = -0.5 + Math.abs(k - 0.5) * 0.3; z = 0; break; }
    case 'draw': { set(TORSO, 0.08, -0.3); set(ARM_R, -0.62, -0.75, 0); set(FORE_R, -1.25); set(ARM_L, 0.1, 0, -0.2); if (steel) set(edge, -0.6); break; }
    case 'aim': { if (has === 'pistol' || rifle) { if (!x.load) { point(0); if (up.r[LEG_L * 3] > -0.2 && up.r[LEG_L * 3] < 0.2) { set(LEG_L, -0.2, 0, -0.1); set(LEG_R, 0.22, 0, 0.14); } } break; }
      set(TORSO, -0.03 - p * 0.3, 0.95); set(HEAD, -p * 0.5, -0.85); set(ARM_L, -1.52 - p * 0.7, -1.2); set(FORE_L, -0.04); set(ARM_R, -1.45 - p * 0.5, 0.95, 0); set(FORE_R, t < 0.12 ? -1.2 : -2.35); if (up.r[LEG_L * 3] > -0.2 && up.r[LEG_L * 3] < 0.2) { set(LEG_L, -0.2, 0, -0.1); set(LEG_R, 0.22, 0, 0.14); } break; }
    case 'dead': { const k = Math.min(1, t / 0.4), e = k * k, over = n % 2 ? 1 : -1; r.fill(0); set(HIPS, over * 1.52 * e, 1.25 * k); set(HEAD, over < 0 ? 0.1 : -0.1, 0.7 * k); set(ARM_L, over < 0 ? -0.15 : -2.2 * k, 0, -0.75 * k); set(ARM_R, over < 0 ? -0.3 : -0.4, 0, 1.0 * k); set(FORE_L, -0.4 * k); set(FORE_R, -0.5 * k); set(LEG_L, 0, 0, -0.2 * k); set(LEG_R, over < 0 ? -0.3 * k : 0, 0, 0.1); set(SHIN_R, 0.5 * k); y = -0.68 * e; z = 0; break; }
    case 'talk': { const g = Math.floor(beat / 3) % 5; if (!long) { set(ARM_R, [-0.5, -0.7, -0.15, -0.55, -0.1][g], 0, [0.15, 0.3, 0.1, 0.2, 0.1][g]); set(FORE_R, [-1.3, -0.9, -0.3, -1.5, -0.2][g]); } set(ARM_L, [-0.1, -0.5, -0.4, -0.1, -0.6][g], 0, -0.15); set(FORE_L, [-0.3, -1, -1.2, -0.3, -1.3][g]); set(HEAD, 0.02 + odd * 0.05, [0, 0.12, 0, -0.12, 0.05][g]); break; }
    case 'hands': { const s = odd * 0.06; set(ARM_L, -2.75 + s, 0, -0.42); set(ARM_R, -2.75 - s, 0, 0.42); set(FORE_L, -0.35); set(FORE_R, -0.35); set(TORSO, -0.05); set(HEAD, 0.12, odd * 0.05); set(LEG_L, 0.04, 0, -0.07); set(LEG_R, 0.04, 0, 0.07); break; }
    case 'reach': { const k = Math.min(1, t / 0.5); set(ARM_L, -1.5, 0, -0.3); set(FORE_L, -0.5); set(ARM_R, -0.35 * k, -0.5 * k, -0.25 * k); set(FORE_R, -1.9 * k, 0, -0.5 * k); set(TORSO, 0.16 * k, -0.35 * k); set(HEAD, 0, 0.3 * k); break; }
    case 'pick': { const j = Math.floor(t * 9) % 5; set(HIPS, 0.2); set(TORSO, 0.45); set(HEAD, 0.1, j > 3 ? 0.5 : 0); legs(-1.3, 1.9, 0.1); set(LEG_R, 0.1); set(SHIN_R, 1.5); set(ARM_L, -1.15, 0.25, 0.1); set(FORE_L, -0.5); set(ARM_R, -1.15 + (j % 2) * 0.06, -0.25, -0.1); set(FORE_R, -0.5, (j % 3) * 0.12); y -= 0.36; break; }
    case 'load': { const u = (t % 1.5) / 1.5, k = u < 0.5 ? u * 2 : 2 - u * 2, q = Math.round(k * 4) / 4; set(TORSO, 0.2 + q * 0.6); set(HIPS, q * 0.25); set(HEAD, -0.1); set(ARM_L, -1.1 + q * 0.2, 0, 0.12); set(ARM_R, -1.1 + q * 0.2, 0, -0.12); set(FORE_L, -1 + q * 0.7); set(FORE_R, -1 + q * 0.7); legs(-0.5 * q, 0.7 * q, 0.1); y -= q * 0.1; break; }
    case 'cry': { set(ARM_L, -2.1, 0.5, -0.2); set(FORE_L, -1.6); if (!long) { set(ARM_R, -2.5 + odd * 0.35, 0, 0.25); set(FORE_R, -0.25); } set(TORSO, -0.08 + odd * 0.05); set(HEAD, -0.15); break; }
    case 'swing': {
      const u = (t / 1.2) % 1, k = u < 0.34 ? u / 0.34 : u < 0.45 ? 1 - (u - 0.34) / 0.11 : 0, light = l.tool === 'hammer' || !l.tool || l.tool === 'basket' ? 0.72 : 1; // Up slowly, down at once.
      set(TORSO, 0.52 - k * 0.6 * light, k * 0.25); set(ARM_R, -0.75 - k * 1.7 * light, 0, 0.05); set(FORE_R, -0.45 - k * 0.7); set(ARM_L, light < 1 ? -0.5 : -0.8 - k * 1.6, 0.25, 0.2); set(FORE_L, -0.6 - k * 0.6); set(HEAD, 0.12); set(LEG_L, -0.35); set(SHIN_L, 0.35); set(LEG_R, 0.25); set(SHIN_R, 0.15); y -= 0.05; break;
    }
    case 'stoop': { const a = Math.floor(t * 5) % 4; set(HIPS, 0.35); set(TORSO, 0.62); set(HEAD, -0.1); legs(-1.15, 1.35, 0.12); set(ARM_L, -0.95 + (a === 1 ? 0.15 : 0), 0.1, a > 1 ? 0.12 : -0.05); set(ARM_R, -0.95 + (a === 3 ? 0.15 : 0), -0.1, a > 1 ? 0.05 : -0.12); set(FORE_L, -0.35); set(FORE_R, -0.35); y -= 0.26; z -= 0.12; break; }
    case 'drink': { const u = (t + n) % 5, sip = u < 1.1; set(ARM_R, sip ? -1.05 : -0.55, 0, 0.1); set(FORE_R, sip ? -2 : -1.35); set(HEAD, sip ? -0.32 : 0.05, sip ? 0 : [0.3, -0.2, 0, 0.4][Math.floor(t / 2) % 4]); break; }
    case 'sit': { legs(-1.5, 1.45, 0.12); set(TORSO, 0.16); set(ARM_L, -0.55, 0, -0.12); set(ARM_R, -0.55, 0, 0.12); set(FORE_L, -0.75); set(FORE_R, -0.75); set(CAPE, 0.1); y -= 0.36; break; }
    case 'punch': { const k = t < 0.07 ? -0.4 : t < 0.2 ? 1 : 0.35; set(TORSO, 0.12 + k * 0.16, k * -0.55); set(ARM_R, -0.7 - k * 0.85, 0, 0.12); set(FORE_R, -1.75 + Math.max(0, k) * 1.65); set(ARM_L, -0.75, 0, -0.1); set(FORE_L, -1.9); set(LEG_L, -0.45); set(SHIN_L, 0.4); set(LEG_R, 0.38); set(SHIN_R, 0.12); set(HEAD, 0, k * 0.4); y -= 0.05; break; }
    case 'shove': { const k = t < 0.07 ? 0 : t < 0.24 ? 1 : 0.55; set(TORSO, 0.1 + k * 0.3); for (const [a, f, s] of [[ARM_L, FORE_L, -1], [ARM_R, FORE_R, 1]]) { set(a, -0.8 - k * 0.95, 0, s * 0.05); set(f, -1.6 + k * 1.45); } set(LEG_L, -0.5); set(SHIN_L, 0.5); set(LEG_R, 0.45); set(SHIN_R, 0.1); y -= 0.06; break; }
    case 'throw': { const k = t < 0.22 ? 0 : 1; set(TORSO, k ? 0.38 : -0.22, k ? -0.35 : 0.5); set(ARM_R, k ? -0.95 : -2.9, 0, k ? 0 : 0.35); set(FORE_R, k ? -0.15 : -1.1); set(ARM_L, k ? 0.4 : -1.2, 0, -0.15); set(LEG_L, -0.4); set(SHIN_L, 0.2); set(LEG_R, 0.3); set(SHIN_R, 0.3); break; }
    case 'hurt': { set(TORSO, -0.38, 0.3); set(HEAD, -0.35, 0.35); set(ARM_L, -0.7, 0, -0.75); set(ARM_R, -0.5, 0, 0.8); set(FORE_L, -0.5); set(FORE_R, -0.6); set(LEG_L, -0.4); set(LEG_R, 0.25); set(SHIN_R, 0.3); y -= 0.05; break; }
    // Only the head shows. The rest is under a blanket, which is in `things.ts`.
    case 'sleep': { r.fill(0); set(HIPS, -1.35); set(HEAD, 0.1, 0.3); return { r, y: -0.74, z: 0.56, under: true }; }
    case 'down': { const k = Math.min(1, t / 0.33), e = k * k; r.fill(0); set(HIPS, -1.5 * e); set(TORSO, -0.05); set(HEAD, 0.05, 0.5 * k); set(ARM_L, -0.2, 0, -1.1 * k); set(ARM_R, -0.35, 0, 0.7 * k); set(FORE_L, -0.3); set(LEG_L, -0.12, 0, -0.18); set(LEG_R, -0.35 * k, 0, 0.12); set(SHIN_R, 0.55 * k); y = -0.72 * e; z = -0.3 * e; break; }
    case 'cower': { set(TORSO, 0.75); set(HEAD, 0.4); legs(-1.1, 1.5, 0.05); set(ARM_L, -2.2, 0, 0.2); set(ARM_R, -2.2, 0, -0.2); set(FORE_L, -1.5); set(FORE_R, -1.5); y -= 0.3; break; }
    // Bent double, with head and hands through the board.
    case 'stocks': { const w = Math.sin(t * 9) * Math.max(0, 0.5 - t) * 0.5; set(TORSO, 0.98, w); set(HEAD, -0.72 + (odd && beat % 9 < 2 ? 0.1 : 0), beat % 22 < 6 ? 0.35 : beat % 22 < 11 ? -0.3 : 0); set(ARM_L, -2.45, 0, 0.38); set(ARM_R, -2.45, 0, -0.38); set(FORE_L, -0.15); set(FORE_R, -0.15); legs(-0.28, 0.42, 0.08); y -= 0.1; break; }
    case 'ride': { legs(-1.02, 1.1, 0.42); set(TORSO, 0.1 + lift * 1.6, 0); set(HEAD, -0.05 - lift); set(ARM_L, -0.62, 0, 0.06); set(ARM_R, -0.62, 0, -0.06); set(FORE_L, -0.85); set(FORE_R, -0.85); set(CAPE, 0.12 + lift * 5);
      if (x.load && (has === 'pistol' || rifle)) { set(ARM_R, -0.6, -0.3); set(FORE_R, -1.15); level(rifle ? LONGGUN : PISTOL, 1.25); set(ARM_L, -1, 0.75); }
      else if (x.aim && (has === 'pistol' || rifle)) point(clamp(x.twist ?? 0, -2.4, 2.4));
      else if (has === 'pistol' || rifle) { set(ARM_R, -0.5, 0, 0.25); set(FORE_R, -1); level(rifle ? LONGGUN : PISTOL, 0.8); }
      else if (bends) { const w = clamp(x.twist ?? 0, -2.1, 2.1); set(TORSO, 0.02 - p * 0.3, clamp(w + 0.95, -1.9, 1.9)); const q = w - clamp(w + 0.95, -1.9, 1.9); set(ARM_L, -1.52 - p * 0.7, q); set(FORE_L, -0.04); set(ARM_R, -1.45, q + 1.9); set(FORE_R, -2.35); set(HEAD, 0, q + 0.1); }
      else if (x.cut) { const k = clamp((0.34 - x.cut) / 0.16, 0, 1); set(TORSO, 0.2, 0.9 - k * 1.5); set(ARM_R, -1.0, 0.8 - k * 0.9, 0.55); set(FORE_R, -0.1); set(edge, 1.35); }
      else if (steel) { set(ARM_R, -0.75, 0.35, 0.35); set(FORE_R, -0.5); set(edge, 0.1); } break; }
  }
  return { r, y, z, hide };
}

/** Works out where every bone ends up and writes it as three rows of a matrix each. */
export function solve(out: Float32Array, at: number, p: Pose, tall: number, joints: Joints = JOINTS) {
  const m: number[][] = [];
  for (let b = 0; b < joints.length; b++) {
    if (p.hide?.includes(b)) { m.push([]); out.fill(0, at + b * 12, at + b * 12 + 12); continue; }
    const [parent, ox, oy, oz] = joints[b], [rx, ry, rz] = [p.r[b * 3], p.r[b * 3 + 1], p.r[b * 3 + 2]];
    const [sx, cx, sy, cy, sz, cz] = [Math.sin(rx), Math.cos(rx), Math.sin(ry), Math.cos(ry), Math.sin(rz), Math.cos(rz)];
    // Turn about z, then x, then y, the same order the shape builder uses.
    const l = [cy * cz + sy * sx * sz, -cy * sz + sy * sx * cz, sy * cx, ox, cx * sz, cx * cz, -sx, oy + (b === 0 ? p.y : 0), -sy * cz + cy * sx * sz, sy * sz + cy * sx * cz, cy * cx, oz + (b === 0 ? p.z : 0)];
    const q = parent < 0 ? [tall, 0, 0, 0, 0, tall, 0, 0, 0, 0, tall, 0] : m[parent], o: number[] = [];
    for (let i = 0; i < 3; i++) for (let j = 0; j < 4; j++) o.push(q[i * 4] * l[j] + q[i * 4 + 1] * l[4 + j] + q[i * 4 + 2] * l[8 + j] + (j === 3 ? q[i * 4 + 3] : 0));
    m.push(o); if (p.under && b !== HEAD) out.fill(0, at + b * 12, at + b * 12 + 12); else out.set(o, at + b * 12);
  }
}
