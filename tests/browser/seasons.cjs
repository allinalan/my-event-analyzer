'use strict';
const assert = require('assert'), { open, run } = require('./serve.cjs'), { yearOf, backup, xlsx, asFile } = require('./made-files.cjs');
const press = (page, name) => page.getByRole('button', { name, exact: true }).click(), sees = (page, text) => page.getByText(text).first().waitFor();
const head = (page, text) => page.getByRole('heading', { level: 1, name: text }).waitFor();
/** Past the start page: the five tabs are there. */
const inside = (page) => page.locator('.main-nav').waitFor();
/** The Overview's headline for a season, whatever it says about it. */
const review = (page, y) => head(page, new RegExp(`^${y} (is (up|down|even)|finished) |in ${y}$`));
/** One line of the list on Events, and the story beside it. */
const line = (page, name) => page.locator('.li', { hasText: name }), story = (page) => page.locator('.story');
/** Industry events at the top of a review screen: open the choice, and make it. */
const industry = async (page, name) => { const line = page.locator('.ask-line'); if ((await line.getAttribute('aria-expanded')) !== 'true') await line.click(); await page.locator('.pop').getByRole('button', { name, exact: true }).click(); };
const shot = (page, name) => process.env.SHOTS && page.screenshot({ path: `${process.env.SHOTS}/${name}.png`, fullPage: true });
const money = (n) => '$' + Math.round(n).toLocaleString('en-US'), sum = (l) => l.reduce((t, e) => t + e.sales.total, 0);
const go = async (page, to) => { await page.evaluate((t) => { location.hash = t; }, to); };

const years = async () => [
  [await yearOf(2024, { grow: 0.8, more: [['Old Friend Fair', '2024-08-08', 1000]] }), '2024-12-31'],
  [await yearOf(2025, { grow: 0.9, more: [['Harbor Home Show', '2025-03-03', 7000], ['Closed Expo', '2025-05-05', 4000], ['Elm Grove Music Fest', '2025-06-06', 9000]] }), '2026-01-04'],
  [await yearOf(2026, { more: [['Harbor Living Expo', '2026-03-04', 9000], ['Old Friend Fair', '2026-08-09', 1200], ['Elm Grove Music Fest', '2026-06-06', 5000]] }), '2026-12-30'],
];
/** Opens the page with three seasons in it, on a day, at a width. */
async function opened({ browser, site }, { day = '2026-12-30', width = 1280, at = 'seasons' } = {}) {
  const page = await open(browser, null, { width }); await page.clock.setFixedTime(new Date(day + 'T12:00:00Z')); await page.goto(site.url);
  await page.getByLabel('Open a backup file').setInputFiles(await backup(await years())); await inside(page); await go(page, at); return page;
}
/** The same, with other files in it, or something changed about it. */
async function only1({ browser, site }, files, change) {
  const page = await open(browser, null, { width: 1280 }); await page.clock.setFixedTime(new Date('2026-12-30T12:00:00Z')); await page.goto(site.url); await page.getByLabel('Open a backup file').setInputFiles(await backup(files, change)); await inside(page); return page;
}
/** Nothing is broken on any review screen, and each one still has its title. */
const stands = async (page, why) => { for (const at of ['season/2026', 'shows/2026', 'campaigns/2026', 'report/2026', 'seasons']) { await go(page, at); await page.waitForTimeout(80); assert.deepEqual(page.problems, [], `${why}, ${at}`); assert.equal(await page.getByRole('heading', { level: 1 }).count(), 1, `${why}, ${at}`); } };
const numbers = (page, fn, ...a) => page.evaluate(async ([fn, a]) => { const N = await import('/src/numbers.js'), { deviceStore } = await import('/src/store-device.js'); return N[fn]((await deviceStore().open()).state, ...a); }, [fn, a]);

