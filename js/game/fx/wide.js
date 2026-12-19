/* Wide rings and discs on the floor, for effects that reach across tiles or the whole map. They look the same as the library's
   glowRing and disc, which visit every pixel of the square round them; these visit only the pixels they colour (a thin ring of
   160 px costs about a tenth), so several can play at once. p: the library's Painter. */
const row = (p, sy, x0, x1, fn) => { for (let sx = Math.max(p.ox, Math.floor(x0)), end = Math.min(p.ox + p.w - 1, Math.ceil(x1)); sx <= end; sx++) fn(sx, sy); };
export function softRing(p, x, y, R, r, c, k = 0.5) {
  if (r < 1 || k <= 0.004) return;
  const cx = p.toX(x, y), cy = p.toY(x, y), E = R + r, I = Math.max(0, R - r - 1);
  const dot = (sx, sy) => { const dx = sx + 0.5 - cx, dy = sy + 0.5 - cy, d = Math.abs(Math.sqrt(dx * dx + dy * dy) - R) / r; if (d < 1) p.add(sx, sy, c, (1 - d) * (1 - d) * k); };
  for (let sy = Math.max(p.oy, Math.floor(cy - E)); sy <= Math.min(p.oy + p.h - 1, Math.ceil(cy + E)); sy++) {
    const dy = sy + 0.5 - cy, o = Math.sqrt(Math.max(0, E * E - dy * dy)), i = Math.abs(dy) < I ? Math.sqrt(I * I - dy * dy) : 0;
    if (i < 2) row(p, sy, cx - o - 1, cx + o + 1, dot); else { row(p, sy, cx - o - 1, cx - i, dot); row(p, sy, cx + i, cx + o + 1, dot); }
  }
}
export function wideDisc(p, x, y, r, c, a) {
  if (r < 1 || a <= 0.004) return;
  const cx = p.toX(x, y), cy = p.toY(x, y);
  for (let sy = Math.max(p.oy, Math.floor(cy - r)); sy <= Math.min(p.oy + p.h - 1, Math.ceil(cy + r)); sy++) {
    const dy = sy + 0.5 - cy, h2 = r * r - dy * dy; if (h2 <= 0) continue;
    const h = Math.sqrt(h2); row(p, sy, cx - h, cx + h - 1, (sx, sy2) => p.blendPx(sx, sy2, c, a));
  }
}
