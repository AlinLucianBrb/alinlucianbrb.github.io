/* Where each buff shows on a hero (Dec 15: "the ults that buff shouldn't be very flashy, but should make you figure out
   what buffs there are on the hero, at most you can have 3 different buffs so you should be able to identify them"; he
   chose "own spot on the body"). Three spots that never overlap:
   - head: a small mark floating over the head (fx/cues.js BUFF_MARK);
   - feet: a glyph lying on the ground under the feet (fx/cues.js BUFF_MARK);
   - body: a thin rim round the figure in the buff's colour (render.js buffMarks).
   Each buff has its spots in the order it prefers; a buff takes the first one still free, in the order the buffs came.
   Buffs not listed here keep their old look (render.js buffAuras, rageGlow) until they get a mark. Data only, no drawing. */
export const SPOTS = ['head', 'body', 'feet'];
export const MARKS = {
  rally: { spots: ['head', 'feet', 'body'], rim: '#5aa8ff' },   /* the Commander's Rally: a royal-blue war banner */
};
/* buffs: a hero's buffs, oldest first. Returns [[buff, spot], ...] for the marked ones, at most one per spot. */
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
