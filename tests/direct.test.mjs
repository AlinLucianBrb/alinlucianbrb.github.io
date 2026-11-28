/* Direct connections for co-op (js/net/direct.js): set up over the lobby's channel, the game's messages go direct, the
   channel is the fallback, and what comes over a direct link is checked. WebRTC is faked here. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { directTransport, readMessage, useDirect, MAX_BYTES } from '../js/net/direct.js';
import { createHost, createGuest } from '../js/net/lockstep.js';
import { createWorld, step } from '../js/engine/world.js';
import { hashWorld } from '../js/engine/hash.js';
import { tilesNearPath } from './helpers.mjs';

const settle = async (n = 6) => { for (let i = 0; i < n; i++) await new Promise(r => setTimeout(r, 0)); };

/* The lobby's channel: broadcast to everyone else, counting what goes through it. */
function relayBus() {
  const peers = [], sent = {};
  return {
    sent,
    peer(uid) {
      const h = {};
      const t = { uid, h, on: (ev, fn) => { (h[ev] ||= []).push(fn); }, members: () => ({}), close() {},
        send: (ev, p) => { sent[ev] = (sent[ev] || 0) + 1; const copy = JSON.parse(JSON.stringify(p)); for (const o of peers) if (o !== t) (o.h[ev] || []).forEach(f => f(copy)); } };
      peers.push(t); return t;
    }
  };
}
/* A fake RTCPeerConnection: an offer and its answer link two data channels; `fail` makes every connection fail. */
function fakeRtc({ fail = false } = {}) {
  const answerers = new Map(); let n = 0;
  class Chan {
    constructor() { this.readyState = 'connecting'; this.peer = null; }
    send(d) { if (this.readyState !== 'open') throw new Error('not open'); const to = this.peer; setTimeout(() => to.readyState === 'open' && to.onmessage && to.onmessage({ data: d }), 0); }
    close() { for (const c of [this, this.peer]) if (c && c.readyState !== 'closed') { c.readyState = 'closed'; c.onclose && c.onclose(); } }
  }
  return class PC {
    constructor() { this.connectionState = 'new'; this.dc = null; }
    createDataChannel() { return (this.dc = new Chan()); }
    async createOffer() { return { type: 'offer', sdp: 'o' + (++n) }; }
    async createAnswer() { return { type: 'answer', sdp: this.offerId }; }
    async setLocalDescription() { setTimeout(() => this.onicecandidate && this.onicecandidate({ candidate: { candidate: 'x' } }), 0); }
    async setRemoteDescription(d) {
      if (d.type === 'offer') { this.offerId = d.sdp; answerers.set(d.sdp, this); return; }
      if (fail) { this.connectionState = 'failed'; this.onconnectionstatechange && this.onconnectionstatechange(); return; }
      const other = answerers.get(d.sdp), b = new Chan(), a = this.dc;
      a.peer = b; b.peer = a; a.readyState = b.readyState = 'open';
      other.ondatachannel({ channel: b }); b.onopen && b.onopen(); a.onopen && a.onopen();
    }
    async addIceCandidate() {}
    close() { if (this.dc) this.dc.close(); }
  };
}
const SEATS = ['h', 'g1', 'g2'], noTimer = { every: () => 0, stop: () => {} };
function trio({ g2rtc } = {}) {
  const bus = relayBus(), rtc = fakeRtc();
  const host = directTransport(bus.peer('h'), { me: 'h', host: 'h', seats: SEATS, rtc, ...noTimer });
  const g1 = directTransport(bus.peer('g1'), { me: 'g1', host: 'h', seats: SEATS, rtc, ...noTimer });
  const g2 = directTransport(bus.peer('g2'), { me: 'g2', host: 'h', seats: SEATS, rtc: g2rtc === undefined ? rtc : g2rtc, ...noTimer });
  return { bus, host, g1, g2 };
}

test('the host links to each guest; turns and commands then go direct, not through the channel', async () => {
  const { bus, host, g1, g2 } = trio(); await settle();
  assert.equal(host.direct(), 2); assert.equal(g1.direct(), 1); assert.equal(g2.direct(), 1);
  const setup = { ...bus.sent };
  const got = [], cmds = [];
  g1.on('turn', m => got.push(['g1', m.upTo])); g2.on('turn', m => got.push(['g2', m.upTo])); host.on('cmd', m => cmds.push(m));
  host.send('turn', { from: 0, cmds: [], upTo: 7 });
  g1.send('cmd', { p: 2, cmd: { type: 'wave' } });   /* claims to be player 2 */
  await settle();
  assert.deepEqual(got.sort(), [['g1', 7], ['g2', 7]]);
  assert.deepEqual(cmds, [{ p: 1, cmd: { type: 'wave' } }], 'stamped with the sender\'s own seat');
  assert.deepEqual(bus.sent, setup, 'nothing more went through the channel');
  assert.ok((setup.rtc || 0) <= 12, 'setting up took a handful of messages: ' + setup.rtc);
});

