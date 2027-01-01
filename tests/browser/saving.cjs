'use strict';
const assert = require('assert'), { open, run, lands } = require('./serve.cjs'), { fakeGoogle } = require('./fake-google.cjs'), { yearOf, backup } = require('./made-files.cjs');
const press = (page, name) => page.getByRole('button', { name, exact: true }).click();
const sees = (page, text) => page.getByText(text).first().waitFor({ timeout: 4000 });
const rate = (g) => JSON.parse(g.live()[0].text).rate;
const made = async (r) => backup([[await yearOf(2026), '2026-12-30']], (s) => ({ ...s, rate: r }));
const pick = async (page, file) => page.getByLabel('Open a backup file').first().setInputFiles(file);

async function start({ browser, site }, g = fakeGoogle(), opts) { const context = await browser.newContext(); await g.into(context, opts); return { g, context, page: await open(browser, site.url, { context }) }; }
/** Signed in with a backup of rate 30 already saved in Drive. */
/** Past the start page: the five tabs are there. */
const inside = (page) => page.locator('.main-nav').waitFor();
async function signedIn(t, g) { const s = await start(t, g); await pick(s.page, await made(30)); await press(s.page, 'Start my copy'); await inside(s.page); await sees(s.page, 'Saved to your Google Drive'); return s; }
const files = (page) => page.evaluate(() => { location.hash = 'seasons'; });
const change = async (page, r) => { await files(page); await pick(page, await made(r)); await press(page, 'Use the backup'); };

