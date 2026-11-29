/* Command logs. A log is { seed, stage, talents, lineup, paths, items, commands: [{ type, ..., t }], ticks }: everything needed to play a run again.
   exportLog() builds one from a live world; replay() plays one back and returns the finished world. */
import { createWorld, step, summary, ENGINE_VERSION } from './world.js';
import { apply } from './commands.js';

/* What a log says about the match's effects (an older kind of log says nothing). */
const setup = log => ({ matchEffects: log.matchEffects, ...('mapEffect' in log ? { mapEffect: log.mapEffect } : {}) });
/* Everything createWorld needs to start a log's match again (tools/replay.mjs plays one back step by step). */
export const logSetup = log => ({ seed: log.seed, stage: log.stage, talents: log.talents, lineup: log.lineup, items: log.items, paths: log.paths, relics: log.relics, shop: log.shop, ...setup(log), players: log.players, record: false });

export const exportLog = w => ({ ...w.log, commands: w.log.commands.map(c => ({ ...c })), ticks: w.tick, result: summary(w) });

export function replay(log, { maxTicks = 10000000 } = {}) {
  if (log.ver !== ENGINE_VERSION) throw new Error('Log was recorded with engine version ' + log.ver + ' but this is version ' + ENGINE_VERSION);
  const w = createWorld(logSetup(log));
  const cmds = log.commands; let i = 0;
  for (;;) {
    while (i < cmds.length && cmds[i].t <= w.tick) {
      const r = apply(w, cmds[i++]);
      if (!r.ok) throw new Error('Command ' + (i - 1) + ' (' + cmds[i - 1].type + ') failed on replay: ' + r.reason);
    }
    if (w.tick >= log.ticks && i >= cmds.length) break;
    if (!step(w)) {
      if (i >= cmds.length) break;
      if (cmds[i].t > w.tick) throw new Error('Log is inconsistent: the game is waiting but the next command is later');
    }
    if (w.tick > maxTicks) throw new Error('Replay ran too long');
  }
  return w;
}

/* Picks a run up again from its log (after a page refresh): plays it back to where it was, recording as it goes, and returns
   the live world, ready to carry on (its log continues the old one). Throws if the log is from another engine version. */
export function resume(log) {
  if (log.ver !== ENGINE_VERSION) throw new Error('Log was recorded with engine version ' + log.ver + ' but this is version ' + ENGINE_VERSION);
  const w = createWorld({ seed: log.seed, stage: log.stage, talents: log.talents, lineup: log.lineup, items: log.items, paths: log.paths, relics: log.relics, shop: log.shop, ...setup(log), players: log.players });
  const cmds = log.commands; let i = 0;
  while (w.tick < log.ticks || i < cmds.length) {
    while (i < cmds.length && cmds[i].t <= w.tick) { const { t, ...cmd } = cmds[i++]; apply(w, cmd); }
    if (w.tick >= log.ticks) break;
    if (!step(w) && (i >= cmds.length || cmds[i].t > w.tick)) break;
  }
  return w;
}

/* Replays a log and compares the outcome with what the log claims. */
export function verify(log) {
  const w = replay(log), got = summary(w), want = log.result;
  const bad = want ? Object.keys(want).filter(k => want[k] !== got[k]) : [];
  return { ok: bad.length === 0, got, mismatches: bad };
}
