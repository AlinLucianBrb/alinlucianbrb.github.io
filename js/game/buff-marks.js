/* How each buff shows on a hero (Dec 15: "the ults that buff shouldn't be very flashy, but should make you figure out
   what buffs there are on the hero, at most you can have 3 different buffs so you should be able to identify them";
   "not an icon"; then "the ultimate buff should just be distinct particles that scream commander, while others will
   have their own"). Each buff has its own particles, its own shape and colours, rising round the hero while it lasts
   (fx/cues.js BUFF_MARK, by kind), so up to 3 can be told apart at once; use: a pixel effect of its own
   instead (pixelfx.js USES). Buffs not listed keep their old look (render.js buffAuras, rageGlow) until they get theirs. Data only, no drawing. */
export const MAX_MARKS = 3;
export const MARKS = {
  rally: { use: 'rallyEnergy' },   /* the Commander's Rally (Dec 22): sparks drawn into the hero as long as it lasts, "energy" */
  heresy: { pal: 'blood' },   /* the Heretic's Heresy (Dec 19): small black flames rimmed in crimson, more and taller when he paid a life */
};
/* buffs: a hero's buffs, oldest first. Returns the marked ones still running, at most MAX_MARKS. */
export function markedBuffs(buffs) {
  return (buffs || []).filter(b => MARKS[b.id] && b.t > 0).slice(0, MAX_MARKS);
}
