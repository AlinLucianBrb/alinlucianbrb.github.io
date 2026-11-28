/* Direct connections for a co-op match: the players' browsers talk to each other (WebRTC data channels) instead of through
   Supabase Realtime, so a match costs the project only the handful of messages that set the connections up.
   The host is the hub: one connection to each guest. The game's messages go direct when that link is open and through the
   lobby's Realtime channel (the relay) otherwise, so a player whose network blocks direct connections still plays, as before.
   Only private lobbies (a password: friends) connect directly, because a direct connection shows each player the other's IP
   address; public lobbies always use the relay (useDirect).

   It is the transport js/net/lockstep.js expects ({ send, on }) wrapped around the relay (js/net/channel.js); presence
   (members, onMembers, onLeave, track) goes straight to the relay.
     relay      the lobby's channel
     me, host   my user id and the host's
     seats      every player's user id, in seat order (seat = the player index in the match)
     rtc        the RTCPeerConnection class (a fake one in tests)
   Setting up: a guest says 'rtc' hello (again every RETRY_MS until linked, at most TRIES times, since the host's game may not
   be listening yet); the host answers each hello with an offer, the guest with an answer, both pass their ICE candidates.

   Everything that arrives over a direct link is untrusted: it must be JSON, small enough, and one of the events that side
   may send (a guest: cmd, resend; the host: turn). A guest's command is stamped with that guest's own seat, so nobody can act
   for someone else. A message that breaks the rules is dropped. */
export const ICE = [{ urls: 'stun:stun.l.google.com:19302' }, { urls: 'stun:stun1.l.google.com:19302' }];
export const RETRY_MS = 2000, TRIES = 10;   /* the host's game can take a few seconds to load the match */
export const MAX_BYTES = 512 * 1024;   /* a resend of the whole log is the biggest message (a long match: well under this) */
const FROM_GUEST = new Set(['cmd', 'resend']), FROM_HOST = new Set(['turn']);

/* Only friends (a private lobby) connect directly. */
export const useDirect = lobby => !!(lobby && lobby.is_private) && typeof globalThis.RTCPeerConnection === 'function';

/* A message from a direct link, checked: { ev, payload } or null. */
export function readMessage(data, allowed) {
  if (typeof data !== 'string' || data.length > MAX_BYTES) return null;
  let m; try { m = JSON.parse(data); } catch (e) { return null; }
  if (!m || typeof m !== 'object' || typeof m.ev !== 'string' || !allowed.has(m.ev) || !m.payload || typeof m.payload !== 'object' || Array.isArray(m.payload)) return null;
  return m;
}