run('saving', {
  "Google's pass runs out and they pick another account: nothing goes there, and the first one still works": async (t) => {
    const { g, page } = await signedIn(t); g.expire(); await change(page, 31); g.account = 'work'; await press(page, 'Save to Google Drive'); await sees(page, /different Google account/); assert.deepEqual(g.live().map((f) => [f.owner, JSON.parse(f.text).rate]), [['me', 30]]);
    g.account = 'me'; await press(page, 'Save to Google Drive'); await sees(page, 'Saved to your Google Drive'); assert.deepEqual(g.live().map((f) => [f.owner, JSON.parse(f.text).rate]), [['me', 31]]); assert.deepEqual(page.problems, []);
  },
  "someone else's first save that never got there is not offered to the next person": async (t) => {
    const g = fakeGoogle(), a = await start(t, g); await pick(a.page, await made(30)); g.full = true; await press(a.page, 'Start my copy'); await sees(a.page, /Google Drive is full/); await a.page.close(); g.full = false;
    g.account = 'other'; const b = await open(t.browser, t.site.url, { context: a.context }); await press(b, 'Start my copy'); await sees(b, 'Add your events'); assert.equal(await b.getByText('You have changes from last time').count(), 0); await b.close();
    g.account = 'me'; const c = await open(t.browser, t.site.url, { context: a.context }); await press(c, 'Start my copy'); await sees(c, 'You have changes from last time');
  },
  'a damaged file in Drive: it says what to do, and that works': async (t) => {
    const { g, page } = await signedIn(t); await page.reload(); g.live()[0].text = '{"app":"my-event-analyzer","events":5}'; await press(page, 'Open my seasons'); await sees(page, /delete "My Event Analyzer.json" in your Google Drive/); assert.equal(g.live().length, 1);
    g.live()[0].trashed = true; await pick(page, await made(33)); await press(page, 'Start my copy'); await inside(page); await sees(page, 'Saved to your Google Drive'); assert.equal(rate(g), 33);
  },
  'the browser drops its own storage for a moment: the next save still lands': async (t) => {
    const context = await t.browser.newContext(); await context.addInitScript(() => { const open = IDBFactory.prototype.open; window.dbs = []; IDBFactory.prototype.open = function (...a) { const r = open.apply(this, a); r.addEventListener('success', () => dbs.push(r.result)); return r; }; });
    await fakeGoogle().into(context, { clientId: '' }); const page = await open(t.browser, t.site.url, { context }); await pick(page, await made(30)); await sees(page, 'Saved on this computer');
    await page.evaluate(() => dbs.forEach((d) => d.close())); await change(page, 44); await sees(page, 'Saved on this computer'); await page.waitForFunction(() => !/Not saved yet|Saving/.test(document.body.textContent)); await page.reload(); await inside(page);
    assert.equal(await page.evaluate(async () => { const { deviceStore } = await import('/src/store-device.js'); return (await deviceStore().open()).state.rate; }), 44);
  },
  'first save makes one file; a reload finds it again': async (t) => {
    const { g, page } = await signedIn(t); assert.equal(g.live().length, 1); assert.equal(rate(g), 30);
    await page.reload(); await press(page, 'Open my seasons'); await inside(page); await sees(page, '2026'); assert.equal(g.live().length, 1); assert.deepEqual(page.problems, []);
  },
  'a new person lands on adding a file, and nothing is saved before there is something to save': async (t) => {
    const { g, page } = await start(t); await press(page, 'Start my copy'); await sees(page, 'Add your events'); assert.equal(g.live().length, 0);
  },
  "Google's pass runs out, and one tap saves what was changed": async (t) => {
    const { g, page } = await signedIn(t); g.expire(); await change(page, 31); await press(page, 'Save to Google Drive'); await sees(page, 'Saved to your Google Drive'); assert.equal(rate(g), 31); assert.equal(g.live().length, 1);
  },
  "Google's pass runs out and the tab is closed: the next visit offers the changes": async (t) => {
    const { g, page, context } = await signedIn(t); g.expire(); await change(page, 31); await page.getByRole('button', { name: 'Save to Google Drive' }).waitFor(); await page.close();
    const again = await open(t.browser, t.site.url, { context }); await press(again, 'Open my seasons'); await sees(again, 'You have changes from last time'); assert.equal(rate(g), 30);
    await press(again, 'Save them'); await lands(() => rate(g), 31); await sees(again, 'Saved to your Google Drive'); assert.equal(await again.getByText('You have changes from last time').count(), 0);
    await again.reload(); await press(again, 'Open my seasons'); await inside(again); assert.equal(await again.getByText('You have changes from last time').count(), 0);
  },
  'no internet: it says so, and saves by itself when it is back': async (t) => {
    const { g, page } = await signedIn(t); g.down = true; await change(page, 32); await sees(page, 'Not saved yet'); g.down = false; await page.evaluate(() => dispatchEvent(new Event('online'))); await sees(page, 'Saved to your Google Drive'); assert.equal(rate(g), 32);
  },
  'two devices: the second is asked which copy to keep': async (t) => {
    const a = await signedIn(t), b = await start(t, a.g), c = await start(t, a.g);
    for (const x of [b, c]) { await press(x.page, 'Open my seasons'); await inside(x.page); }
    await change(a.page, 40); await sees(a.page, 'Saved to your Google Drive'); await a.page.waitForTimeout(100); assert.equal(rate(a.g), 40);
    await change(b.page, 50); await sees(b.page, 'This was changed on another device'); assert.equal(rate(a.g), 40); await press(b.page, 'Open that one'); await sees(b.page, 'Saved to your Google Drive'); assert.equal(rate(a.g), 40);
    await change(c.page, 60); await sees(c.page, 'This was changed on another device'); await press(c.page, 'Keep this one'); await sees(c.page, 'Saved to your Google Drive'); assert.equal(rate(a.g), 60);
  },
  'the Google window is closed or blocked: a sentence, and the button is still there': async (t) => {
    const { g, page } = await start(t);
    for (const [type, about] of [['popup_closed', /window was closed/], ['popup_failed_to_open', /Allow pop-ups/]]) { g.next = { type }; await press(page, 'Start my copy'); await sees(page, about); }
    await press(page, 'Start my copy'); await sees(page, 'Add your events');
  },
  'this computer only: opens by itself next time, and the backup button is lit until it is used': async (t) => {
    const { page } = await start(t); await pick(page, await made(30)); await press(page, 'Keep it on this computer'); await sees(page, 'Saved on this computer'); await page.getByRole('link', { name: 'Keep a backup' }).click();
    await sees(page, 'This lives on this computer only. Browsers can clear it, so keep the backup file.'); const b = page.getByRole('button', { name: 'Save my backup file' });
    assert.match(await b.getAttribute('class'), /primary/); const [d] = await Promise.all([page.waitForEvent('download'), b.click()]); assert.match(d.suggestedFilename(), /^My Event Analyzer backup \d{4}-\d\d-\d\d\.json$/);
    await page.waitForFunction(() => ![...document.querySelectorAll('button.primary')].some((x) => /backup/.test(x.textContent))); assert.equal(await page.getByRole('link', { name: 'Keep a backup' }).count(), 0); await page.reload(); await inside(page); assert.deepEqual(page.problems, []);
  },
  'from this computer to Google Drive, with everything in it': async (t) => {
    const { g, page } = await start(t); await press(page, 'Keep it on this computer'); await sees(page, 'Add your events'); await pick(page, await made(33)); await inside(page); await files(page); await sees(page, 'Kept on this computer'); assert.equal(g.live().length, 0);
    await press(page, 'Keep it in Google Drive instead'); await sees(page, 'Saved to your Google Drive'); assert.equal(rate(g), 33); await page.reload(); await press(page, 'Open my seasons'); await inside(page); await files(page); await sees(page, 'My Event Analyzer, in your Google Drive'); assert.deepEqual(page.problems, []);
  },
  'without a Google setup there is one way in: this computer': async (t) => {
    const { page } = await start(t, fakeGoogle(), { clientId: '' }); assert.equal(await page.getByText(/Google/).count(), 0); await press(page, 'Start my copy'); await sees(page, 'Add your events');
  },
  'a file that is not a backup is refused in plain words': async (t) => {
    const { page } = await start(t); await pick(page, { name: 'notes.json', mimeType: 'application/json', buffer: Buffer.from('{"a":1}') }); await sees(page, /isn't a My Event Analyzer file/); assert.deepEqual(page.problems, []);
  },
});
