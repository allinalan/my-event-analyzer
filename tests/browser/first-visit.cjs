'use strict';
const assert = require('assert'), { open, run } = require('./serve.cjs'), { yearOf, xlsx, asFile } = require('./made-files.cjs');
const press = (page, name) => page.getByRole('button', { name, exact: true }).click(), sees = (page, text) => page.getByText(text).first().waitFor();
const head = (page, text) => page.getByRole('heading', { level: 1, name: text }).waitFor();
const shot = (page, name) => process.env.SHOTS && page.screenshot({ path: `${process.env.SHOTS}/${name}.png`, fullPage: true });
const LEVEL = ['Elite', 'Key', 'Traditional'];

async function atAdd({ browser, site }, opts) { const page = await open(browser, site.url, opts); await press(page, 'Start my copy'); await head(page, 'Add your events'); return page; }
const drop = async (page, ...files) => page.getByLabel('Choose files').setInputFiles(await Promise.all(files.map(async ([events, exported], i) => asFile(`eventSales (${i}).xlsx`, await xlsx(page, events, exported)))));
/** Answers the question on screen by the size it shows: 25,000 and up is Elite, 8,000 and up is Key. */
async function tap(page) { const x = Number((await page.textContent('.question .sub')).match(/\$([\d,]+)/)[1].replace(',', '')); await press(page, LEVEL[x >= 25000 ? 0 : x >= 8000 ? 1 : 2]); }
const name = (page) => page.textContent('.question h1');
const fits = (page) => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth);

