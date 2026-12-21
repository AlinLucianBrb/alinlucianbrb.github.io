/* Dec 21, a small fire standing on the ground, made the library's way ("get inspiration from the brazier, the campfire and
   the torch"): its burn() recipe (pixel-effects fx/fire/_lib.js) with a torch's flame, three licking tongues, a big one in
   front and two behind, licks and flame puffs torn off the tips, a wisp of smoke, embers drifting up, a warm light.
   The rim fires of the fire surge, and later the other heroes' small fires (Heretic, Fire Mage, Infernalist), use it.
   smallFire(p, x, y, h, t, seed, k): h the flame's full height (px), t the clock (it loops every 2 s, each fire at its
   own offset), k 0..1 how far it has flared up: it rises and dies down by height, as a fire does. */
import { fit } from '../../vendor/pixelfx/core/index.js';
import { noiseFor, hotFirst, burn } from '../../vendor/pixelfx/fx/fire/_lib.js';

const D = 2, NL = noiseFor(D);
export const FLAME = hotFirst(fit(['#4a1712', '#8a1f17', '#c9281f', '#f2561d', '#ff8a2a', '#ffc23d', '#ffe26b', '#fff3a6', '#ffffff'], 9));   /* the torch's own fire */
const TONGUES = [[-2, -0.5, 0.74, 2.4, 1], [2.2, -0.5, 0.7, 2.4, 1], [-3.6, 0.5, 0.42, 1.8, 0], [3.8, 0.5, 0.46, 1.8, 0], [0, 0, 1, 3.4, 0]];   /* the torch's five, a little wider */

export function smallFire(p, x, y, h, t, seed, k = 1, H = FLAME) {
  if (k <= 0.03 || h * k < 2) return;
  const S = (seed >>> 0) % 997 + 1, tt = ((t + S * 0.137) % D + D) % D;
  burn(p, tt, TONGUES, {
    H, D, NL, S, x, y, height: h * k, lean: 0.12, spread: 3.5,
    puffs: 5, licks: 3, smoke: 2 * k, smokeSize: 1.5, smokeLife: [0.6, 1], embers: 3 * k, glowR: 10 + h * 0.8, glow: 0.7 * k, wind: 2,
  });
}

/* Dec 21, a small fire lying flat on the ground ("the others have a flat, 2D look; these flames stand at a different angle
   than the circle"): the torch's tongues laid along the ground, pointing (ux, uy) away from the middle, a big one and two
   smaller ones fanned beside it, licking (their length breathes) and swaying, with the same layers and colours. */
import { flameBlade, LAYERS, BACK_LAYERS } from '../../vendor/pixelfx/fx/fire/_lib.js';
const FAN = [[-0.38, 0.62, 1.7, 1], [0.4, 0.58, 1.7, 1], [0, 1, 2.6, 0]];
export function flatFire(p, x, y, ux, uy, h, t, seed, k = 1, H = FLAME, wide = 1) {   /* wide: how broad its tongues are */
  if (k <= 0.03 || h * k < 2) return;
  const S = (seed >>> 0) % 997 + 1, tt = ((t + S * 0.137) % D + D) % D, N = (rate, s = 0, off = 0) => NL(tt, rate, s, off);
  FAN.forEach(([da, hs, w, back], i) => {
    const n = S * 13 + i * 7, a = Math.atan2(uy, ux) + da + 0.12 * N(2.2, n + 40), len = h * k * hs * (0.85 + 0.25 * N(3.3, n) + 0.3 * Math.max(0, N(2.6, n + 70) - 0.55));
    flameBlade(p, x, y, Math.cos(a), Math.sin(a), len, w * wide * (0.7 + 0.3 * k), 1.5 * N(2.2, n + 40), N, n, H, back ? BACK_LAYERS : LAYERS, 0.5, 1.1);
  });
  p.glow(x + ux * h * 0.4 * k, y + uy * h * 0.4 * k, 6 + h * 0.5, H[3], 0.25 * k);
}
