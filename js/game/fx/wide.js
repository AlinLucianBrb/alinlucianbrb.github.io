/* Wide rings and discs on the floor, for effects that reach across tiles or the whole map. They look the same as the library's
   glowRing and disc, which visit every pixel of the square round them; these visit only the pixels they colour (a thin ring of
   160 px costs about a tenth), and only those inside the picture, so several can play at once. p: the library's Painter. */
/* every pixel between a and b px from (x, y): fn(sx, sy, d), d its distance */
export function eachBand(p, x, y, a, b, fn) {
  const cx = p.toX(x, y), cy = p.toY(x, y), I = Math.max(0, a - 1);
  const row = (sy, dy, x0, x1) => { for (let sx = Math.max(p.ox, Math.floor(x0)), end = Math.min(p.ox + p.w - 1, Math.ceil(x1)); sx <= end; sx++) { const dx = sx + 0.5 - cx, d = Math.sqrt(dx * dx + dy * dy); if (d >= a && d < b) fn(sx, sy, d); } };
  for (let sy = Math.max(p.oy, Math.floor(cy - b)); sy <= Math.min(p.oy + p.h - 1, Math.ceil(cy + b)); sy++) {
    const dy = sy + 0.5 - cy, o = Math.sqrt(Math.max(0, b * b - dy * dy)), i = Math.abs(dy) < I ? Math.sqrt(I * I - dy * dy) : 0;
    if (i < 2) row(sy, dy, cx - o - 1, cx + o + 1); else { row(sy, dy, cx - o - 1, cx - i); row(sy, dy, cx + i, cx + o + 1); }
  }
}
export function softRing(p, x, y, R, r, c, k = 0.5) {
  if (r < 1 || k <= 0.004) return;
  eachBand(p, x, y, R - r, R + r, (sx, sy, d) => { const f = 1 - Math.abs(d - R) / r; if (f > 0) p.add(sx, sy, c, f * f * k); });
}
export function wideDisc(p, x, y, r, c, a) { if (r >= 1 && a > 0.004) eachBand(p, x, y, 0, r, (sx, sy) => p.blendPx(sx, sy, c, a)); }
