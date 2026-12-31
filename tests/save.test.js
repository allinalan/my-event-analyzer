import test from 'node:test';
import assert from 'node:assert/strict';
import { makeSaver, openSaved, NeedsTap, ChangedElsewhere, Offline } from '../src/save.js';

/** A place to save that can be told to fail, and a browser's held copy. Both keep a log of what happened, in order. */
function made({ there = null, mark = null } = {}) {
  const log = [], statuses = [];
  const store = {
    kind: 'drive', state: there, mark, fail: null, gate: null,
    async open() { if (store.fail) throw store.fail; return store.state && { state: store.state, mark: store.mark }; },
    async write(state, m) {
      log.push('send ' + state.n); await store.gate;
      if (store.fail) throw store.fail;
      if (m !== store.mark) throw new ChangedElsewhere(store.mark);
      store.state = state; log.push('kept ' + state.n); return (store.mark = (store.mark ?? 0) + 1);
    },
  };
  const held = { now: null, async put(state, m, kind) { held.now = { state, mark: m, kind }; log.push('hold ' + state.n); }, async list() { return held.now ? [held.now] : []; }, async drop() { held.now = null; }, async clear() { held.now = null; log.push('let go'); } };
  const saver = (m = store.mark) => makeSaver({ store, held, mark: m, onStatus: (s) => statuses.push(s) });
  return { store, held, log, statuses, saver };
}

test('a change is held before it is sent, and let go only after the store has it', async () => {
  const { saver, log, statuses } = made(); await saver().save({ n: 1 });
  assert.deepEqual(log, ['hold 1', 'send 1', 'kept 1', 'let go']); assert.deepEqual(statuses, ['saving', 'saved']);
});

test('fast changes: one write at a time, the last one wins', async () => {
  const { saver, log, store, held } = made(), s = saver(); let open; store.gate = new Promise((r) => (open = r));
  const all = [1, 2, 3, 4].map((n) => s.save({ n })); await new Promise((r) => setTimeout(r, 5)); open(); await Promise.all(all);
  assert.deepEqual(log.filter((l) => /send|kept/.test(l)), ['send 4', 'kept 4']); assert.equal(held.now, null);
});

test('a change made during a write is sent after it, held with the new mark', async () => {
  const { saver, log, store, held } = made(), s = saver(); let open; store.gate = new Promise((r) => (open = r));
  const a = s.save({ n: 1 }); await new Promise((r) => setTimeout(r, 5)); const b = s.save({ n: 2 }); await new Promise((r) => setTimeout(r, 5));
  assert.deepEqual(log, ['hold 1', 'send 1', 'hold 2']); const marks = []; const put = held.put; held.put = async (...x) => { marks.push(x[1]); return put(...x); };
  open(); await Promise.all([a, b]); assert.equal(store.state.n, 2); assert.deepEqual(marks, [1]); assert.equal(held.now, null);
});

test("Google's pass ran out: it asks for a tap, and saves the held change after it", async () => {
  const { saver, store, statuses, held } = made(), s = saver(); store.fail = new NeedsTap(); await s.save({ n: 1 });
  assert.equal(statuses.at(-1), 'tap'); assert.equal(held.now.state.n, 1); store.fail = null; await s.retry(); assert.equal(store.state.n, 1); assert.equal(statuses.at(-1), 'saved'); assert.equal(held.now, null);
});

test('no internet: the held copy stays and the next change tries again', async () => {
  const { saver, store, statuses, held } = made(), s = saver(); store.fail = new Offline(); await s.save({ n: 1 });
  assert.equal(statuses.at(-1), 'offline'); assert.equal(held.now.state.n, 1); store.fail = null; await s.save({ n: 2 }); assert.equal(store.state.n, 2); assert.equal(statuses.at(-1), 'saved');
});