const checks = {};
for (const width of [1280, 375]) checks[`from two dropped files to a sorted season, ${width} wide`] = async (t) => {
  const page = await atAdd(t, { width }), at = async (what) => { assert.ok(await fits(page), what + ' fits'); assert.equal(await page.evaluate(() => scrollY), 0, what + ' opens at the top'); await shot(page, `${what}-${width}`); };
  await at('add'); await drop(page, [await yearOf(2026), '2026-12-30'], [await yearOf(2025, { grow: 0.9 }), '2026-12-30']);
  await sees(page, '38 events, Jan 6 to Dec 15'); assert.equal(await page.getByText('38 events, Jan 6 to Dec 15').count(), 2); await shot(page, `added-${width}`);
  await press(page, 'Sort my shows'); await head(page, 'What do you call your shows?'); await at('levels'); await press(page, 'Next');
  await sees(page, 'Show 1 of 10'); await sees(page, 'Your biggest show.'); await at('quiz');
  for (let i = 1; i <= 10; i++) { await sees(page, `Show ${i} of 10`); if (i === 2) await sees(page, 'One answer covers all 24 dates.'); assert.equal(await page.evaluate(() => scrollY), 0); await tap(page); }
  await head(page, 'We sorted the other 15 shows'); await at('review'); await sees(page, 'Learned from your 10 answers. Tap any level to change it.');
  const row = page.locator('.row').first(), who = await row.locator('.strong').textContent(); await row.getByRole('button', { name: 'Traditional' }).click(); assert.equal(await row.getByRole('button', { name: 'Traditional' }).getAttribute('aria-pressed'), 'true');
  await press(page, 'Looks right'); await head(page, 'All 76 events are sorted'); await at('sorted'); await sees(page, 'Service events');
  const kept = await page.evaluate(async () => { const { deviceStore } = await import('/src/store-device.js'); return (await deviceStore().open()).state; });
  assert.deepEqual([Object.values(kept.shows).filter((s) => s.by === 'you').length, Object.keys(kept.shows).length, kept.quiz], [11, 25, null]);
  assert.equal(kept.shows[Object.values(kept.events).filter((e) => e.name === who).map((e) => e.name.toLowerCase())[0]].level, 'l3'); assert.deepEqual(page.problems, []);
};
Object.assign(checks, {
  'a double-click answers one show, not two, and does not press what comes next': async (t) => {
    const page = await atAdd(t); await drop(page, [await yearOf(2026), '2026-12-30']); await press(page, 'Sort my shows'); await page.getByRole('button', { name: 'Next', exact: true }).dblclick(); await sees(page, 'Show 1 of 10'); await page.getByRole('button', { name: 'Elite', exact: true }).dblclick(); await sees(page, 'Show 2 of 10');
    await page.waitForTimeout(150); assert.equal(await page.getByText('Show 2 of 10').count(), 1); for (let i = 2; i <= 10; i++) { await sees(page, `Show ${i} of 10`); await tap(page); } await head(page, /We sorted the other/); await page.getByRole('button', { name: 'Looks right' }).dblclick(); await head(page, /events are sorted/); await page.waitForTimeout(150); await head(page, /events are sorted/);
  },
  'a double tap on a phone answers one show too': async ({ browser, site }) => {
    const context = await browser.newContext({ viewport: { width: 375, height: 800 }, hasTouch: true }), page = await atAdd({ browser, site }, { context }); await drop(page, [await yearOf(2026), '2026-12-30']); await press(page, 'Sort my shows'); await press(page, 'Next'); await sees(page, 'Show 1 of 10'); await page.waitForTimeout(300);
    const b = await page.getByRole('button', { name: 'Elite', exact: true }).boundingBox(), at = [b.x + b.width / 2, b.y + b.height / 2]; await page.touchscreen.tap(...at); await page.touchscreen.tap(...at); await sees(page, 'Show 2 of 10'); await page.waitForTimeout(150); assert.equal(await page.getByText('Show 2 of 10').count(), 1);
  },
  'two quick taps on a phone that does not count them still answer one show': async (t) => {
    const page = await atAdd(t); await drop(page, [await yearOf(2026), '2026-12-30']); await press(page, 'Sort my shows'); await press(page, 'Next'); await sees(page, 'Show 1 of 10'); await page.waitForTimeout(300);
    await page.evaluate(async () => { const tap = () => document.querySelector('.picks button').dispatchEvent(new PointerEvent('click', { detail: 1, pointerType: 'touch', bubbles: true, cancelable: true })); tap(); await new Promise((r) => setTimeout(r, 60)); tap(); }); await sees(page, 'Show 2 of 10'); await page.waitForTimeout(150); assert.equal(await page.getByText('Show 2 of 10').count(), 1);
  },
  'the last answer can be taken back from the review, and the browser\'s own Back is not a trap': async (t) => {
    const page = await atAdd(t); await drop(page, [await yearOf(2026), '2026-12-30']); await press(page, 'Sort my shows'); await press(page, 'Next'); let last; for (let i = 1; i <= 10; i++) { await sees(page, `Show ${i} of 10`); last = await name(page); await tap(page); }
    await head(page, /We sorted the other/); await press(page, 'Back'); await sees(page, 'Show 10 of 10'); assert.equal(await name(page), last); await press(page, 'Traditional'); await head(page, /We sorted the other/); await page.goBack(); await page.waitForTimeout(100); if (await page.getByText('Show 10 of 10').count()) await page.goBack(); await head(page, 'What do you call your shows?');
  },
  'levels changed in the review are kept when it asks five more': async (t) => {
    const page = await atAdd(t); await drop(page, [await yearOf(2026), '2026-12-30']); await press(page, 'Sort my shows'); await press(page, 'Next'); for (let i = 1; i <= 10; i++) { await sees(page, `Show ${i} of 10`); await tap(page); }
    await head(page, /We sorted the other/); const row = page.locator('.row').first(), who = await row.locator('.strong').textContent(); await row.getByRole('button', { name: 'Elite' }).click(); await press(page, 'Ask me 5 more'); const asked = []; for (let i = 11; i <= 15; i++) { await sees(page, `Show ${i} of 15`); asked.push(await name(page)); await press(page, 'Traditional'); } await head(page, /We sorted the other/); assert.ok(!asked.includes(who));
    await press(page, 'Looks right'); await head(page, /events are sorted/); const kept = await page.evaluate(async () => { const { deviceStore } = await import('/src/store-device.js'); return (await deviceStore().open()).state.shows; }); assert.deepEqual(kept[who.toLowerCase()], { level: 'l1', by: 'you' }); for (const a of asked) assert.deepEqual(kept[a.toLowerCase()], { level: 'l3', by: 'you' });
  },
  'a second question closes the first one, and the files after it are still read': async (t) => {
    const page = await atAdd(t), all = await yearOf(2026); await drop(page, [all, '2026-12-01']); await sees(page, '38 events'); await drop(page, [all.map((e) => ({ ...e, id: '9' + e.id })), '2026-12-30'], [await yearOf(2025), '2026-12-30']); await sees(page, 'Which division is this file?');
    await page.getByRole('button', { name: 'Remove 2026' }).click(); await sees(page, 'Take 2026 out?'); await sees(page, /Left out/); await sees(page, /Added 2025/); await press(page, 'Keep it'); assert.equal(await page.getByText('38 events').count(), 2); await press(page, 'Sort my shows'); await head(page, 'What do you call your shows?');
  },
  'the years are right whatever way the browser writes dates': async ({ browser, site }) => {
    const context = await browser.newContext(); await context.addInitScript(() => { Date.prototype.toLocaleDateString = () => '30/12/26'; }); const page = await open(browser, site.url, { context }); await press(page, 'Start my copy'); await head(page, 'Add your events'); assert.doesNotMatch(await page.textContent('main'), /NaN|30\/12/); await sees(page, String(new Date().getFullYear() - 1));
  },
  'a wrong file says what it is not, and leaves the others alone': async (t) => {
    const page = await atAdd(t); await drop(page, [await yearOf(2026), '2026-12-30']); await sees(page, '38 events');
    await page.getByLabel('Choose files').setInputFiles([asFile('photo.xlsx', Buffer.from('not a sheet')), asFile('other.xlsx', await page.evaluate(async () => Array.from(new Uint8Array(await (await writeXlsxFile([{ sheet: 'a', data: [[{ value: 'Rep', type: String }]] }]).toBlob()).arrayBuffer()))).then((b) => Buffer.from(b)))]);
    await page.waitForFunction(() => document.querySelectorAll('.note.warn').length === 2); await sees(page, /photo\.xlsx/); await sees(page, /This isn't the Event Sales file/); await sees(page, '38 events'); assert.deepEqual(page.problems, []);
  },
  'a newer file without six of the events keeps them until told': async (t) => {
    const page = await atAdd(t), all = await yearOf(2026); await drop(page, [all, '2026-12-01']); await sees(page, '38 events'); await drop(page, [all.slice(0, 8).concat(all.slice(14)), '2026-12-30']);
    await sees(page, "6 events from your last file aren't in this one. We kept them."); await sees(page, '38 events'); await press(page, 'Take them out'); await sees(page, '32 events');
  },
  'a file from another division asks which one, and leaving it out changes nothing': async (t) => {
    const page = await atAdd(t), all = await yearOf(2026); await drop(page, [all, '2026-12-01']); await sees(page, '38 events'); const other = all.map((e) => ({ ...e, id: '9' + e.id }));
    await drop(page, [other, '2026-12-30']); await sees(page, 'Which division is this file?'); await sees(page, '38 events'); await press(page, 'Leave this file out'); await sees(page, '38 events'); await sees(page, /Left out/);
    await drop(page, [other, '2026-12-30']); await press(page, 'The same one as before'); await sees(page, '76 events');
  },
  'an older download asks before it replaces newer numbers': async (t) => {
    const page = await atAdd(t), all = await yearOf(2026); await drop(page, [all, '2026-12-30']); await sees(page, '38 events'); await drop(page, [all, '2026-10-03']); await sees(page, 'This file is older'); await sees(page, /Oct 3/); await press(page, "Keep what's here"); await sees(page, /Left out/);
  },
  'Remove beside a year asks first': async (t) => {
    const page = await atAdd(t); await drop(page, [await yearOf(2026), '2026-12-30'], [await yearOf(2025), '2026-12-30']); await page.getByRole('button', { name: 'Remove 2025' }).click();
    await sees(page, 'Take 2025 out?'); await press(page, 'Keep it'); assert.equal(await page.getByText('38 events').count(), 2); await page.getByRole('button', { name: 'Remove 2025' }).click(); await press(page, 'Take it out'); await page.waitForFunction(() => document.body.textContent.match(/38 events/g).length === 1);
  },
  'Not a show offers five kinds and does not count as an answer': async (t) => {
    const page = await atAdd(t); await drop(page, [await yearOf(2026), '2026-12-30']); await press(page, 'Sort my shows'); await press(page, 'Next'); const first = await name(page);
    await press(page, 'Not a show'); for (const k of ['Service event', 'Industry event', 'Realtor', 'Mall', 'Something else']) await page.getByRole('button', { name: k, exact: true }).waitFor(); await press(page, 'Mall'); await sees(page, 'Show 1 of 10'); assert.notEqual(await name(page), first);
    await press(page, 'Back'); assert.equal(await name(page), first); await press(page, 'Not sure, skip it'); assert.notEqual(await name(page), first); await sees(page, 'Show 1 of 10');
  },
  'closing the tab in the middle comes back to the same show': async (t) => {
    const page = await atAdd(t); await drop(page, [await yearOf(2026), '2026-12-30']); await press(page, 'Sort my shows'); await press(page, 'Next'); for (let i = 0; i < 4; i++) await tap(page); await sees(page, 'Show 5 of 10'); const at = await name(page);
    await sees(page, 'Saved on this computer'); const again = await open(t.browser, t.site.url, { context: page.context() }); await page.close(); await sees(again, 'Show 5 of 10'); assert.equal(await name(again), at);
  },
  'the logo in the middle of the first quiz is not a dead end': async (t) => {
    const page = await atAdd(t); await drop(page, [await yearOf(2026), '2026-12-30']); await press(page, 'Sort my shows'); await press(page, 'Next'); await tap(page); await sees(page, 'Show 2 of 10'); await page.getByRole('link', { name: 'Event Analyzer' }).click(); await sees(page, 'You stopped in the middle of sorting'); assert.equal(await page.getByRole('button', { name: 'Leave it' }).count(), 0); await press(page, 'Keep going'); await sees(page, 'Show 2 of 10');
  },
  'the whole quiz by keyboard': async (t) => {
    const page = await atAdd(t); await drop(page, [await yearOf(2026), '2026-12-30']); await press(page, 'Sort my shows'); await press(page, 'Next');
    for (let i = 1; i <= 10; i++) { await sees(page, `Show ${i} of 10`); await page.waitForFunction(() => document.activeElement?.tagName === 'H1'); await page.keyboard.press('Tab'); assert.equal(await page.evaluate(() => document.activeElement.textContent), 'Elite'); await page.keyboard.press('Enter'); } await head(page, /We sorted the other/);
  },
  'level names: a blank or a repeat is refused, sets fill in, levels can be added and removed': async (t) => {
    const page = await atAdd(t); await drop(page, [await yearOf(2026), '2026-12-30']); await press(page, 'Sort my shows'); await press(page, 'Add a level'); await press(page, 'Next'); await sees(page, 'Give every level a name, or remove it.');
    await page.getByLabel('Name for level 3').fill('Key'); await press(page, 'Next'); await sees(page, 'Two levels have the same name.'); await page.getByRole('button', { name: 'Top Crown, Crown, Key, Local' }).click(); await press(page, 'Next'); await sees(page, 'Show 1 of 15'); await page.getByRole('button', { name: 'Top Crown', exact: true }).waitFor();
  },
  'only service events: nothing to ask, straight to sorted': async (t) => {
    const [{ ev }] = [await import('../made-up.js')], page = await atAdd(t); await drop(page, [[ev('1', 'Sharpening Service Event', '2026-02-02', 100), ev('2', 'Service Day', '2026-03-02', 200)], '2026-12-30']); await press(page, 'Sort my shows'); await head(page, 'All 2 events are sorted'); assert.deepEqual(page.problems, []);
  },
  'files dropped on the page are read too': async (t) => {
    const page = await atAdd(t), bytes = await xlsx(page, await yearOf(2026), '2026-12-30');
    await page.evaluate((b) => { const d = new DataTransfer(); d.items.add(new File([new Uint8Array(b)], 'eventSales.xlsx')); document.querySelector('main').dispatchEvent(new DragEvent('drop', { dataTransfer: d, bubbles: true, cancelable: true })); }, [...bytes]); await sees(page, '38 events');
  },
});
run('first visit', checks);
