import { createClient } from 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.45.0/+esm';
import { SUPABASE_URL, SUPABASE_KEY, AUTH_DOMAIN } from '../config.js';
import { openChannel } from '../net/channel.js';
import { cleanMaterials } from '../content/crafting.js';

export const isConfigured = !SUPABASE_URL.startsWith('YOUR_');
const sb = isConfigured ? createClient(SUPABASE_URL, SUPABASE_KEY) : null;
/* Every call answers with an error, instead of crashing, when js/config.js has no Supabase details. */
const OFFLINE = { error: 'Not connected to the server (add your Supabase details in js/config.js).' };
const alias = username => username.toLowerCase() + '@' + AUTH_DOMAIN;

/* Defaults for columns an older database might not have yet. */
const fill = p => {
  p.talents = p.talents || []; p.levels_cleared = p.levels_cleared || 0; p.frontier_wave = p.frontier_wave || 0;
  p.lineup = p.lineup && p.lineup.length ? p.lineup : ['warrior', 'ranger', 'mage']; p.equipment = p.equipment || {};
  p.paths = p.paths && typeof p.paths === 'object' ? p.paths : {};
  p.materials = cleanMaterials(p.materials); p.endless_wave = p.endless_wave || 0; p.stones = p.stones | 0; p.title = p.title || null;
};

const USERNAME_PROBLEMS = {
  format: 'Username: 3–16 letters, numbers or underscores.',
  blocked: 'That username is not allowed. Please pick another.',
  lookalike: 'That username is too similar to an existing one.'
};

