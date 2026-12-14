/* How each buff shows on a hero (Dec 15: "the ults that buff shouldn't be very flashy, but should make you figure out
   what buffs there are on the hero, at most you can have 3 different buffs so you should be able to identify them"; then
   "the ultimate will have a clear indication of the buff, not an icon"). Each buff owns one look on the body itself, in
   its own colour, so up to 3 show at once without mixing:
   - feet: a soft light pooling under the feet, motes rising past the legs (fx/cues.js BUFF_MARK);
   - rim: a thin outline round the figure (render.js buffMarks);
   - sheen, weapon: to come (a band of light sweeping up the figure; the weapon and hands glowing).
   If two buffs on one hero own the same look, the later takes the next one it lists that is free. Buffs not listed keep
   their old look (render.js buffAuras, rageGlow) until they get one. Data only, no drawing. */
export const LOOKS = ['feet', 'rim'];
export const MARKS = {
  rally: { spots: ['feet', 'rim'], colour: '#5aa8ff', pal: 'royal' },   /* the Commander's Rally: royal-blue light at the feet */
};
/* buffs: a hero's buffs, oldest first. Returns [[buff, look], ...] for the marked ones, at most one per look. */
export function buffSpots(buffs) {
  const used = new Set(), out = [];
  for (const b of buffs || []) {
    const m = MARKS[b.id];
    if (!m || !(b.t > 0)) continue;
    const s = m.spots.find(x => !used.has(x));
    if (!s) continue;
    used.add(s); out.push([b, s]);
  }
  return out;
}
