'use strict';
const assert = require('assert'), fs = require('fs'), { open, run, lands } = require('./serve.cjs'), { yearOf, backup, xlsx, asFile } = require('./made-files.cjs');
const press = (page, name) => page.getByRole('button', { name, exact: true }).click(), sees = (page, text) => page.getByText(text).first().waitFor(), gone = (page, text) => page.waitForFunction((t) => !document.body.textContent.includes(t), text);
const head = (page, text) => page.getByRole('heading', { level: 1, name: text }).waitFor(), go = (page, to) => page.evaluate((t) => { location.hash = t; }, to);
/** Past the start page: the five tabs are there. */
const inside = (page) => page.locator('.main-nav').waitFor();
/** The Overview's headline for a season, whatever it says about it. */
const review = (page, y) => head(page, new RegExp(`^${y} (is (up|down|even)|finished) |in ${y}$`));
const shot = (page, name) => process.env.SHOTS && page.screenshot({ path: `${process.env.SHOTS}/${name}.png`, fullPage: true });
const drop = async (page, events, exported) => page.getByLabel('Choose files').setInputFiles([asFile('eventSales.xlsx', await xlsx(page, events, exported))]);

async function opened({ browser, site }, { at = 'rules', width, change } = {}) {
  const page = await open(browser, null, { width }); await page.clock.setFixedTime(new Date('2027-06-20T12:00:00Z')); await page.goto(site.url);
  await page.getByLabel('Open a backup file').setInputFiles(await backup([[await yearOf(2025, { grow: 0.9 }), '2026-01-04'], [await yearOf(2026), '2027-01-04']], change)); await inside(page); await go(page, at); return page;
}
const kept = (page) => page.evaluate(async () => { const { deviceStore } = await import('/src/store-device.js'); return (await deviceStore().open()).state; });
/** { 'cedar falls craft expo': 'l3' … } for the shows with a word in their name, once the page has saved. */
const levels = async (page, word) => { await sees(page, 'Saved on this computer'); return page.evaluate(async (word) => { const { deviceStore } = await import('/src/store-device.js'), { levelOf } = await import('/src/shows.js'); const s = (await deviceStore().open()).state; return Object.fromEntries(Object.keys(s.shows).filter((k) => k.includes(word)).map((k) => [k, levelOf(s, k).level])); }, word); };
const rule = async (page, word, to) => { await page.getByLabel('If the name has').fill(word); await page.getByLabel('it is').selectOption({ label: to }); await press(page, 'Add rule'); };

const newYear = async () => [...(await yearOf(2027, { n: 20, grow: 1.02 })).filter((e) => e.month < 5), (await import('../made-up.js')).ev('991', 'Brand New Boat Show', '2027-02-02', 45000), (await import('../made-up.js')).ev('992', 'Tiny Bake Sale', '2027-02-03', 200)];

