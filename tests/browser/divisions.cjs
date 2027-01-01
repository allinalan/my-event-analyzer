'use strict';
// A coordinator with more than one division: every file finds its own, again and again, and nothing touches the others.
const assert = require('assert'), fs = require('fs'), { open, run, lands } = require('./serve.cjs'), { yearOf, xlsx, asFile, backup } = require('./made-files.cjs');
const press = (page, name) => page.getByRole('button', { name, exact: true }).click(), sees = (page, text) => page.getByText(text).first().waitFor(), head = (page, text) => page.getByRole('heading', { level: 1, name: text }).waitFor(), go = (page, to) => page.evaluate((t) => { location.hash = t; }, to);
/** Past the start page: the five tabs are there. */
const inside = (page) => page.locator('.main-nav').waitFor();
const shot = (page, name) => process.env.SHOTS && page.screenshot({ path: `${process.env.SHOTS}/${name}.png`, fullPage: true });
const money = (n) => '$' + Math.round(n).toLocaleString('en-US'), sum = (l) => l.reduce((t, e) => t + e.sales.total, 0);
const NAMES = ['North', 'Lakes', 'Valley', 'Coast', 'Hills', 'River', 'Prairie'];
/** A year of one of them: its own event numbers, its own towns, its own size. */
const yearIn = async (i, year, more) => (await yearOf(year, { grow: (1 - i * 0.1) * (year === 2025 ? 0.9 : 1), ...more })).map((e) => ({ ...e, id: `${i + 1}${e.id}`, name: i ? `${NAMES[i]} ${e.name}` : e.name }));
const give = async (page, events, saved = '2027-01-05', name = 'eventSales.xlsx') => page.getByLabel('Choose files').setInputFiles([asFile(name, await xlsx(page, events, saved))]);
const kept = (page) => page.evaluate(async () => { const { deviceStore } = await import('/src/store-device.js'); return (await deviceStore().open()).state; });
const start = async ({ browser, site }, { width = 1280, day = '2027-01-10' } = {}) => { const page = await open(browser, null, { width }); await page.clock.setFixedTime(new Date(day + 'T12:00:00Z')); await page.goto(site.url); await press(page, 'Start my copy'); await head(page, 'Add your events'); return page; };
/** The first one is added, then each other one is given a name when it is asked about. */
async function filled(t, n, o) {
  const page = await start(t, o); await give(page, await yearIn(0, 2026)); await sees(page, '38 events');
  for (let i = 1; i < n; i++) { await give(page, await yearIn(i, 2026)); await sees(page, 'Which division is this file?'); await press(page, '+ A new division'); if (i === 1) { await page.getByLabel('The one already here is called').fill('North'); await page.getByLabel('This new one is called').fill(NAMES[1]); } else await page.getByLabel('What is it called?').fill(NAMES[i]); await press(page, 'Add it'); await sees(page, new RegExp(`Added 2026 to ${NAMES[i]}: 38 new events`)); }
  await sees(page, 'Saved on this computer'); return page;
}
/** The same, sorted and with last year too, without going through every screen. */
async function opened(t, n, at = 'season/2026', o = {}) {
  const page = await open(t.browser, null, { width: o.width }); await page.clock.setFixedTime(new Date('2027-01-10T12:00:00Z')); await page.goto(t.site.url); const all = []; for (let i = 1; i < n; i++) all.push([i, await yearIn(i, 2025), await yearIn(i, 2026)]);
  const { file } = await import('../made-up.js'), file0 = await backup([[await yearIn(0, 2025), '2026-01-04'], [await yearIn(0, 2026), '2027-01-05']], (s, S) => { s = S.nameDivision(s, 'd1', 'North'); for (const [i, was, now] of all) { s = S.addDivision(s, NAMES[i]); if (i !== o.without) s = S.addFile(s, file(was, '2026-01-04'), `d${i + 1}`).state; s = S.addFile(s, file(now, '2027-01-05'), `d${i + 1}`).state; } return s; });
  const state = JSON.parse(file0.buffer), { newYear } = await import('../../src/quiz.js'); await page.getByLabel('Open a backup file').setInputFiles(asFile('b.json', Buffer.from(JSON.stringify({ ...newYear(state, 2026).state, undo: null })))); await inside(page); await go(page, at); return page;
}
const totalOf = async (n, year = 2026) => { let t = 0; for (let i = 0; i < n; i++) t += sum(await yearIn(i, year)); return t; };

