/* What an ultimate's own cue starts out hidden (Dec 21): a ring, a trap, a puddle, the burning ground, the circling blade,
   until the arrow, bottle, throw or hammer that makes it has got there. thing -> when it shows (real s, performance.now).
   game.js sets it; render.js and kit-art.js draw nothing for it until then (the rules already have it). */
export const hideUntil = new WeakMap();
export const hidden = q => (hideUntil.get(q) || 0) > performance.now() / 1000;