export async function signUp({ username, email, password, captchaToken }) {
  const { data: chk, error: e1 } = await sb.rpc('signup_check', { p_username: username, p_email: email });
  if (e1) return { error: 'Could not check availability. Did you run the latest SQL update?' };
  if (chk.username_problem) return { error: USERNAME_PROBLEMS[chk.username_problem] || 'That username is not allowed.' };
  if (chk.username_taken) return { error: 'That username is already taken.' };
  if (chk.email_taken) return { error: 'That email is already registered.' };
  const { data, error } = await sb.auth.signUp({ email: alias(username), password, options: { data: { username, contact_email: email }, captchaToken } });
  if (error) return { error: /database error/i.test(error.message) ? 'Could not create the account. Try a different username or email.' : error.message };
  if (!data.session) return { error: 'Account created, but Supabase is waiting for email confirmation. Turn off "Confirm email" (see README).' };
  return { userId: data.user.id };
}
export async function signIn(username, password, captchaToken) {
  const { data, error } = await sb.auth.signInWithPassword({ email: alias(username), password, options: { captchaToken } });
  if (error && /captcha/i.test(error.message)) return { error: 'CAPTCHA check failed. Please try again.' };
  return error ? { error: 'Wrong username or password.' } : { userId: data.user.id };
}
export const signOut = () => sb.auth.signOut();
export async function currentSession() { const { data } = await sb.auth.getSession(); return data.session; }
export async function getProfile(userId) {
  let { data, error } = await sb.from('profiles').select('id,username,level,xp,gold,best_wave,talents,levels_cleared,frontier_wave,lineup,equipment,paths,materials,endless_wave,stones,title').eq('id', userId).maybeSingle();
  if (error) { /* database not updated for achievements yet */
    ({ data, error } = await sb.from('profiles').select('id,username,level,xp,gold,best_wave,talents,levels_cleared,frontier_wave,lineup,equipment,paths,materials,endless_wave,stones').eq('id', userId).maybeSingle());
  }
  if (error) { /* database not updated for gems yet */
    ({ data, error } = await sb.from('profiles').select('id,username,level,xp,gold,best_wave,talents,levels_cleared,frontier_wave,lineup,equipment,paths,materials,endless_wave').eq('id', userId).maybeSingle());
  }
  if (error) { /* database not updated for endless yet */
    ({ data, error } = await sb.from('profiles').select('id,username,level,xp,gold,best_wave,talents,levels_cleared,frontier_wave,lineup,equipment,paths,materials').eq('id', userId).maybeSingle());
  }
  if (error) { /* database not updated for crafting yet */
    ({ data, error } = await sb.from('profiles').select('id,username,level,xp,gold,best_wave,talents,levels_cleared,frontier_wave,lineup,equipment,paths').eq('id', userId).maybeSingle());
  }
  if (error) { /* a much older database: fall back so login still works */
    ({ data, error } = await sb.from('profiles').select('id,username,level,xp,gold,best_wave').eq('id', userId).maybeSingle());
  }
  /* The account id is who the player is in co-op (lobby host, live channel) and whose saved run is whose. */
  if (data) { data.id = data.id || userId; fill(data); }
  return { profile: data, error: error && error.message };
}
export async function saveTalents(nodes) {
  if (!sb) return { profile: null, ...OFFLINE };
  const { data, error } = await sb.rpc('save_talents', { p_nodes: nodes });
  if (data) fill(data);
  return { profile: data, error: error && error.message };
}
/* lobby: a co-op lobby whose match has started (the run is then saved as a co-op run, in that mode's leaderboard). */
export async function startRun(stage, lobby = null) {
  if (!sb) return { id: null, ...OFFLINE };
  const { data, error } = await sb.rpc('start_run', lobby ? { p_stage: stage, p_lobby: lobby } : { p_stage: stage });
  return { id: data || null, error: error && error.message };
}
/* Returns { profile, drop, drops, error }: drops are the item types found at the end of the match (drop is the first, or null). */
/* summoned: the summoned bosses killed (sent only when there are some, so a database from before Dec 9 still takes the rest). */
export async function finishRun(runId, waves, kills, won, bosses = 0, summoned = 0) {
  if (!sb) return { profile: null, ...OFFLINE };
  const { data: res, error } = await sb.rpc('finish_run', { p_run: runId, p_waves: waves, p_kills: kills, p_won: won, p_bosses: bosses, ...(summoned > 0 ? { p_summoned: summoned } : {}) });
  const data = res && res.profile ? res.profile : res;   /* older databases return the profile itself */
  if (data) fill(data);
  if (res && 'drop' in res) return { profile: data, drop: res.drop || null, drops: res.drops || (res.drop ? [res.drop] : []), stones: res.stones | 0, rerolls: res.rerolls | 0, error: error && error.message };
  return { profile: data, error: error && error.message };
}
/* The player's items: [{ id, item_type, created_at }], newest first. */
export async function getItems() {
  if (!sb) return { items: [], ...OFFLINE };
  const { data, error } = await sb.from('player_items').select('id,item_type,rarity,bonuses,bonus_ranks,ilvl,created_at').order('created_at', { ascending: false });
  return { items: data || [], error: error && error.message };
}
export async function saveLoadout(lineup, equipment) {
  if (!sb) return { profile: null, ...OFFLINE };
  const { data, error } = await sb.rpc('save_loadout', { p_lineup: lineup, p_equipment: equipment });
  if (data) fill(data);
  return { profile: data, error: error && error.message };
}
/* Saves the evolution paths ({ heroId: formId }). */
export async function savePaths(paths) {
  if (!sb) return { profile: null, ...OFFLINE };
  const { data, error } = await sb.rpc('save_paths', { p_paths: paths });
  if (data) fill(data);
  return { profile: data, error: error && error.message };
}
/* Hoard (talent): rerolls one item a finished run dropped (once per run; the server checks and rolls it). Returns { item }. */
export async function rerollDrop(runId, itemId) {
  if (!sb) return { item: null, ...OFFLINE };
  const { data, error } = await sb.rpc('reroll_drop', { p_run: runId, p_item: itemId });
  return { item: data || null, error: error && error.message };
}
/* Sells one of the player's items for account gold (the server sets the price and refuses worn items). */
export async function sellItem(itemId) {
  if (!sb) return { profile: null, ...OFFLINE };
  const { data, error } = await sb.rpc('sell_item', { p_item: itemId });
  if (data) fill(data);
  return { profile: data, error: error && error.message };
}
/* Disenchanting and crafting: the server checks and rolls everything. disenchant: a list of item ids. */
const profileCall = async (fn, args) => {
  if (!sb) return { profile: null, ...OFFLINE };
  const { data, error } = await sb.rpc(fn, args);
  if (data) fill(data);
  return { profile: data, error: error && error.message };
};
export const disenchantItems = ids => profileCall('disenchant_items', { p_items: ids });
export const convertMaterial = (rarity, times = 1) => profileCall('convert_material', { p_rarity: rarity, p_times: times });
export async function craftItem(rarity, slot, kind) {
  if (!sb) return { profile: null, item: null, ...OFFLINE };
  const { data, error } = await sb.rpc('craft_item', { p_rarity: rarity, p_slot: slot, p_affinity: kind });
  if (data && data.profile) fill(data.profile);
  return { profile: data && data.profile, item: data && data.item, error: error && error.message };
}
/* ---- Gems (js/content/gems.js, sql/56-gems.sql). A gem row is { id, gem_type, stat, rarity, ilvl, item, socket }. ---- */
export async function getGems() {
  if (!sb) return { gems: [], ...OFFLINE };
  const { data, error } = await sb.from('player_gems').select('id,gem_type,stat,rarity,ilvl,item,socket,created_at').order('created_at', { ascending: false });
  return { gems: data || [], error: error && error.message };
}
export async function craftGem(family) {
  if (!sb) return { profile: null, gem: null, ...OFFLINE };
  const { data, error } = await sb.rpc('craft_gem', { p_family: family });
  if (data && data.profile) fill(data.profile);
  return { profile: data && data.profile, gem: data && data.gem, error: error && error.message };
}
export async function combineGems(ids) {
  if (!sb) return { gem: null, ...OFFLINE };
  const { data, error } = await sb.rpc('combine_gems', { p_gems: ids });
  return { gem: data && data.gem, error: error && error.message };
}
/* item null: take the gem out. Answers the gems whose place changed (one that sat in that socket goes back to the bag). */
export async function socketGem(gem, item, socket = 0) {
  if (!sb) return { gems: [], ...OFFLINE };
  const { data, error } = await sb.rpc('socket_gem', { p_gem: gem, p_item: item, p_socket: socket });
  return { gems: (data && data.gems) || [], error: error && error.message };
}
/* players: 1 for solo, 2 to 4 for co-op. */
export async function getLeaderboard(players = 1) {
  if (!sb) return { rows: [], ...OFFLINE };
  const { data, error } = await sb.rpc('get_leaderboard', { p_limit: 20, p_players: players });
  return { rows: data || [], error: error && error.message };
}

