/* Wind over the match (Dec 9): the screen only, nothing in the simulation. It runs on the real clock, not the game speed:
   the weather does not hurry at x3.
   - A breeze: every tree's leaves step 1 art pixel downwind and back, each tree on its own beat.
   - Gusts: every few seconds a gust sweeps across the land from left to right (WIND.speed), so a tree further downwind
     bends a moment later; while it passes, tree tops lean up to WIND.gust more art pixels.
   - Leaves and specks of dust drift across the screen, faster and more of them in a gust.
   Trees bend in whole art pixels, the top of the crown most, the trunk not at all (render.js drawScenery). Off with
   "Fewer effects". */

export const WIND = {
  speed: 220,          /* world px a second a gust travels across the land */
  beat: 2.6,           /* seconds of the breeze's 1 px loop */
  every: 7,            /* a gust in every this many seconds, starting at a random point in it */
  length: 2.6,         /* seconds a gust takes to rise and fall at one spot */
  gust: 2,             /* extra art pixels a tree top leans in a full gust */
  leaves: 40,          /* most drifting bits on screen at once */
  rate: 2,             /* new bits a second in the breeze; a full gust brings gustRate times as many */
  gustRate: 6,
  drift: [14, 110],    /* picture px a second a bit drifts: breeze, full gust */
  colors: ['#7fae4a', '#a7c35a', '#c9b55a', '#d8cfa0', '#5f8f3a']
};

const hash = n => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };

/* How strong the gust is at time t (seconds) at one spot: 0 (none) to 1. Each period has one gust, its start and strength
   picked from the period's number, so the rhythm is irregular but the same for every tree. */
export function gustAt(t) {
  const p = t / WIND.every, i = Math.floor(p), start = hash(i) * (WIND.every - WIND.length);
  const u = (t - i * WIND.every - start) / WIND.length;
  if (u <= 0 || u >= 1) return 0;
  return Math.sin(Math.PI * u) ** 2 * (0.6 + 0.4 * hash(i + 17));
}

/* How far (whole art pixels, downwind) the top of a tree at world x leans at time t: the breeze's 0/1 step plus the gust,
   which reaches it x / WIND.speed seconds after it reaches x = 0. strength: 1 for a tree, less for a bush. */
export function swayAt(t, x, strength = 1) {
  const late = t - x / WIND.speed;
  const breeze = Math.sin((late / WIND.beat + hash(Math.round(x)) ) * Math.PI * 2) > 0.2 ? 1 : 0;
  return Math.round((breeze + WIND.gust * gustAt(late)) * strength);
}

/* The drifting bits, in picture coordinates (the camera's projected plane). */
const bits = [];
let spawnT = 0;
export function clearWind() { bits.length = 0; spawnT = 0; }

/* Moves the bits on and adds new ones at the left edge of the view [X0, X1] x [Y0, Y1] (picture px), dt real seconds. */
export function tickWind(t, dt, X0, X1, Y0, Y1) {
  if (!(dt > 0)) return;
  dt = Math.min(dt, 0.1);
  const g = gustAt(t - (X0 + X1) / 2 / WIND.speed), speed = WIND.drift[0] + (WIND.drift[1] - WIND.drift[0]) * g;
  for (let i = bits.length - 1; i >= 0; i--) {
    const b = bits[i];
    b.age += dt; b.x += speed * b.k * dt; b.y += Math.sin(b.age * b.wob + b.ph) * 10 * dt + b.fall * dt;
    if (b.x > X1 + 10 || b.age > b.ttl || b.y > Y1 + 10) bits.splice(i, 1);
  }
  spawnT += dt * WIND.rate * (1 + (WIND.gustRate - 1) * g);
  while (spawnT >= 1) {
    spawnT -= 1;
    if (bits.length >= WIND.leaves) continue;
    const r = Math.random, leaf = r() < 0.6;
    bits.push({ x: X0 + (r() < 0.7 ? -5 : r() * (X1 - X0)), y: Y0 + r() * (Y1 - Y0), age: 0, ttl: 6 + r() * 6, k: 0.7 + r() * 0.6,
      wob: 2 + r() * 3, ph: r() * 7, fall: leaf ? 3 + r() * 6 : -2 + r() * 4, leaf, c: leaf ? WIND.colors[(r() * 3) | 0] : WIND.colors[3 + ((r() * 2) | 0)] });
  }
}
export const windBits = () => bits;

/* Draws the bits: a leaf is 3 x 2 art pixels (it flips to 2 x 3 as it tumbles), a speck of dust 2 x 2; px is one art pixel
   in picture units. They fade in and out at the ends of their life. */
export function drawWind(ctx, px) {
  for (const b of bits) {
    const a = Math.min(1, b.age / 0.6, (b.ttl - b.age) / 1.2);
    if (a <= 0) continue;
    ctx.globalAlpha = a * (b.leaf ? 0.9 : 0.55);
    ctx.fillStyle = b.c;
    const flip = b.leaf && Math.sin(b.age * b.wob * 1.7 + b.ph) > 0;
    const w = b.leaf ? (flip ? 2 : 3) : 2, h = b.leaf ? (flip ? 3 : 2) : 2;
    ctx.fillRect(Math.round(b.x / px) * px, Math.round(b.y / px) * px, w * px, h * px);
  }
  ctx.globalAlpha = 1;
}
