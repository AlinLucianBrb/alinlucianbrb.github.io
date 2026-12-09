/* Moves for the game's own effects (js/game/fx), after Disney's rules (CLAUDE.md): anticipation, squash & stretch,
   follow-through, timing and arcs. Squash and stretch are done the pixel-art way: a picture is redrawn with whole rows
   and columns dropped or repeated (nearest), so it never gets half pixels. */
import { FONTS } from '../../vendor/pixelfx/core/font.js';
import { clamp, mix, WHITE } from '../../vendor/pixelfx/core/index.js';

/* A value from keyframes [[t, v], ...] at time t, eased between them (ease(u) for u in 0..1; linear without). Before the
   first and after the last it holds. */
export function keys(t, ks, ease = null) {
  if (t <= ks[0][0]) return ks[0][1];
  for (let i = 1; i < ks.length; i++) {
    const [t1, v1] = ks[i];
    if (t <= t1) { const [t0, v0] = ks[i - 1], u = (t - t0) / (t1 - t0 || 1); return v0 + (v1 - v0) * (ease ? ease(u) : u); }
  }
  return ks[ks.length - 1][1];
}
/* A spring settling on 1 after a hit at t = 0: overshoots, undershoots a little, rests (follow-through). */
export const settle = (t, k = 0.35, speed = 26) => (t <= 0 ? 1 : 1 + k * Math.exp(-t * 9) * Math.sin(t * speed + Math.PI));

/* An icon ({ w, h, c }: 32-bit colours) k px a pixel, squashed or stretched by (sx, sy), standing on (cx, bottom): its
   foot stays put, so a squash sinks it into where it lands. tint: draw every pixel in one colour (a smear); lit (0-1): its
   colours pushed toward white (a flash of light that keeps the picture). */
export function icon(p, ic, cx, bottom, k = 1, sx = 1, sy = 1, a = 1, tint = 0, lit = 0) {
  const W = Math.max(1, Math.round(ic.w * k * sx)), H = Math.max(1, Math.round(ic.h * k * sy));
  const x0 = Math.round(cx - W / 2), y0 = Math.round(bottom - H);
  for (let y = 0; y < H; y++) {
    const iy = Math.min(ic.h - 1, Math.floor((y + 0.5) * ic.h / H));
    for (let x = 0; x < W; x++) {
      const c = ic.c[iy * ic.w + Math.min(ic.w - 1, Math.floor((x + 0.5) * ic.w / W))];
      if ((c >>> 24) < 128) continue;
      p.dot(x0 + x, y0 + y, tint || (lit ? mix(c, WHITE, lit) : c), a);
    }
  }
  return { x0, y0, W, H };
}

/* Pixel text ('big' 5x7 font) squashed or stretched by (sx, sy) per letter, standing on (cx, bottom), centred. shade(gx, gy)
   gives each font pixel's colour (gy 0 at the top of the letter). each(i): per letter { dx, dy, sx, sy, a } to move a letter
   on its own (letters landing one after another). An outline goes round it. */
export function text(p, str, cx, bottom, shade, opt = {}) {
  const F = FONTS[opt.font || 'big'], sx = opt.sx ?? 1, sy = opt.sy ?? 1, a = opt.a ?? 1, gap = F.gap;
  const chars = [...String(str).toUpperCase()], ws = chars.map(ch => (F.glyphs[ch] ? F.glyphs[ch].w : F.space));
  const total = ws.reduce((s, w) => s + Math.max(1, Math.round(w * sx)) + gap, -gap);
  const ink = [];   /* [x, y, colour] */
  let x = Math.round(cx - total / 2);
  chars.forEach((ch, i) => {
    const g = F.glyphs[ch], e = opt.each ? opt.each(i) : null, lsx = sx * (e && e.sx || 1), lsy = sy * (e && e.sy || 1);
    const W = Math.max(1, Math.round(ws[i] * sx)), w2 = Math.max(1, Math.round(ws[i] * lsx)), H = Math.max(1, Math.round(F.h * lsy));
    if (g && !(e && e.a === 0)) {
      const left = x + Math.round((W - w2) / 2) + Math.round(e ? e.dx || 0 : 0), top = Math.round(bottom - H + (e ? e.dy || 0 : 0));
      for (let y = 0; y < H; y++) {
        const gy = Math.min(F.h - 1, Math.floor((y + 0.5) * F.h / H));
        for (let q = 0; q < w2; q++) {
          const gx = Math.min(g.w - 1, Math.floor((q + 0.5) * g.w / w2));
          if (g.rows[gy][gx]) ink.push([left + q, top + y, shade(gx, gy), e && e.a !== undefined ? e.a : 1]);
        }
      }
    }
    x += W + gap;
  });
  if (opt.outline !== undefined) for (const [ix, iy, , la] of ink) for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) if (dx || dy) p.dot(ix + dx, iy + dy, opt.outline, a * la);
  for (const [ix, iy, c, la] of ink) p.dot(ix, iy, c, a * la);
  return total;
}

/* A thin ring lying on the ground (an ellipse, half as deep as wide), radius r, in whole pixels. */
export function groundRing(p, cx, cy, r, c, a = 1, depth = 0.45) {
  const n = Math.max(12, Math.round(r * 6));
  for (let i = 0; i < n; i++) { const an = i / n * Math.PI * 2; p.dot(Math.round(cx + Math.cos(an) * r), Math.round(cy + Math.sin(an) * r * depth), c, a); }
}

/* A spark flying on an arc (thrown at vx, vy, pulled down by g), drawn stretched along its path while fast and squashed
   to a dot as it slows (squash & stretch). Returns its position. floor: where it bounces once (y, local), or none. */
export function spark(p, s, t, c, a = 1, floor = null) {
  let x = s.x + s.vx * t, y = s.y + s.vy * t + 0.5 * s.g * t * t, vy = s.vy + s.g * t;
  if (floor !== null && y > floor) {   /* the bounce: a third as high, then it lies there */
    const tb = (-s.vy + Math.sqrt(Math.max(0, s.vy * s.vy + 2 * s.g * (floor - s.y)))) / (s.g || 1), u = t - tb, v2 = -(s.vy + s.g * tb) * 0.35;
    x = s.x + s.vx * tb + s.vx * 0.5 * u; y = Math.min(floor, floor + v2 * u + 0.5 * s.g * u * u); vy = v2 + s.g * u;
  }
  const sp = Math.hypot(s.vx, vy), len = clamp(sp / 45, 0, 3);
  for (let i = 0; i <= len; i++) p.dot(Math.round(x - s.vx / sp * i), Math.round(y - vy / sp * i), c, a * (1 - i / (len + 1)));
  return [x, y];
}
