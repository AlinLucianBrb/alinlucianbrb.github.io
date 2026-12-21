/* How much bigger a critical hit's own effect is, for every hero (Dec 21: "the crits are still hard to tell apart from a
   normal hit, so maybe bigger, above 1.5 with more particles"): its main size CRIT_BIG times a normal one's, and
   CRIT_MORE times as many particles. The effects' small details (a trail's length, a fade) keep their own numbers. */
export const CRIT_BIG = 2, CRIT_MORE = 2.5;   /* Dec 21: 1.7 was "still hard to see, make them 2x" */