run('divisions', {
  'seven divisions go in one after another, and a second round changes nothing': async (t) => {
    const page = await filled(t, 7), first = await kept(page); assert.deepEqual(first.divisions.map((d) => d.name), NAMES); assert.equal(Object.keys(first.events).length, 7 * 38);
    for (const i of [3, 0, 6, 1, 5, 2, 4]) { await give(page, await yearIn(i, 2026)); await sees(page, new RegExp(`Added 2026 to ${NAMES[i]}: 0 new events`)); assert.equal(await page.getByText('Which division is this file?').count(), 0, NAMES[i]); }
    await lands(async () => (({ events, divisions }) => ({ events, divisions }))(await kept(page)), { events: first.events, divisions: first.divisions }); await shot(page, 'seven-files-1280'); assert.deepEqual(page.problems, []);
  },
  'an update for one division brings that one up to date and leaves the other alone': async (t) => {
    const page = await filled(t, 2), before = await kept(page), of = (s, two) => Object.fromEntries(Object.entries(s.events).filter(([k]) => k.startsWith('2') === two)); await give(page, await yearIn(1, 2026, { grow: 1.5 }), '2027-01-09'); await sees(page, /Added 2026 to Lakes: 0 new events, 38 brought up to date\. Your other division wasn't touched\./);
    await sees(page, 'Saved on this computer'); const after = await kept(page), sold = (o) => Object.values(o).reduce((s, e) => s + e.sales.total, 0); assert.deepEqual(of(after, false), of(before, false)); assert.ok(sold(of(after, true)) > sold(of(before, true)));
  },
  'names: both are needed, two can\'t be the same, and leaving the file out changes nothing': async (t) => {
    const page = await start(t); await give(page, await yearIn(0, 2026)); await sees(page, '38 events'); await sees(page, 'Saved on this computer'); const before = await kept(page); await give(page, await yearIn(1, 2026)); await press(page, '+ A new division'); await press(page, 'Add it'); await sees(page, 'Give both of them a name.');
    await page.getByLabel('The one already here is called').fill('Lakes'); await page.getByLabel('This new one is called').fill('lakes '); await press(page, 'Add it'); await sees(page, 'Give them two different names.'); await shot(page, 'which-1280'); await press(page, 'Back'); await press(page, 'Leave this file out'); await sees(page, 'Left out. Nothing here changed.'); assert.deepEqual(await kept(page), before); assert.equal(before.v, 1);
  },
  'one file with two divisions in it is sent back, not guessed at': async (t) => {
    const page = await filled(t, 2), before = await kept(page); await give(page, [...await yearIn(0, 2026), ...await yearIn(1, 2026)]); await sees(page, 'This file has events from North and Lakes. Pick one division in VectorConnect, then export it again.'); assert.deepEqual(await kept(page), before);
  },
  'undo right after a new division takes only that file out': async (t) => {
    const page = await opened(t, 2, 'add'); await give(page, await yearIn(2, 2026)); await press(page, '+ A new division'); await page.getByLabel('What is it called?').fill('Valley'); await press(page, 'Add it'); await sees(page, /Added 2026 to Valley/); await go(page, 'seasons'); await inside(page); await press(page, 'Undo last upload'); await sees(page, /Valley 2026 goes back/); await press(page, 'Undo it');
    await lands(async () => Object.keys((await kept(page)).events).length, 4 * 38); for (const at of ['season/2026', 'shows/2026', 'campaigns/2026', 'report/2026', 'add', 'rules', 'seasons']) { await go(page, at); await page.locator('main h1').waitFor(); await page.waitForTimeout(60); assert.doesNotMatch(await page.textContent('main'), /NaN|undefined|Infinity/, at); } assert.deepEqual(page.problems, []);
  },
  'all of them together, or one tap for one: every screen follows': async (t) => {
    const page = await opened(t, 7); assert.equal(await page.textContent('.total'), money(await totalOf(7))); assert.equal(await page.locator('button.dv').count(), 7); await shot(page, 'seven-1280'); await page.locator('button.dv', { hasText: 'Hills' }).click();
    const hills = await yearIn(4, 2026); await page.waitForFunction((t) => document.querySelector('.total').textContent === t, money(sum(hills))); await go(page, 'shows/2026'); await head(page, 'Events'); for (const name of await page.locator('.li .c-name a').allTextContents()) assert.match(name, /^Hills /); await go(page, 'campaigns/2026'); await head(page, 'Campaigns'); assert.match(await page.locator('.mrow.sum').first().textContent(), new RegExp(money(sum(hills)).replace('$', '\\$')));
    await go(page, 'report/2026'); await page.locator('.paper').getByText('Hills', { exact: true }).first().waitFor(); await press(page, 'All 7'); await page.locator('.paper').getByRole('heading', { name: 'Divisions' }).waitFor(); assert.equal(((await page.pdf({ preferCSSPageSize: true })).toString('latin1').match(/\/Type\s*\/Page[^s]/g) || []).length, 1); assert.deepEqual(page.problems, []);
  },
  'Back from one division goes to all of them, and a filter that does not fit is dropped': async (t) => {
    const page = await opened(t, 3, 'season/2026', { without: 2 }), chip = (n) => page.getByRole('group', { name: 'Division' }).getByRole('button', { name: n, exact: true }); await page.locator('button.dv', { hasText: 'Valley' }).click(); await page.waitForFunction(() => !document.querySelector('button.dv')); assert.equal(await chip('Valley').getAttribute('aria-pressed'), 'true');
    await page.goBack(); await page.locator('button.dv').first().waitFor(); assert.equal(await chip('All 3').getAttribute('aria-pressed'), 'true'); await go(page, 'shows/2026'); await press(page, `Grew ${await page.getByRole('button', { name: /^Grew/ }).locator('.n').textContent()}`); await page.getByRole('columnheader', { name: 'Change' }).getByRole('button').click(); await chip('Valley').click(); await page.waitForFunction(() => document.querySelectorAll('.li').length === 15); assert.equal(await page.getByText('None this season.').count(), 0);
  },
  'leaving the page with files still waiting says they were not added': async (t) => {
    const page = await opened(t, 2, 'add'), before = await kept(page); await page.getByLabel('Choose files').setInputFiles([asFile('a.xlsx', await xlsx(page, await yearIn(2, 2026), '2027-01-05')), asFile('b.xlsx', await xlsx(page, await yearIn(3, 2026), '2027-01-05'))]); await sees(page, 'Which division is this file?'); await go(page, 'season/2026');
    await sees(page, "2 files weren't added, because this page was left before the question was answered."); await page.waitForTimeout(200); assert.equal(await page.getByText('Which division is this file?').count(), 0); assert.deepEqual((await kept(page)).events, before.events);
  },
  'a file with every division in it says what is wrong before it asks': async (t) => {
    const page = await start(t); await give(page, await yearIn(0, 2026)); await sees(page, '38 events'); const all = []; for (const i of [0, 1, 2]) all.push(...await yearIn(i, 2026)); await give(page, all); await sees(page, 'It has 38 of the events already here, and 76 others.'); await sees(page, 'If you left Division empty in VectorConnect'); await press(page, '+ A new division'); await page.waitForFunction(() => /already here/.test(document.activeElement?.closest('label')?.textContent ?? ''), null, { timeout: 4000 }); await press(page, 'Leave this file out'); await sees(page, /Left out/);
  },
  'an unsaved change an older version of the page left behind opens, and is saved': async (t) => {
    const page = await opened(t, 1, 'seasons'); await sees(page, 'Saved on this computer');
    await page.evaluate(async () => { const db = await new Promise((ok) => { const r = indexedDB.open('my-event-analyzer', 1); r.onsuccess = () => ok(r.result); }), t = db.transaction('kept', 'readwrite'), k = t.objectStore('kept'); k.get('state').onsuccess = (e) => { const { divisions, ...old } = JSON.parse(e.target.result.text); k.put({ state: { ...old, rate: 41 }, mark: e.target.result.mark, kind: 'device', at: Date.now() }, 'held:old'); }; await new Promise((ok) => { t.oncomplete = ok; }); db.close(); });
    await page.reload(); await sees(page, 'You have changes from last time'); await press(page, 'Save them'); await inside(page); await lands(async () => (await kept(page)).rate, 41); assert.equal((await kept(page)).divisions.length, 1); await page.reload(); await inside(page); assert.equal(await page.getByText('You have changes from last time').count(), 0); assert.deepEqual(page.problems, []);
  },
  'a division without last year is in the total and out of the comparison, and it says so': async (t) => {
    const page = await opened(t, 3, 'season/2026', { without: 2 }); await sees(page, 'Valley has no 2025 file yet.'); assert.equal(await page.textContent('.total'), money(await totalOf(3))); await sees(page, `Compared: ${money(await totalOf(2))} against ${money(await totalOf(2, 2025))}.`); await sees(page, 'The lighter part has no 2025 to compare with.'); await head(page, /^2026 finished up 11\.1% on 2025$/);
  },
  'renaming one, taking a year out, and removing the one on screen': async (t) => {
    const page = await opened(t, 3); await page.getByRole('group', { name: 'Division' }).getByRole('button', { name: 'Lakes' }).click(); await go(page, 'add'); await head(page, 'Your files'); await press(page, 'Edit Lakes'); const name = page.getByLabel('Name', { exact: true }); await name.fill('valley'); await name.press('Enter'); await sees(page, 'You already have a division called valley.'); assert.equal(await name.inputValue(), 'Lakes'); await name.fill('Big Lakes'); await name.press('Enter'); await page.getByRole('button', { name: 'Remove Big Lakes' }).waitFor();
    await press(page, 'Take 2025 out'); await sees(page, 'Take Big Lakes 2025 out?'); await press(page, 'Take it out'); await sees(page, 'Not added yet'); await press(page, 'Remove Big Lakes'); await sees(page, 'Remove Big Lakes?'); await press(page, 'Remove it'); await lands(async () => (await kept(page)).divisions.map((d) => d.name), ['North', 'Valley']); await go(page, 'season/2026'); await page.waitForFunction((t) => document.querySelector('.total')?.textContent === t, money(sum(await yearIn(0, 2026)) + sum(await yearIn(2, 2026)))); assert.deepEqual(page.problems, []);
  },
  'a backup and the Excel file carry every division': async (t) => {
    const page = await opened(t, 3, 'seasons'), before = await kept(page), [file] = await Promise.all([page.waitForEvent('download'), press(page, 'Save my backup file')]), text = fs.readFileSync(await file.path()), [xl] = await Promise.all([page.waitForEvent('download'), press(page, 'Download to Excel')]);
    const back = await page.evaluate(async (b) => (await readXlsxFile(new File([new Uint8Array(b)], 'a.xlsx')))[0].data[0], [...fs.readFileSync(await xl.path())]); assert.ok(back.includes('Division'), back.join()); const other = await open(t.browser, null); await other.clock.setFixedTime(new Date('2027-01-10T12:00:00Z')); await other.goto(t.site.url); await other.getByLabel('Open a backup file').setInputFiles(asFile('b.json', text)); await inside(other); await lands(async () => (await kept(other)).events, before.events); assert.deepEqual((await kept(other)).divisions, before.divisions);
  },
  'on a phone: nothing scrolls sideways, every button is big enough': async (t) => {
    const page = await opened(t, 7, 'season/2026', { width: 375 }); for (const at of ['season/2026', 'shows/2026', 'campaigns/2026', 'seasons', 'add', 'rules', 'report/2026']) { await go(page, at); await page.waitForTimeout(150); await shot(page, `p-seven-${at.split('/')[0]}-375`); assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true, at); const small = await page.$$eval('button, a[href], select, input', (all) => all.filter((b) => b.offsetParent && !b.closest('p, footer, .pick') && (b.closest('tr.li, tr.tap') ?? b).getBoundingClientRect().height < 43.5).map((b) => b.outerHTML.slice(0, 90))); assert.deepEqual(small, [], at); } assert.deepEqual(page.problems, []);
  },
});