run('seasons', {
  'a market with a date every month is compared month for month, and its story says which months': async (t) => {
    const page = await opened(t, { at: 'shows/2026' }), r = (await numbers(page, 'byEvent', 2026)).find((x) => x.key === 'sunday swap meet'); assert.equal(r.than.upTo, 11); assert.ok(r.pct > 5 && r.pct < 15, String(r.pct));
    const text = await line(page, 'Sunday Swap Meet').textContent(); for (const say of [money(r.now), '12 dates', '+' + money(r.change)]) assert.ok(text.includes(say), `${say} in ${text}`);
    await line(page, 'Sunday Swap Meet').click(); await story(page).getByRole('heading', { name: 'Sunday Swap Meet' }).waitFor(); const told = await story(page).textContent(); for (const say of [`Jan to Nov: ${money(r.than.now)}, was ${money(r.than.before)}`, `+${r.pct.toFixed(1)}%`, '12 months of the year']) assert.ok(told.includes(say), `${say} in ${told}`);
    await line(page, 'Elm Grove Home Show').getByRole('link').click(); await story(page).getByRole('heading', { name: 'Elm Grove Home Show' }).waitFor(); assert.ok(!(await story(page).textContent()).includes('Jan to'));
  },
  'every list stays inside its card, however long the names are': async (t) => {
    const long = 'Greater Cedar Falls & Pine Valley Regional Home, Garden, Patio & Outdoor Living Showcase', more = (y) => [...Array.from({ length: 12 }, (_, i) => [`${long} Market`, `${y}-${String(i + 1).padStart(2, '0')}-05`, 21000]), [`${long} ${y === 2025 ? 'of Champions and Friends' : 'and Holiday Bazaar Weekend'}`, `${y}-03-04`, 30000]];
    const page = await open(t.browser, null, { width: 1280 }); await page.clock.setFixedTime(new Date('2026-12-30T12:00:00Z')); await page.goto(t.site.url); await page.getByLabel('Open a backup file').setInputFiles(await backup([[await yearOf(2025, { more: more(2025) }), '2026-01-04'], [await yearOf(2026, { more: more(2026) }), '2026-12-30']])); await inside(page);
    for (const width of [1280, 1024, 800, 375]) for (const at of ['shows/2026', 'season/2026', 'campaigns/2026']) {
      await page.setViewportSize({ width, height: 900 }); await go(page, at); await page.waitForTimeout(80);
      const out = await page.evaluate(() => [...document.querySelectorAll('.card')].flatMap((c) => { const r = c.getBoundingClientRect(); return [...c.querySelectorAll('*')].filter((e) => e.offsetParent && !e.parentElement.closest('.seg') && e.getBoundingClientRect().right > r.right + 1).map((e) => e.outerHTML.slice(0, 90)); })); assert.deepEqual(out, [], `${at} at ${width}`); assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true, `${at} at ${width}`);
    }
  },
  'a show that looks renamed is asked about, and one tap joins it': async (t) => {
    const page = await open(t.browser, null); await page.clock.setFixedTime(new Date('2026-12-30T12:00:00Z')); await page.goto(t.site.url);
    await page.getByLabel('Open a backup file').setInputFiles(await backup([[await yearOf(2025, { more: [['Mill Pond Harvest Wine Festival', '2025-09-05', 6800], ['Mill Pond Spring Craft Fair', '2025-05-05', 900]] }), '2026-01-04'], [await yearOf(2026, { more: [['Mill Pond Harvest Wine & Music Festival', '2026-09-04', 5500], ['Mill Pond Fall Craft Fair', '2026-05-05', 800]] }), '2026-12-30']])); await inside(page); await go(page, 'shows/2026');
    await press(page, 'New 2'); await line(page, 'Mill Pond Harvest Wine & Music Festival').getByText('Was it Mill Pond Harvest Wine Festival in 2025?').waitFor(); assert.equal(await page.locator('.li', { hasText: 'Was it' }).count(), 1); await shot(page, 'renamed-1280');
    await press(page, "Didn't return 2"); await line(page, 'Mill Pond Harvest Wine Festival').click(); await story(page).getByText('Is it Mill Pond Harvest Wine & Music Festival now?').waitFor(); await page.getByRole('button', { name: /same show/ }).click(); await story(page).getByRole('heading', { name: 'Mill Pond Harvest Wine & Music Festival' }).waitFor(); await sees(page, 'Also called Mill Pond Harvest Wine Festival'); await page.getByRole('button', { name: 'Shrank 1', exact: true }).waitFor(); assert.deepEqual(page.problems, []);
  },
  'on a phone a show opens in place of the list, and Back finds the same spot': async (t) => {
    const page = await opened(t, { at: 'shows/2026', width: 375 }), row = line(page, 'Sunday Swap Meet'); assert.equal(await story(page).isVisible(), false); await row.scrollIntoViewIfNeeded(); const y = await page.evaluate(() => scrollY); assert.ok(y > 100, String(y)); await row.click(); await story(page).getByText(/Jan to Nov:/).waitFor(); assert.equal(await row.isVisible(), false); await shot(page, 'p-story-375');
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true); await page.getByRole('link', { name: '‹ All events' }).click(); await row.waitFor(); assert.ok(Math.abs(await page.evaluate(() => scrollY) - y) < 60, 'back where the list was');
  },
  'in January the season that is over leads, not the one that just began': async (t) => {
    const page = await open(t.browser, null); await page.clock.setFixedTime(new Date('2027-01-10T12:00:00Z')); await page.goto(t.site.url); await page.getByLabel('Open a backup file').setInputFiles(await backup([[await yearOf(2026), '2027-01-05'], [(await yearOf(2027)).slice(0, 2).map((e) => ({ ...e, start: '2027-01-06', end: '2027-01-06', month: 0 })), '2027-01-10']])); await inside(page);
    await page.getByRole('link', { name: 'Overview', exact: true }).click(); await review(page, 2026); await go(page, 'sorted'); await page.getByRole('button', { name: 'See my 2026 season' }).click(); await review(page, 2026); await page.getByRole('link', { name: '2027', exact: true }).click(); await review(page, 2027);
  },
  'each season opens as its own review, and its total is the total in the file': async (t) => {
    const page = await opened(t); await shot(page, 'seasons-1280');
    for (const [events] of await years()) { const y = events[0].year; await go(page, 'seasons'); await page.getByRole('link', { name: `Open ${y} review` }).click(); await review(page, y); assert.equal(await page.textContent('.total'), money(sum(events))); }
    await sees(page, /from Jan to Nov, against/); await go(page, 'season/2024'); await sees(page, 'Want to see what changed?'); await sees(page, 'Add your 2023 file.'); assert.deepEqual(page.problems, []);
  },
  'the top line compares finished months only, and says which': async (t) => {
    const page = await opened(t, { at: 'season/2026' }), a = (await numbers(page, 'season', 2026)).against, p = (a.now.sales / a.before.sales - 1) * 100;
    await sees(page, `▲ +${p.toFixed(1)}%`); await sees(page, `Jan to Nov: ${money(a.now.sales)}, was ${money(a.before.sales)}`); await shot(page, 'overview-1280');
  },
  'a season whose file is stale asks for a fresh one, and does not guess': async (t) => {
    const page = await opened(t, { day: '2027-01-10', at: 'season/2026' }); await sees(page, 'Your 2026 file was saved Dec 30, before the year was over. Add a fresh one to finish it.'); assert.equal(await page.getByText('A guess, not real sales yet').count(), 0); await go(page, 'season/2025'); await review(page, 2025); assert.equal(await page.getByText(/Add a fresh/).count(), 0);
    const now = await opened(t, { day: '2026-12-03', at: 'season/2026' }); await review(now, 2026); await sees(now, 'A guess, not real sales yet'); assert.equal(await now.getByText(/Add a fresh/).count(), 0);
  },
  'a file saved a day or two early: once the year is over, no screen says it is still going': async (t) => {
    const page = await opened(t, { day: '2027-03-10' }), no = /in progress|not over yet|so far|not yet|guess|\bNaN\b|undefined/i;
    for (const at of ['season/2026', 'campaigns/2026', 'shows/2026', 'shows/2026/sunday%20swap%20meet', 'report/2026', 'seasons']) { await go(page, at); await page.waitForTimeout(80); assert.equal((await page.textContent('main')).match(no)?.[0], undefined, `${at}: ${(await page.textContent('main')).match(/.{0,60}(?:in progress|not over yet|so far|not yet|guess|NaN|undefined).{0,40}/i)?.[0]}`); }
    const one = await open(t.browser, null); await one.clock.setFixedTime(new Date('2027-03-10T12:00:00Z')); await one.goto(t.site.url); await one.getByLabel('Open a backup file').setInputFiles(await backup([[await yearOf(2026), '2026-12-30']])); await inside(one); await go(one, 'season/2026'); await sees(one, "That's from a file saved Dec 30, before the year was over."); assert.equal((await one.textContent('main')).match(no)?.[0], undefined);
  },
  'a first season that began in May stays finished when the next one is added': async (t) => {
    const page = await open(t.browser, null); await page.clock.setFixedTime(new Date('2027-05-02T12:00:00Z')); await page.goto(t.site.url); await page.getByLabel('Open a backup file').setInputFiles(await backup([[(await yearOf(2026)).filter((e) => e.month > 3), '2027-01-05'], [(await yearOf(2027)).filter((e) => e.month < 4), '2027-05-02']])); await inside(page); await go(page, 'season/2026');
    await head(page, /^You sold .* in 2026$/); await sees(page, '2026 is finished'); assert.equal(await page.getByText(/so far|fresh one|stops in/i).count(), 0); await go(page, 'season/2027'); await sees(page, 'Your 2026 file has nothing from Jan to Apr.'); await sees(page, "So the two years can't be compared."); assert.deepEqual(page.problems, []);
  },
  'a finished season never shows a guess: it says how it ended, and the number to beat': async (t) => {
    const page = await open(t.browser, null); await page.clock.setFixedTime(new Date('2027-01-10T12:00:00Z')); await page.goto(t.site.url); await page.getByLabel('Open a backup file').setInputFiles(await backup([[await yearOf(2025, { grow: 0.9 }), '2026-01-04'], [await yearOf(2026), '2027-01-05']])); await inside(page);
    await go(page, 'season/2026'); await head(page, /^2026 finished up 11\.1% on 2025$/); await sees(page, '2026 is finished'); await sees(page, 'Your number to beat in 2027'); await sees(page, 'Late orders can still come in.'); for (const no of [/guess/i, /should finish/, /so far/i, /pace/]) assert.equal(await page.getByText(no).count(), 0, String(no)); await shot(page, 'finished-1280');
    await go(page, 'report/2026'); await head(page, 'Season report'); assert.equal(await page.getByText(/guess|so far|pace/i).count(), 0);
  },
  'only a finished 2026: the year as it was, and 2027 goes on top of it': async (t) => {
    const page = await open(t.browser, null); await page.clock.setFixedTime(new Date('2027-01-10T12:00:00Z')); await page.goto(t.site.url); await page.getByLabel('Open a backup file').setInputFiles(await backup([[await yearOf(2026), '2027-01-05']])); await inside(page); await go(page, 'season/2026');
    const total = money(sum(await yearOf(2026))); await head(page, `You sold ${total} in 2026`); await sees(page, 'The whole year, start to finish.'); await sees(page, 'Want to see what changed?'); for (const no of [/guess/i, /NaN|undefined|Infinity/, /▲|▼/]) assert.equal(await page.getByText(no).count(), 0, String(no)); await go(page, 'shows/2026'); await head(page, 'Events'); await go(page, 'campaigns/2026'); await head(page, 'Campaigns');
    await page.clock.setFixedTime(new Date('2027-04-02T12:00:00Z')); await go(page, 'add'); await page.getByLabel('Choose files').setInputFiles([asFile('eventSales.xlsx', await xlsx(page, (await yearOf(2027, { grow: 1.1 })).filter((e) => e.month < 3), '2027-04-02'))]); await sees(page, /Added 2027/); await press(page, 'Sort my shows'); await press(page, 'See my 2027 season');
    await head(page, /^2027 is up 10\.\d% on 2026$/); await sees(page, 'A guess, not real sales yet'); await go(page, 'season/2026'); await head(page, `You sold ${total} in 2026`); assert.equal(await page.getByText('Your number to beat in 2027').count(), 0); assert.deepEqual(page.problems, []);
  },
  'the month chart reads out by mouse, tap and keyboard, and has its numbers in words': async (t) => {
    const page = await opened(t, { at: 'season/2026' }), now = (await numbers(page, 'season', 2026)).months[2], was = (await numbers(page, 'season', 2025)).months[2], say = `Mar: ${money(now)}, was ${money(was)}`;
    const mar = page.getByRole('button', { name: say }), read = () => page.textContent('.readout'); await mar.hover(); assert.equal(await read(), say); const apr = page.locator('.month').nth(3); await apr.focus(); assert.match(await read(), /^Apr/); await page.keyboard.press('Shift+Tab'); assert.equal(await read(), say); await apr.click(); assert.match(await read(), /^Apr/);
  },
  'a booth cost typed in a story shows up as not paid for, and is still there next time': async (t) => {
    const page = await opened(t, { at: 'season/2026' }), lost = page.getByText("Didn't pay for the booth"); await sees(page, 'What to look at'); assert.equal(await lost.count(), 0); await go(page, 'shows/2026'); await line(page, 'Harbor Living Expo').click(); const cost = page.getByLabel('Booth cost for Harbor Living Expo in 2026'), rate = page.getByLabel('What reps keep of each sale, before booth cost'); await cost.fill('$4,000'); await cost.press('Enter'); await story(page).getByText('−$625').waitFor();
    await go(page, 'season/2026'); await lost.waitFor(); await sees(page, '−$625 after booth cost'); await sees(page, 'Saved on this computer'); await page.reload(); await lost.waitFor(); await page.locator('.look').getByRole('link', { name: 'Harbor Living Expo' }).last().click(); await story(page).getByRole('heading', { name: 'Harbor Living Expo' }).waitFor();
    await rate.fill('50'); await rate.press('Enter'); await story(page).getByText('Left after the booth').waitFor(); assert.equal(await cost.inputValue(), '$4,000'); await cost.fill('abc'); await cost.press('Enter'); assert.equal(await cost.inputValue(), '$4,000', 'nonsense changes nothing'); await cost.fill(''); await cost.press('Enter'); await sees(page, /Type in what the booth cost/); await go(page, 'season/2026'); await sees(page, 'What to look at'); assert.equal(await lost.count(), 0);
  },
  'a save that lands while they are typing never wipes what they typed': async (t) => {
    const page = await opened(t, { at: 'shows/2026' }), redraw = () => page.evaluate(() => { dispatchEvent(new Event('hashchange')); }); await line(page, 'Harbor Living Expo').click(); await story(page).getByRole('heading', { name: 'Harbor Living Expo' }).waitFor();
    const cost = page.getByLabel('Booth cost for Harbor Living Expo in 2026'), rate = page.getByLabel('What reps keep of each sale, before booth cost'); await cost.fill('1234'); await redraw(); await page.waitForTimeout(50); assert.equal(await cost.inputValue(), '1234'); await cost.press('Enter'); assert.equal(await cost.inputValue(), '$1,234'); await rate.fill('4'); await redraw(); await page.waitForTimeout(50); assert.equal(await rate.inputValue(), '4'); await rate.fill('41'); await rate.press('Enter'); assert.equal(await rate.inputValue(), '41');
  },
  'the tabs on Events keep the keyboard where it is': async (t) => {
    const page = await opened(t, { at: 'shows/2026' }), grew = page.getByRole('button', { name: /^Grew/ }); await grew.focus(); await page.keyboard.press('Enter'); await page.waitForTimeout(60); assert.equal(await grew.evaluate((e) => e === document.activeElement), true); assert.equal(await grew.getAttribute('aria-pressed'), 'true');
  },
  'a renamed show is joined into one row, and can be split again': async (t) => {
    const page = await opened(t, { at: 'shows/2026' }); await line(page, 'Harbor Living Expo').click(); await page.getByLabel('Same show as Harbor Living Expo').selectOption({ label: 'Harbor Home Show' }); await sees(page, 'Also called Harbor Home Show');
    let rows = await numbers(page, 'byEvent', 2026); assert.equal(rows.filter((r) => /harbor/.test(r.key)).length, 1); assert.equal(rows.find((r) => /harbor/.test(r.key)).status, 'grew'); assert.equal(await line(page, /Harbor/).count(), 1);
    await page.getByRole('button', { name: 'Split Harbor Home Show off again' }).click(); await page.waitForFunction(() => !document.body.textContent.includes('Also called')); rows = await numbers(page, 'byEvent', 2026); assert.equal(rows.filter((r) => /harbor/.test(r.key)).length, 2);
  },
  'Events: every tab counts what the math counts, and finding a show works': async (t) => {
    const page = await opened(t, { at: 'shows/2026' }), rows = await numbers(page, 'byEvent', 2026); await head(page, 'Events'); await shot(page, 'byevent-1280');
    for (const [label, status] of [['Grew', 'grew'], ['Shrank', 'shrank'], ['New', 'new'], ['Back', 'back'], ["Didn't return", 'gone']]) {
      const n = rows.filter((r) => r.status === status).length; assert.ok(n > 0, label); const tab = page.getByRole('button', { name: `${label} ${n}`, exact: true }); await tab.click(); assert.equal(await tab.getAttribute('aria-pressed'), 'true'); assert.equal(await page.locator('.li').count(), Math.min(n, 15), label);
    }
    await page.getByRole('button', { name: `All ${(await numbers(page, 'eventRows', 2026)).length}`, exact: true }).click(); await page.getByLabel('Find a show').fill('harbor'); await page.waitForFunction(() => document.querySelectorAll('.li').length === 2); await page.getByLabel('Find a show').fill('zzz'); await sees(page, 'No show matches that.');
    await page.getByLabel('Find a show').fill(''); const top = page.locator('.li').first(); const by = (name) => page.getByRole('columnheader', { name }).getByRole('button'); await by('Show').click(); assert.match((await top.textContent()).trim(), /^Blue Ridge/); assert.equal(await page.getByRole('columnheader', { name: 'Show' }).getAttribute('aria-sort'), 'ascending'); await by('Change').click(); await by('Change').click(); assert.equal(await page.getByRole('columnheader', { name: 'Change' }).getAttribute('aria-sort'), 'ascending'); const worst = [...rows].filter((r) => r.change !== null).sort((a, b) => a.change - b.change)[0]; assert.ok((await top.textContent()).trim().startsWith(worst.name));
    await press(page, 'Elite'); assert.equal(await page.locator('.li').count(), rows.filter((r) => r.level === 'l1').length); await press(page, 'Everything');
  },
  'campaigns add up, and an unfinished month is not compared': async (t) => {
    const page = await opened(t, { at: 'campaigns/2026' }), c = await numbers(page, 'campaigns', 2026); await head(page, 'Campaigns'); await shot(page, 'campaigns-1280');
    for (const x of c.campaigns) await sees(page, money(x.sales)); const x = c.campaigns[2], last = await page.locator('.camp', { hasText: 'Campaign III' }).last().textContent(); for (const say of ['In progress', money(x.sales), 'Sep to Nov, both years', money(x.now), money(x.before)]) assert.ok(last.includes(say), `${say} in ${last}`);
    assert.match(await page.locator('.mrow', { hasText: 'Dec' }).textContent(), /Not over yet/); assert.match(await page.locator('.mrow.sum').first().textContent(), /^Jan to Nov/); await sees(page, 'Inside Campaign III'); await page.locator('.camp').first().click(); await sees(page, 'Inside Campaign I'); await page.locator('.mrow', { hasText: 'Mar' }).click(); await page.locator('.mopen').getByRole('link', { name: 'Harbor Living Expo' }).click(); await story(page).getByRole('heading', { name: 'Harbor Living Expo' }).waitFor();
  },
  'a number that did not change says so, without an arrow': async (t) => { const page = await opened(t, { at: 'season/2026' }); await review(page, 2026); assert.match(await page.locator('.figure', { hasText: 'Events' }).first().textContent(), /Same as 2025/); },
  'on a phone nothing scrolls sideways, and every button is big enough': async (t) => {
    const page = await opened(t, { width: 375 });
    for (const at of ['seasons', 'season/2026', 'shows/2026', 'shows/2026/sunday%20swap%20meet', 'campaigns/2026', 'report/2026']) { await go(page, at); await page.waitForTimeout(80); await shot(page, `p-${at.replace(/\W/g, '-')}-375`); assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true, at); const small = await page.$$eval('button, a[href], select, input', (all) => all.filter((b) => b.offsetParent && !b.closest('p, footer, .pick') && (b.closest('tr.li, tr.tap') ?? b).getBoundingClientRect().height < 43.5).map((b) => b.outerHTML.slice(0, 90))); assert.deepEqual(small, [], at); }
    assert.deepEqual(page.problems, []);
  },
  'an address that does not exist, or a year that is not here, still lands somewhere': async (t) => {
    const page = await opened(t, { at: 'season/1999' }); await review(page, 2026); await go(page, 'shows/2026/no%20such%20show'); await head(page, 'Events'); await go(page, 'shows/2026/%zz'); await head(page, 'Events'); await go(page, 'nonsense'); await review(page, 2026); assert.deepEqual(page.problems, []);
  },
  'with the only file taken out, Back and every other screen still land somewhere': async (t) => {
    const page = await only1(t, (await years()).slice(2)); await go(page, 'season/2026'); await review(page, 2026); await go(page, 'add'); await head(page, /Your files|Add your events/);
    await press(page, 'Remove 2026'); await press(page, 'Take it out'); await head(page, 'Add your events'); await page.goBack(); await page.waitForFunction(() => location.hash === '#season/2026'); await page.waitForTimeout(150); assert.deepEqual(page.problems, []); await head(page, 'Add your events');
    for (const at of ['shows/2026', 'campaigns/2026', 'report/2026', 'new/2026', 'levels', 'quiz', 'review', 'sorted', 'seasons', 'rules', 'season/2026']) { await go(page, at); await page.waitForTimeout(80); assert.deepEqual(page.problems, [], at); assert.equal(await page.getByRole('heading', { level: 1 }).count(), 1, at); }
    await head(page, 'Add your events');
  },
  'a division with no file yet can be looked at, and left again': async (t) => {
    const { addDivision } = await import('../../src/state.js'), page = await only1(t, (await years()).slice(2), (s) => addDivision(s, 'Lakes')); await go(page, 'season/2026'); await review(page, 2026); await page.getByRole('button', { name: 'Lakes', exact: true }).click(); await page.waitForTimeout(100); await stands(page, 'Lakes'); await go(page, 'season/2026'); await head(page, 'Nothing to show here'); await sees(page, 'This division has no file yet.'); await page.getByRole('button', { name: 'All 2', exact: true }).click(); await review(page, 2026);
  },
  'only industry events, and none of them counted: it says so, and they can be put back': async (t) => {
    const { keyOf } = await import('../../src/shows.js'), { setShow } = await import('../../src/state.js'), page = await only1(t, (await years()).slice(2), (s) => Object.values(s.events).reduce((x, e) => setShow(x, keyOf(x, e), 'industry', 'you'), s)); await go(page, 'season/2026'); await review(page, 2026);
    await industry(page, 'None'); await page.waitForTimeout(100); await stands(page, 'None'); await go(page, 'season/2026'); await head(page, 'Nothing to show here'); await industry(page, 'Some'); await page.getByRole('button', { name: 'Pick which ones', exact: true }).click(); await head(page, 'Events'); await page.getByRole('checkbox', { name: /Elm Grove Home Show/ }).first().check(); await go(page, 'season/2026'); await review(page, 2026); await stands(page, 'Some');
    await go(page, 'season/2026'); await industry(page, 'All'); await review(page, 2026);
  },
  'the printed report is one page, with the season on it and none of the buttons': async (t) => {
    const page = await opened(t, { at: 'season/2026' }); await page.getByRole('link', { name: 'Print a report' }).click(); await head(page, 'Season report'); await page.evaluate(() => { window.print = () => { window.printed = true; }; }); await press(page, 'Print it'); assert.equal(await page.evaluate(() => window.printed), true);
    const pdf = await page.pdf({ preferCSSPageSize: true }); assert.equal((pdf.toString('latin1').match(/\/Type\s*\/Page[^s]/g) || []).length, 1); await page.emulateMedia({ media: 'print' }); assert.equal(await page.getByRole('button', { name: 'Print it' }).isVisible(), false); for (const say of ['By tier', 'Event average', 'Sales by month', 'What changed', 'Campaigns', 'Top shows', 'What to look at', 'A free gift from Alan Hernandez.']) assert.ok(await page.locator('.paper').getByText(say).first().isVisible(), say); assert.deepEqual(page.problems, []);
  },
});