test('changed on another device: it asks, and nothing is written until answered', async () => {
  const { saver, store, statuses, held } = made({ there: { n: 'theirs' }, mark: 9 }), s = saver(8); await s.save({ n: 1 });
  assert.equal(statuses.at(-1), 'asks'); await s.save({ n: 2 }); assert.equal(store.state.n, 'theirs'); assert.equal(held.now.state.n, 2); assert.equal(statuses.at(-1), 'asks');
  assert.equal((await s.resolve('mine')).n, 2); assert.equal(store.state.n, 2); assert.equal(statuses.at(-1), 'saved');
});

test('open that one: takes theirs and drops the held copy, but only once theirs has arrived', async () => {
  const { saver, store, statuses, held } = made({ there: { n: 'theirs' }, mark: 9 }), s = saver(8); await s.save({ n: 1 });
  store.fail = new Offline(); assert.equal(await s.resolve('theirs'), null); assert.equal(held.now.state.n, 1); assert.equal(statuses.at(-1), 'offline');
  await s.retry(); assert.equal(statuses.at(-1), 'asks', 'still has to be answered');
  store.fail = null; assert.equal((await s.resolve('theirs')).n, 'theirs'); assert.equal(held.now, null); assert.equal(statuses.at(-1), 'saved');
  await s.save({ n: 3 }); assert.equal(store.state.n, 3, 'goes on from theirs');
});

test('a browser that cannot hold a copy still saves', async () => {
  const { store, saver, held, statuses } = made(); held.put = async () => { throw new Error('private window'); }; held.clear = held.put;
  await saver().save({ n: 1 }); assert.equal(store.state.n, 1); assert.equal(statuses.at(-1), 'saved');
});

test('opening offers what was held from last time and never applies it in silence', async () => {
  const { store, held } = made({ there: { n: 1 }, mark: 5 }); held.now = { state: { n: 2 }, mark: 5, kind: 'drive' };
  assert.deepEqual(await openSaved({ store, held }), { state: { n: 1 }, mark: 5, left: { state: { n: 2 }, mark: 5, kind: 'drive' } }); assert.ok(held.now);
});

test('held but already saved: nothing to offer', async () => {
  const { store, held } = made({ there: { n: 1 }, mark: 5 }); held.now = { state: { n: 1 }, mark: 4, kind: 'drive' };
  assert.equal((await openSaved({ store, held })).left, null); assert.equal(held.now, null);
});

test("someone else's held change is never offered: another place, or another person's Drive", async () => {
  const { store, held } = made({ there: { n: 1 }, mark: { id: 'mine', rev: 5 } });
  for (const now of [{ state: { n: 2 }, mark: 5, kind: 'device' }, { state: { n: 2 }, mark: { id: 'theirs', rev: 1 }, kind: 'drive', who: 'someone else' }]) { held.now = now; assert.equal((await openSaved({ store, held })).left, null); assert.equal(held.now, now); }
});

test('nothing saved yet: opens empty, still offers a first save that never got there', async () => {
  const { store, held } = made(); assert.deepEqual(await openSaved({ store, held }), { state: null, mark: null, left: null });
  held.now = { state: { n: 2 }, mark: null, kind: 'drive' }; assert.equal((await openSaved({ store, held })).left.state.n, 2);
});

test("a change held under one Google account is offered to that account only, even its very first one", async () => {
  const mine = { state: { n: 1 }, mark: null, kind: 'drive', who: 'a' }, held = { async list() { return [mine]; }, async drop() {} }, at = (who, there = null) => openSaved({ store: { kind: 'drive', who, open: async () => there }, held });
  assert.equal((await at('b')).left, null); assert.equal((await at('a')).left, mine);
  const old = { ...mine, mark: { id: 'gone', rev: 1 } }; held.list = async () => [old]; assert.equal((await at('a', { state: { n: 0 }, mark: { id: 'new', rev: 1 } })).left, old, 'its file was deleted by hand');
});
test('a held change says whose it is', async () => {
  const seen = [], store = { kind: 'drive', who: 'a', async write() { throw new NeedsTap(); } }, held = { async put(...x) { seen.push(x); }, async clear() {} };
  await makeSaver({ store, held }).save({ n: 1 }); assert.deepEqual(seen, [[{ n: 1 }, null, 'drive', 'a']]);
});
