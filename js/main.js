import { register, show } from './core/screens.js';
import { applyPrefs } from './core/prefs.js';
import { applyUiPixel, watchPixels } from './core/pixel-ui.js';
import { bus } from './core/bus.js';
import { state } from './core/state.js';
import { isConfigured, currentSession, getProfile } from './services/api.js';
import login from './screens/login.js';
import menu from './screens/menu.js';
import leaderboard from './screens/leaderboard.js';
import settings from './screens/settings.js';
import play from './screens/play.js';
import talents from './screens/talents.js';
import levels from './screens/levels.js';
import heroes from './screens/heroes.js';
import inventory from './screens/inventory.js';
import lobby from './screens/lobby.js';
import achievements from './screens/achievements.js';
import relics from './screens/relics.js';

register('login', login); register('menu', menu); register('leaderboard', leaderboard);
register('settings', settings); register('play', play); register('talents', talents); register('levels', levels); register('heroes', heroes); register('inventory', inventory); register('lobby', lobby); register('achievements', achievements); register('relics', relics);
bus.on('nav', ({ to, params }) => show(to, params));
applyPrefs();   /* text size, effects and rarity letters from Settings */
applyUiPixel(); watchPixels();   /* whole pixels on the screens (core/pixel-ui.js) */

(async () => {
  /* index.html?lab: the effects lab, a match with no server and a panel to try every hero's attack and ultimate (js/game/fx-lab.js). */
  if (new URLSearchParams(location.search).has('lab')) {
    const lab = await import('./game/fx-lab.js');
    state.profile = { ...lab.LAB_PROFILE }; show('play', { stage: Number(new URLSearchParams(location.search).get('lab')) || 6, lab: true });
    return lab.startLab();
  }
  if (isConfigured) {
    const session = await currentSession();
    if (session) {
      const { profile } = await getProfile(session.user.id);
      if (profile) { state.profile = profile; return show('menu'); }
    }
  }
  show('login');
})();