test('a guest that cannot connect directly plays through the channel; the host then sends turns both ways', async () => {
  const { bus, host, g1, g2 } = trio({ g2rtc: null }); await settle();
  assert.equal(host.direct(), 1); assert.equal(g2.direct(), 0);
  const got = [], cmds = [];
  g2.on('turn', m => got.push(m.upTo)); host.on('cmd', m => cmds.push(m.p));
  host.send('turn', { from: 0, cmds: [], upTo: 3 });
  g2.send('cmd', { p: 2, cmd: { type: 'wave' } });
  await settle();
  assert.deepEqual(got, [3]); assert.deepEqual(cmds, [2]);
  assert.equal(bus.sent.turn, 1); assert.equal(bus.sent.cmd, 1);
  /* a relayed command for a seat the host has a direct link to is ignored: that player sends over the link */
  bus.peer('x').send('cmd', { p: 1, cmd: { type: 'wave' } }); await settle();
  assert.deepEqual(cmds, [2]);
});

test('when the direct connection fails, everything falls back to the channel', async () => {
  const bus = relayBus(), rtc = fakeRtc({ fail: true });
  const host = directTransport(bus.peer('h'), { me: 'h', host: 'h', seats: ['h', 'g1'], rtc, ...noTimer });
  const g1 = directTransport(bus.peer('g1'), { me: 'g1', host: 'h', seats: ['h', 'g1'], rtc, ...noTimer });
  await settle();
  assert.equal(host.direct(), 0);
  const got = []; g1.on('turn', m => got.push(m.upTo)); host.send('turn', { from: 0, cmds: [], upTo: 9 }); await settle();
  assert.deepEqual(got, [9]);
});

test('a guest that says hello before the host is listening tries again', async () => {
  const bus = relayBus(), rtc = fakeRtc(); let again = null;
  const g1 = directTransport(bus.peer('g1'), { me: 'g1', host: 'h', seats: ['h', 'g1'], rtc, every: fn => { again = fn; return 1; }, stop: () => {} });
  const host = directTransport(bus.peer('h'), { me: 'h', host: 'h', seats: ['h', 'g1'], rtc, ...noTimer });
  await settle(); assert.equal(host.direct(), 0, 'the first hello was missed');
  again(); await settle(); assert.equal(host.direct(), 1); assert.equal(g1.direct(), 1);
});

test('what comes over a direct link is checked: JSON, an allowed event, an object, not too big', () => {
  const ok = new Set(['cmd']);
  assert.deepEqual(readMessage(JSON.stringify({ ev: 'cmd', payload: { p: 1 } }), ok), { ev: 'cmd', payload: { p: 1 } });
  for (const bad of ['{nope', JSON.stringify({ ev: 'turn', payload: {} }), JSON.stringify({ ev: 'cmd', payload: [1] }), JSON.stringify({ ev: 'cmd' }), JSON.stringify(null), 42,
    JSON.stringify({ ev: 'cmd', payload: { x: 'a'.repeat(MAX_BYTES) } })]) assert.equal(readMessage(bad, ok), null, String(bad).slice(0, 40));
  /* and the host never takes a turn from a guest, nor a guest a command */
  const t = trio(); return settle().then(() => {
    const seen = []; t.host.on('turn', () => seen.push('host got a turn')); t.g2.on('cmd', () => seen.push('guest got a cmd'));
    t.g1.send('turn', { upTo: 1 }); return settle().then(() => assert.deepEqual(seen, [], 'the host takes no turns and a guest no commands, from anyone'));
  });
});

test('only private lobbies connect directly (a direct connection shows each player the other\'s IP address)', () => {
  const had = globalThis.RTCPeerConnection;
  globalThis.RTCPeerConnection = function () {};
  try {
    assert.equal(useDirect({ is_private: true }), true); assert.equal(useDirect({ is_private: false }), false); assert.equal(useDirect(null), false);
  } finally { globalThis.RTCPeerConnection = had; }
  assert.equal(useDirect({ is_private: true }), typeof had === 'function', 'and only where the browser has WebRTC');
});

test('a co-op match over direct links plays the same on both sides', async () => {
  const bus = relayBus(), rtc = fakeRtc(), seats = ['h', 'g'];
  const th = directTransport(bus.peer('h'), { me: 'h', host: 'h', seats, rtc, ...noTimer });
  const tg = directTransport(bus.peer('g'), { me: 'g', host: 'h', seats, rtc, ...noTimer });
  await settle();
  const players = [{ lineup: ['warrior'] }, { lineup: ['ranger'] }], hw = createWorld({ seed: 4, stage: 1, players }), gw = createWorld({ seed: 4, stage: 1, players });
  const host = createHost({ world: hw, transport: th, me: 0 }), guest = createGuest({ world: gw, transport: tg, me: 1 });
  const t = tilesNearPath(hw, 2);
  host.submit({ type: 'place', hero: 'warrior', cx: t[0][0], cy: t[0][1] });
  guest.submit({ type: 'place', hero: 'ranger', cx: t[1][0], cy: t[1][1] });
  await settle();
  host.submit({ type: 'wave' }); guest.submit({ type: 'wave' }); await settle();
  for (let k = 0; k < 8; k++) { for (let i = 0; i < 60; i++) step(hw); host.flush(true); await settle(2); let n = guest.allowed(); while (n-- > 0) { step(gw); guest.afterStep(); } }
  assert.equal(hw.heroes.length, 2, 'both placed'); assert.equal(gw.tick, hw.tick);
  assert.equal(hashWorld(gw), hashWorld(hw)); assert.equal(guest.desynced, false);
  assert.ok(!bus.sent.turn && !bus.sent.cmd, 'all of it went direct');
});
