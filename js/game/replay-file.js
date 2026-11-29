/* Save replay: downloads a finished match as a JSON file (the engine's command log, js/engine/replay.js, plus the game
   version), so the balance bot can play it back and compare its choices with the player's (tools/replay.mjs). Nothing is
   sent anywhere: the file stays on the player's computer. */
import { GAME_VERSION } from '../core/version.js';

export function replayName(log, world, date = new Date()) {
  const code = String(world.stage.code || world.stage.n).replace(/[^\w-]+/g, '');
  const day = date.toISOString().slice(0, 16).replace(/[:T]/g, '-');
  return `replay-${code}-${world.won ? 'won' : 'wave' + world.wave}-${day}.json`;
}
export function replayFile(log, world) {
  const blob = new Blob([JSON.stringify({ game: GAME_VERSION, ...log })], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob); a.download = replayName(log, world);
  document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