export async function getEndlessBoard(players = 1) {
  if (!sb) return { rows: [], ...OFFLINE };
  const { data, error } = await sb.rpc('get_endless_board', { p_limit: 20, p_players: players });
  return { rows: data || [], error: error && error.message };
}

/* ---- Co-op lobbies. Each answers { lobby, error }; a lobby is { id, name, host, is_private, stage, status, config,
   max_players, members: [{ user_id, username, level, slot }] }. ---- */
const lobbyCall = async (fn, args) => {
  if (!sb) return { lobby: null, ...OFFLINE };
  const { data, error } = await sb.rpc(fn, args);
  return { lobby: data || null, error: error && error.message };
};
export const createLobby = ({ isPrivate, password, stage }) => lobbyCall('create_lobby', { p_private: !!isPrivate, p_password: password || null, p_stage: stage });
export const joinLobby = (name, password) => lobbyCall('join_lobby', { p_name: name, p_password: password || null });
export const lobbyPing = id => lobbyCall('lobby_ping', { p_lobby: id });
export const setLobbyStage = (id, stage) => lobbyCall('set_lobby_stage', { p_lobby: id, p_stage: stage });
export const startLobby = (id, config) => lobbyCall('start_lobby', { p_lobby: id, p_config: config });
export async function leaveLobby(id) {
  if (!sb) return OFFLINE;
  const { error } = await sb.rpc('leave_lobby', { p_lobby: id });
  return { error: error && error.message };
}
/* Open lobbies with room: [{ name, host_name, players, max_players, is_private, stage }]. */
export async function listLobbies() {
  if (!sb) return { rows: [], ...OFFLINE };
  const { data, error } = await sb.rpc('list_lobbies');
  return { rows: data || [], error: error && error.message };
}
/* The lobby's live channel (Supabase Realtime): see js/net/channel.js. Null without a server. */
export const lobbyChannel = (id, key) => (sb ? openChannel(sb, 'lobby:' + id, key) : null);
/* ---- Achievements (js/content/achievements.js, sql/57-achievements.sql) ---- */
/* The player's counters ({ key: value }) and the ids of the achievements already claimed. */
export async function getAchievements() {
  if (!sb) return { counters: {}, claimed: [], ...OFFLINE };
  const [a, b] = await Promise.all([sb.from('player_progress').select('key,value'), sb.from('player_achievements').select('id')]);
  const error = a.error || b.error;
  return { counters: Object.fromEntries((a.data || []).map(r => [r.key, r.value])), claimed: (b.data || []).map(r => r.id), error: error && error.message };
}
export const claimAchievement = id => profileCall('claim_achievement', { p_id: id });
export const setTitle = title => profileCall('set_title', { p_title: title || null });
