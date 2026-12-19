/* An effect's frame turned into its picture: the library's composite() over nothing, the same pixels, but a pixel without light
   is copied as it is and only the lit ones are worked out (a big, mostly empty frame costs a fraction). f: the frame (color,
   light); out: the RGBA bytes. Returns the rows with something in them, [first, end), or null when it is empty, so the board
   draws only those. */
const views = new WeakMap();
export function toPicture(f, out) {
  let O = views.get(out); if (!O) views.set(out, O = new Uint32Array(out.buffer, out.byteOffset, out.length >> 2));
  const { w, h, color: C, light: L } = f; let y0 = -1, y1 = 0;
  for (let y = 0, i = 0; y < h; y++) {
    let any = 0;
    for (const end = i + w; i < end; i++) {
      const c = C[i], l = L[i] & 0xffffff; any |= c | l;
      if (!l) { O[i] = c; continue; }
      const lr = l & 255, lg = (l >>> 8) & 255, lb = l >>> 16, pa = (c >>> 24) / 255, na = Math.min(1, Math.max(pa, Math.max(lr, lg, lb) / 255));
      const j = i * 4;   /* the bytes round themselves, as the library's do */
      out[j] = Math.min(255, ((c & 255) * pa + lr) / na); out[j + 1] = Math.min(255, (((c >>> 8) & 255) * pa + lg) / na); out[j + 2] = Math.min(255, (((c >>> 16) & 255) * pa + lb) / na); out[j + 3] = na * 255;
    }
    if (any) { if (y0 < 0) y0 = y; y1 = y + 1; }
  }
  return y0 < 0 ? null : [y0, y1];
}