run('rules', {
  'a rule moves the guessed ones, never your own picks, and taking it off puts them back': async (t) => {
    const page = await opened(t), before = await levels(page, 'expo'), mine = Object.entries((await kept(page)).shows).filter(([k, s]) => k.includes('expo') && s.by === 'you').map(([k]) => k); assert.ok(mine.length > 0 && mine.length < Object.keys(before).length);
    await page.getByLabel('If the name has').fill('expo'); await sees(page, /Matches 8 shows/); await shot(page, 'rules-1280'); await rule(page, 'expo', 'Key'); await sees(page, '“expo” in the name');
    for (const [k, l] of Object.entries(await levels(page, 'expo'))) assert.equal(l, mine.includes(k) ? before[k] : 'l2', k);
    await page.getByRole('button', { name: 'Remove the rule for expo' }).click(); await gone(page, '“expo” in the name'); assert.deepEqual(await levels(page, 'expo'), before); assert.deepEqual(page.problems, []);
  },
  'a rule can say it is not a show': async (t) => {
    const page = await opened(t); for (const label of ['Elite', 'Key', 'Traditional', 'Service event', 'Industry event', 'Realtor', 'Mall', 'Something else']) assert.equal(await page.getByLabel('it is').locator('option', { hasText: label }).count(), 1, label);
    await rule(page, 'riverside craft', 'Mall'); await go(page, 'shows/2026'); await head(page, 'Events'); await page.getByLabel('Find a show').fill('riverside craft'); assert.match(await page.locator('.li', { hasText: 'Riverside Craft' }).textContent(), /Mall/); await press(page, 'Malls'); assert.equal(await page.locator('.li').count(), 1);
  },
  'adding a rule comes before the list, and the newest rule is on top of it': async (t) => {
    const page = await opened(t, { width: 375 }), card = page.locator('.names'); await page.getByLabel('If the name has').fill('zebra'); await press(page, 'Add rule'); await sees(page, '\u201czebra\u201d in the name');
    const y = async (l) => (await l.boundingBox()).y, first = card.locator('.row:not(.add)').first(); assert.ok(await y(card.getByRole('button', { name: 'Add rule' })) < await y(first)); assert.match(await first.textContent(), /zebra/);
    await card.getByRole('button', { name: /^Show \d+ more$/ }).click(); assert.equal(await card.getByRole('button', { name: /^Remove the rule for/ }).count(), (await kept(page)).rules.length);
  },
  'a rule with no word is not added': async (t) => { const page = await opened(t), n = (await kept(page)).rules.length; await press(page, 'Add rule'); await sees(page, 'Type a word first.'); assert.equal((await kept(page)).rules.length, n); },
  'renaming a tier: every screen says the new name': async (t) => {
    const page = await opened(t), name = page.getByLabel('Name for tier 1'); await name.fill('Top Crown'); await name.press('Enter'); await go(page, 'season/2026'); await sees(page, 'Top Crown'); await go(page, 'shows/2026'); await head(page, 'Events'); assert.equal(await page.locator('.li .badge', { hasText: 'Top Crown' }).count(), 3); assert.equal(await page.getByText('Elite').count(), 0);
    await go(page, 'rules'); await name.fill('Key'); await name.press('Enter'); await sees(page, 'You already have a tier called Key.'); await name.fill(''); await name.press('Enter'); assert.equal(await name.inputValue(), 'Top Crown');
  },
  'a new tier moves nothing until they ask for a few questions': async (t) => {
    const page = await opened(t), before = await levels(page, ''); await press(page, 'Add a tier'); await page.getByLabel('Name for the new tier').fill('Weekly'); await press(page, 'Add it'); await sees(page, 'Nothing is in Weekly yet.'); assert.deepEqual(await levels(page, ''), before);
    await press(page, 'Ask me a few'); await sees(page, 'Show 1 of 5'); await page.getByRole('button', { name: 'Weekly', exact: true }).waitFor();
  },
  'removing a tier asks, and its shows go to the one below': async (t) => {
    const page = await opened(t); await page.getByRole('button', { name: 'Remove Elite' }).click(); await sees(page, 'Remove Elite?'); await sees(page, 'Its 3 shows become Key.'); await press(page, 'Keep it'); assert.equal(await page.getByLabel('Name for tier 1').inputValue(), 'Elite');
    await page.getByRole('button', { name: 'Remove Elite' }).click(); await press(page, 'Remove it'); await page.waitForFunction(() => document.querySelector('[aria-label="Name for tier 1"]').value === 'Key'); assert.equal(Object.values(await levels(page, 'home show')).filter((l) => l === 'l1').length, 0);
  },
  'a show can be moved, taken out, found again and brought back': async (t) => {
    const page = await opened(t), row = page.locator('.row', { hasText: 'Elm Grove Home Show' }); await row.getByRole('button', { name: 'Not a show' }).click(); await lands(async () => (await levels(page, 'elm grove home'))['elm grove home show'], 'other');
    await row.getByRole('button', { name: 'Elite' }).click(); await lands(async () => (await levels(page, 'elm grove home'))['elm grove home show'], 'l1'); await sees(page, 'You picked it');
    await page.getByLabel('Find a show').fill('sharpening'); const service = page.locator('.row', { hasText: 'Sharpening Service Event' }); await service.getByText('Rule: “service” in the name').waitFor(); await service.getByRole('button', { name: 'Traditional' }).click(); await lands(async () => (await levels(page, 'sharpening'))['sharpening service event'], 'l3');
  },
  'undo last upload puts the season back': async (t) => {
    const page = await opened(t, { at: 'season/2026' }), total = () => page.textContent('.total'), was = await total(); await go(page, 'add'); await drop(page, await yearOf(2026, { grow: 2 }), '2027-02-01'); await sees(page, /brought up to date/); await go(page, 'season/2026'); await review(page, 2026); assert.notEqual(await total(), was);
    await go(page, 'seasons'); await press(page, 'Undo last upload'); await sees(page, 'Undo your last upload?'); await press(page, 'Undo it'); await gone(page, 'Undo last upload'); await go(page, 'season/2026'); await review(page, 2026); assert.equal(await total(), was);
  },
  'a new year: most of it sorts itself, a few are asked, and closing in the middle loses nothing': async (t) => {
    const page = await opened(t, { at: 'add' }); await drop(page, await newYear(), '2027-06-15'); await sees(page, /Added 2027/); await press(page, 'Sort my shows'); await head(page, '2027 is in'); await shot(page, 'newyear-1280');
    const asked = await page.locator('.ask-row').count(), said = await page.textContent('.lead'); assert.ok(asked >= 1 && asked <= 5, `${asked} asked`); const [, a, b] = said.match(/It sorted (\d+) of (\d+) for you/); assert.equal(b - a, asked); await sees(page, 'Brand New Boat Show'); await sees(page, /About the size of your Elite shows/);
    await sees(page, 'Saved on this computer'); const again = await open(t.browser, null, { context: page.context() }); await again.clock.setFixedTime(new Date('2027-06-21T12:00:00Z')); await again.goto(t.site.url); await head(again, '2027 is in'); await page.close();
    await again.locator('.ask-row', { hasText: 'Brand New Boat Show' }).getByRole('button', { name: 'Key' }).click(); await press(again, 'See my 2027 season'); await review(again, 2027); const l = await levels(again, ''); assert.equal(l['brand new boat show'], 'l2'); assert.equal(l['tiny bake sale'], 'l3'); assert.deepEqual(again.problems, []);
    await go(again, 'add'); await drop(again, await newYear(), '2027-06-20'); await sees(again, /brought up to date/); await press(again, 'Sort my shows'); await head(again, '2027 is in'); await sees(again, /Nothing to ask/); assert.equal(await again.locator('.ask-row').count(), 0);
  },
  'Excel: a real file with a sheet a season, that opens again with the same total': async (t) => {
    const page = await opened(t, { at: 'seasons' }), [file] = await Promise.all([page.waitForEvent('download'), press(page, 'Download to Excel')]); assert.equal(file.suggestedFilename(), 'My Event Analyzer.xlsx');
    const back = await page.evaluate(async (b) => (await readXlsxFile(new File([new Uint8Array(b)], 'a.xlsx'))).map((s) => [s.sheet, s.data.at(-1)[5]]), [...fs.readFileSync(await file.path())]);
    assert.deepEqual(back.map((b) => b[0]), ['2026', '2025', 'Tiers']); await go(page, 'season/2026'); await review(page, 2026); assert.equal(await page.textContent('.total'), '$' + Math.round(back[0][1]).toLocaleString('en-US')); assert.deepEqual(page.problems, []);
  },
  'taking off a rule that sorted something: the menu stays, and one tap sorts what is left over': async (t) => {
    const page = await opened(t); await page.getByRole('button', { name: 'Remove the rule for service' }).click(); await sees(page, '1 show has no tier yet'); await page.getByRole('link', { name: 'Events', exact: true }).waitFor();
    await press(page, 'Sort it'); await head(page, '2026 is in'); await press(page, 'See my 2026 season'); await review(page, 2026); assert.equal(await page.getByText('no tier yet').count(), 0); assert.equal((await levels(page, 'sharpening'))['sharpening service event'], 'l3');
  },
  'leaving five more questions halfway: every screen offers the way back, or to drop it': async (t) => {
    const page = await opened(t, { at: 'sorted' }); await press(page, 'Ask me 5 more'); await sees(page, 'Show 1 of 5'); await press(page, 'Key'); await sees(page, 'Show 2 of 5'); await go(page, 'season/2026'); await sees(page, 'You stopped in the middle of sorting'); await press(page, 'Keep going'); await sees(page, 'Show 2 of 5');
    await sees(page, 'Saved on this computer'); await page.reload(); await sees(page, 'Show 2 of 5'); await go(page, 'seasons'); await press(page, 'Leave it'); await page.waitForFunction(() => !document.body.textContent.includes('You stopped')); await lands(async () => (await kept(page)).quiz, null);
  },
  'on a phone: nothing scrolls sideways, every button is big enough': async (t) => {
    const page = await opened(t, { width: 375 }), fits = async (at) => { assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true, at); const small = await page.$$eval('button, a[href], select, input', (all) => all.filter((b) => b.offsetParent && !b.closest('p, footer, .pick') && (b.closest('tr.li, tr.tap') ?? b).getBoundingClientRect().height < 43.5).map((b) => b.outerHTML.slice(0, 90))); assert.deepEqual(small, [], at); };
    await head(page, 'Files & settings'); await shot(page, 'p-rules-375'); await fits('rules'); await go(page, 'add'); await drop(page, await newYear(), '2027-06-15'); await press(page, 'Sort my shows'); await head(page, '2027 is in'); await shot(page, 'p-newyear-375'); await fits('new');
  },
});
