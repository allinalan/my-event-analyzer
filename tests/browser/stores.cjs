'use strict';
// The two places a coordinator's seasons can live, each in a real browser.
const assert = require('assert'), { open, run } = require('./serve.cjs'), { fakeGoogle } = require('./fake-google.cjs');
const say = (page, fn, arg) => page.evaluate(fn, arg);

/** A page with window.drive ready and a helper that tells what a call threw. */
async function drive({ browser, site }, g = fakeGoogle(), context) {
  context = context || await browser.newContext(); await g.into(context);
  const page = await open(browser, site.url, { context });
  await say(page, async () => {
    const { driveStore } = await import('/src/store-drive.js'), { emptyState } = await import('/src/state.js');
    window.drive = driveStore({ clientId: 'test-id' }); window.empty = emptyState(); await drive.ready();
    window.trying = (p) => p.then((v) => ({ ok: v }), (e) => ({ threw: e.constructor.name, say: e.say }));
  });
  return { page, g, context };
}

run('stores', {
  'Drive: nothing there yet, then one file with our name, then it opens again': async (t) => {
    const { page, g } = await drive(t);
    const r = await say(page, async () => { await drive.signIn(); const first = await drive.open(); const m = await drive.write({ ...empty, rate: 40 }, null); await drive.write({ ...empty, rate: 41 }, m); return { first, again: (await drive.open()).state.rate }; });
    assert.deepEqual(r, { first: null, again: 41 }); assert.deepEqual(g.live().map((f) => [f.name, f.mimeType]), [['My Event Analyzer.json', 'application/json']]);
    assert.deepEqual(g.asked, ['https://www.googleapis.com/auth/drive.file']);
  },
  'Drive: without a sign-in, and after the pass runs out, it asks for a tap': async (t) => {
    const { page, g } = await drive(t); assert.equal((await say(page, () => trying(drive.open()))).threw, 'NeedsTap');
    await say(page, () => drive.signIn()); g.expire(); assert.equal((await say(page, () => trying(drive.write(empty, null)))).threw, 'NeedsTap'); assert.equal(g.live().length, 0);
  },
  'Drive: another device wrote in between': async (t) => {
    const a = await drive(t), b = await drive(t, a.g);
    await say(a.page, async () => { await drive.signIn(); window.m = await drive.write(empty, null); });
    const r = await say(b.page, async () => { await drive.signIn(); const o = await drive.open(); await drive.write({ ...empty, rate: 50 }, o.mark); return trying(drive.write(empty, null)); });
    assert.equal(r.threw, 'ChangedElsewhere', 'a second first save does not make a second file');
    assert.equal((await say(a.page, () => trying(drive.write(empty, m)))).threw, 'ChangedElsewhere'); assert.equal(JSON.parse(a.g.live()[0].text).rate, 50); assert.equal(a.g.live().length, 1);
  },
  'Drive: the file was deleted by hand, so the next save makes a new one': async (t) => {
    const { page, g } = await drive(t); await say(page, async () => { await drive.signIn(); window.m = await drive.write(empty, null); });
    g.live()[0].trashed = true; await say(page, () => drive.write({ ...empty, rate: 12 }, m)); assert.deepEqual(g.live().map((f) => JSON.parse(f.text).rate), [12]);
  },
  'Drive: no internet, and a full Drive, both in plain words': async (t) => {
    const { page, g } = await drive(t); await say(page, () => drive.signIn());
    g.down = true; assert.equal((await say(page, () => trying(drive.open()))).threw, 'Offline'); g.down = false;
    g.full = true; assert.match((await say(page, () => trying(drive.write(empty, null)))).say, /Google Drive is full/);
  },
  'Drive: sign-in closed, blocked, refused or left unticked': async (t) => {
    const { page, g } = await drive(t);
    for (const [next, about] of [[{ type: 'popup_closed' }, /closed/], [{ type: 'popup_failed_to_open' }, /blocked/], [{ error: 'access_denied' }, /didn't say yes/], [{ access_token: 'x', expires_in: 9, scope: 'openid' }, /tick/]]) {
      g.next = next; const r = await say(page, () => trying(drive.signIn())); assert.match(r.say, about); assert.doesNotMatch(r.say, /error|popup_|access_denied/i);
    }
  },
  'Drive: a damaged file is refused, not replaced': async (t) => {
    const { page, g } = await drive(t); await say(page, async () => { await drive.signIn(); await drive.write(empty, null); }); g.live()[0].text = '{"app":"my-event-analyzer","events":5}';
    assert.match((await say(page, () => trying(drive.open()))).say, /damaged/);
  },
  'Drive: the pass is kept in no storage and no address': async (t) => {
    const { page, context } = await drive(t); await say(page, async () => { await drive.signIn(); await drive.write(empty, null); });
    const kept = await say(page, async () => JSON.stringify([{ ...localStorage }, { ...sessionStorage }, document.cookie, location.href, await Promise.all((await indexedDB.databases()).map((d) => d.name))]));
    assert.doesNotMatch(kept + JSON.stringify(await context.cookies()), /secret-pass/);
  },
  'This computer: keeps it across a reload, and notices another tab': async ({ browser, site }) => {
    const page = await open(browser, site.url), get = () => say(page, async () => { const { deviceStore } = await import('/src/store-device.js'); return (await deviceStore().open())?.state.rate ?? null; });
    assert.equal(await get(), null);
    const r = await say(page, async () => {
      const { deviceStore } = await import('/src/store-device.js'), { emptyState } = await import('/src/state.js'), a = deviceStore(), b = deviceStore();
      const m = await a.write({ ...emptyState(), rate: 20 }, null); const m2 = await b.write({ ...emptyState(), rate: 21 }, m); const due = await a.backupDue(); await a.backedUp();
      return { due, after: await a.backupDue(), clash: await a.write(emptyState(), m).catch((e) => [e.constructor.name, e.mark === m2]) };
    });
    assert.deepEqual(r, { due: true, after: false, clash: ['ChangedElsewhere', true] }); await page.reload(); assert.equal(await get(), 21);
  },
  'Held changes: each tab holds its own, newest first, and letting go of one leaves the other': async ({ browser, site }) => {
    const page = await open(browser, site.url);
    assert.deepEqual(await say(page, async () => {
      const { heldCopy } = await import('/src/store-device.js'), { emptyState } = await import('/src/state.js'), at = (rate) => ({ ...emptyState(), rate }), a = heldCopy(), b = heldCopy(), wait = () => new Promise((r) => setTimeout(r, 5)), names = async () => (await a.list()).map((h) => [h.state.rate, h.mark, h.kind]);
      await a.put(at(11), 1, 'drive'); await wait(); await b.put(at(22), 2, 'device'); const both = await names(); await b.clear(); const one = await names(); await heldCopy().drop((await a.list())[0]);
      return [both, one, await names()];
    }), [[[22, 2, 'device'], [11, 1, 'drive']], [[11, 1, 'drive']], []]);
  },
  'Held changes: a damaged one is stepped over and left where it is, and an older page\'s opens': async ({ browser, site }) => {
    const page = await open(browser, site.url);
    assert.deepEqual(await say(page, async () => {
      const { heldCopy } = await import('/src/store-device.js'), { emptyState } = await import('/src/state.js'), a = heldCopy(), b = heldCopy(), { divisions, ...old } = { ...emptyState(), rate: 33 };
      await a.put(old, 1, 'device'); await b.put({ events: 5 }, 2, 'device'); const got = (await a.list()).map((h) => [h.state.rate, h.state.divisions.length]);
      const db = await new Promise((ok) => { const r = indexedDB.open('my-event-analyzer', 1); r.onsuccess = () => ok(r.result); }), kept = await new Promise((ok) => { const r = db.transaction('kept').objectStore('kept').getAllKeys(); r.onsuccess = () => ok(r.result.length); }); db.close(); return [got, kept];
    }), [[[33, 1]], 2]);
  },
});
