/* Ultimate relics: what the attacks, ultimates and effects ask about them (the rest is legendaries.js). Imports nothing that
   attacks, so any of them can import it. statsFor (world.js) puts the relic on the hero it is for (h.urelic). */

/* The ultimate relic for `form`, if this hero has it (its player took it and the hero is that form); null otherwise. */
export const relicOf = (h, form) => (h && h.urelic && h.urelic.form === form ? h.urelic : null);
