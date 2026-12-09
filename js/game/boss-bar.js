/* The boss's life as a big bar at the top of the match (Dec 9 notes): its name over it; when it is hit, the fill drains over
   0.75 s, a pale "ghost" of the life it had trails 0.4 s behind so you see what you took, and the bar flashes and jumps
   sideways a little. Green while it is strong, amber from half its life, red from a quarter. The bar follows the toughest
   boss on the field (a wave's boss or a summoned one); it hides when there is none. The look is index.html #bossBar. */
const $ = id => (typeof document !== 'undefined' ? document.getElementById(id) : null);
let shown = null, last = -1, hitAt = 0;
export const BOSS_BAR = { amber: 0.5, red: 0.25, flashEvery: 0.25 };

/* Which boss the bar is about: the one with the most life left (a split boss: its bigger half). */
export function bossOf(enemies) {
  let best = null;
  for (const e of enemies) if (!e.dead && e.def && e.def.boss && (!best || e.hp > best.hp)) best = e;
  return best;
}
/* Its colour step: 'ok', 'amber' or 'red'. */
export const bossTone = f => (f <= BOSS_BAR.red ? 'red' : f <= BOSS_BAR.amber ? 'amber' : 'ok');
export const bossTitle = (e, finalWave) => (e.def.summoned ? e.def.name : finalWave ? 'Final boss' : 'Boss');

/* Every frame. w: the match (enemies, wave, maxWave); now: seconds of real time. */
export function updateBossBar(w, now) {
  const box = $('bossBar'); if (!box) return;
  const e = w && w.phase !== 'over' ? bossOf(w.enemies) : null;
  if (!e) { if (!box.hidden) box.hidden = true; shown = null; last = -1; return; }
  const f = Math.max(0, Math.min(1, e.hp / e.max));
  if (e !== shown) {   /* a new boss: the bar fills at once, no drain */
    shown = e; box.hidden = false; box.classList.add('fresh');
    $('bossName').textContent = bossTitle(e, w.wave >= w.maxWave && !(w.stage && w.stage.endless));
    void box.offsetWidth; box.classList.remove('fresh');
  } else if (f < last - 1e-4 && now - hitAt > BOSS_BAR.flashEvery) {   /* hit: flash and jump (CSS bossHit), at most every 0.25 s */
    hitAt = now; box.classList.remove('hit'); void box.offsetWidth; box.classList.add('hit');
  }
  if (Math.abs(f - last) > 1e-4) {
    last = f;
    const pct = (f * 100).toFixed(2) + '%';
    $('bossFill').style.width = pct; $('bossGhost').style.width = pct;   /* CSS: the fill takes 0.75 s, the ghost waits 0.4 s */
    const t = bossTone(f); box.classList.toggle('amber', t === 'amber'); box.classList.toggle('red', t === 'red');
  }
}
export function resetBossBar() { shown = null; last = -1; const b = $('bossBar'); if (b) b.hidden = true; }