export function directTransport(relay, { me, host, seats, rtc = globalThis.RTCPeerConnection, retryMs = RETRY_MS, tries = TRIES, every = setInterval, stop = clearInterval }) {
  const isHost = me === host, handlers = {}, links = new Map();   /* links: peer uid -> { pc, dc } */
  let closed = false, timer = 0, hellos = 0;
  const early = [];
  const open = uid => { const l = links.get(uid); return !!(l && l.dc && l.dc.readyState === 'open'); };
  const deliver = (ev, payload) => { const fn = handlers[ev]; if (fn) fn(payload); };
  const signal = (to, data) => relay.send('rtc', { from: me, to, ...data });

  function link(uid) {
    const old = links.get(uid); if (old) try { old.pc.close(); } catch (e) { /* gone */ }
    const pc = new rtc({ iceServers: ICE }), l = { pc, dc: null, remote: false, ice: [] };   /* ice: candidates that came before the other side's description */
    links.set(uid, l);
    pc.onicecandidate = e => { if (e && e.candidate && !closed) signal(uid, { ice: e.candidate.toJSON ? e.candidate.toJSON() : e.candidate }); };
    pc.onconnectionstatechange = () => { if (pc.connectionState === 'failed') drop(uid, l); };
    return l;
  }
  function drop(uid, l) {
    if (links.get(uid) !== l) return;
    links.delete(uid); try { l.pc.close(); } catch (e) { /* gone */ }
    if (!isHost && !closed) startHello();   /* the guest tries again; meanwhile everything goes through the relay */
  }
  function wire(uid, l, dc) {
    l.dc = dc;
    const seat = seats.indexOf(uid);
    dc.onmessage = e => {
      const m = readMessage(e.data, isHost ? FROM_GUEST : FROM_HOST);
      if (!m) return;
      if (isHost) m.payload.p = seat;         /* a guest acts only as itself */
      deliver(m.ev, m.payload);
    };
    dc.onopen = () => { if (!isHost) { stop(timer); timer = 0; } };
    dc.onclose = () => drop(uid, l);
  }
  /* The host: a hello from a guest of this match gets a fresh connection and an offer. */
  async function offer(uid) {
    const l = link(uid);
    wire(uid, l, l.pc.createDataChannel('game', { ordered: true }));
    const o = await l.pc.createOffer();
    await l.pc.setLocalDescription(o);
    signal(uid, { sdp: { type: o.type, sdp: o.sdp } });
  }
  async function remote(l, sdp) {
    await l.pc.setRemoteDescription(sdp); l.remote = true;
    for (const c of l.ice.splice(0)) l.pc.addIceCandidate(c).catch(() => {});
  }
  const candidate = (l, c) => { if (!l) return; if (l.remote) l.pc.addIceCandidate(c).catch(() => {}); else l.ice.push(c); };
  /* The guest: the host's offer gets an answer. */
  async function answer(sdp) {
    const l = link(host);
    l.ice.push(...early.splice(0));   /* candidates that came before the offer */
    l.pc.ondatachannel = e => wire(host, l, e.channel);
    await remote(l, sdp);
    const a = await l.pc.createAnswer();
    await l.pc.setLocalDescription(a);
    signal(host, { sdp: { type: a.type, sdp: a.sdp } });
  }
  relay.on('rtc', m => {
    if (closed || !m || m.to !== me || typeof m.from !== 'string' || !seats.includes(m.from)) return;
    const fail = () => { const l = links.get(m.from); if (l) drop(m.from, l); };
    if (isHost) {
      if (m.hello) { if (!open(m.from)) offer(m.from).catch(fail); return; }
      const l = links.get(m.from); if (!l) return;
      if (m.sdp && m.sdp.type === 'answer') remote(l, m.sdp).catch(fail);
      else if (m.ice) candidate(l, m.ice);
      return;
    }
    if (m.from !== host) return;
    if (m.sdp && m.sdp.type === 'offer') answer(m.sdp).catch(fail);
    else if (m.ice) { if (!links.get(host)) early.push(m.ice); else candidate(links.get(host), m.ice); }
  });
  function startHello() {
    if (timer || closed) return;
    const hello = () => { if (open(host) || closed || hellos >= tries) { stop(timer); timer = 0; return; } hellos++; signal(host, { hello: true }); };
    hello(); timer = every(hello, retryMs);
  }
  if (!isHost && rtc) startHello();

  return {
    ready: relay.ready,
    /* The host ignores relayed commands for a seat it has a direct link to: those can only come over that link. */
    on(ev, fn) {
      if (isHost ? FROM_HOST.has(ev) : FROM_GUEST.has(ev)) return;   /* the host takes no turns, a guest no commands */
      handlers[ev] = fn; relay.on(ev, m => { if (isHost && FROM_GUEST.has(ev) && m && open(seats[m.p])) return; fn(m); });
    },
    send(ev, payload) {
      if (closed) return;
      const text = () => JSON.stringify({ ev, payload });
      if (isHost && FROM_HOST.has(ev)) {
        const guests = seats.filter(u => u !== me);
        let s = null;
        for (const u of guests) if (open(u)) links.get(u).dc.send(s ||= text());
        if (guests.some(u => !open(u))) relay.send(ev, payload);   /* someone is not linked: the relay too (a repeat is harmless) */
        return;
      }
      if (!isHost && FROM_GUEST.has(ev) && open(host)) { links.get(host).dc.send(text()); return; }   /* a command goes one way only */
      relay.send(ev, payload);
    },
    /* How many players are linked directly (for the co-op bar's tooltip and tests). */
    direct: () => [...links.keys()].filter(open).length,
    track: m => relay.track && relay.track(m),
    members: () => (relay.members ? relay.members() : {}),
    onMembers: fn => relay.onMembers && relay.onMembers(fn),
    onLeave: fn => relay.onLeave && relay.onLeave(fn),
    close() {
      if (closed) return; closed = true; stop(timer);
      for (const l of links.values()) try { l.pc.close(); } catch (e) { /* gone */ }
      links.clear();
      if (relay.close) relay.close();
    }
  };
}
