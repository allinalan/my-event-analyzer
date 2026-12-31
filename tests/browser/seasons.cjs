'use strict';
const assert = require('assert'), { open, run } = require('./serve.cjs'), { yearOf, backup } = require('./made-files.cjs');
const press = (page, name) => page.getByRole('button', { name, exact: true }).click(), sees = (page, text) => page.getByText(text).first().waitFor();
const head = (page, text) => page.getByRole('heading', { level: 1, name: text }).waitFor();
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
  await page.getByLabel('Open a backup file').setInputFiles(await backup(await years())); await head(page, 'My seasons'); if (at !== 'seasons') await go(page, at); return page;
}
const numbers = (page, fn, ...a) => page.evaluate(async ([fn, a]) => { const N = await import('/src/numbers.js'), { deviceStore } = await import('/src/store-device.js'); return N[fn]((await deviceStore().open()).state, ...a); }, [fn, a]);

run('seasons', {
  'a market with a date every month is compared month for month, and says which months': async (t) => {
    const page = await opened(t, { at: 'shows/2026' }), r = (await numbers(page, 'byEvent', 2026)).find((x) => x.key === 'sunday swap meet'), line = page.locator('.show-row', { hasText: 'Sunday Swap Meet' }), text = await line.textContent(); assert.equal(r.than.upTo, 11); assert.ok(r.pct > 5 && r.pct < 15, String(r.pct));
    for (const say of [`Jan to Nov: ${money(r.than.now)}, was ${money(r.than.before)}`, money(r.now), money(r.before), `+${r.pct.toFixed(1)}%`]) assert.ok(text.includes(say), `${say} in ${text}`); assert.ok(!(await page.locator('.show-row', { hasText: 'Elm Grove Home Show' }).textContent()).includes('Jan to'));
  },
  'every column stays inside the card, however long the names are': async (t) => {
    const long = 'Greater Cedar Falls & Pine Valley Regional Home, Garden, Patio & Outdoor Living Showcase', more = (y) => [...Array.from({ length: 12 }, (_, i) => [`${long} Market`, `${y}-${String(i + 1).padStart(2, '0')}-05`, 21000]), [`${long} ${y === 2025 ? 'of Champions and Friends' : 'and Holiday Bazaar Weekend'}`, `${y}-03-04`, 30000]];
    const page = await open(t.browser, null, { width: 1280 }); await page.clock.setFixedTime(new Date('2026-12-30T12:00:00Z')); await page.goto(t.site.url); await page.getByLabel('Open a backup file').setInputFiles(await backup([[await yearOf(2025, { more: more(2025) }), '2026-01-04'], [await yearOf(2026, { more: more(2026) }), '2026-12-30']])); await head(page, 'My seasons');
    for (const width of [1280, 1024, 800]) { await page.setViewportSize({ width, height: 900 }); await go(page, 'shows/2026'); await sees(page, /Jan to Nov:/); const [card, table] = await page.evaluate(() => ['.card.table', '.card.table table'].map((q) => document.querySelector(q).getBoundingClientRect().right)); assert.ok(table <= card - 8, `${width}: table ends at ${table}, card at ${card}`); }
  },
  'a show that looks renamed is asked about, and one tap joins it': async (t) => {
    const page = await open(t.browser, null); await page.clock.setFixedTime(new Date('2026-12-30T12:00:00Z')); await page.goto(t.site.url);
    await page.getByLabel('Open a backup file').setInputFiles(await backup([[await yearOf(2025, { more: [['Mill Pond Harvest Wine Festival', '2025-09-05', 6800], ['Mill Pond Spring Craft Fair', '2025-05-05', 900]] }), '2026-01-04'], [await yearOf(2026, { more: [['Mill Pond Harvest Wine & Music Festival', '2026-09-04', 5500], ['Mill Pond Fall Craft Fair', '2026-05-05', 800]] }), '2026-12-30']])); await head(page, 'My seasons'); await go(page, 'shows/2026');
    const row = page.locator('.show-row', { hasText: 'Mill Pond Harvest Wine & Music Festival' }).first(); await press(page, 'New 2'); await row.getByText('Was it Mill Pond Harvest Wine Festival in 2025?').waitFor(); assert.equal(await page.getByRole('button', { name: /same show/ }).count(), 1); await shot(page, 'renamed-1280');
    await press(page, "Didn't return 2"); await page.getByText('Is it Mill Pond Harvest Wine & Music Festival now?').waitFor(); await page.getByRole('button', { name: /same show/ }).click(); await press(page, 'Shrank 1'); await sees(page, 'Also called Mill Pond Harvest Wine Festival'); assert.deepEqual(page.problems, []);
  },
  'on a phone the months a change is about fit under it': async (t) => {
    const page = await opened(t, { at: 'shows/2026', width: 375 }), row = page.locator('.show-row', { hasText: 'Sunday Swap Meet' }), box = await row.boundingBox(); const inside = await row.locator('td[data-label=Change] *').evaluateAll((l, b) => l.every((e) => { const r = e.getBoundingClientRect(); return r.left >= b.x - 1 && r.right <= b.x + b.width + 1; }), box); assert.ok(await row.getByText('Jan to Nov:').count()); assert.ok(inside, 'inside the card');
  },
  'in January the season that is over leads, not the one that just began': async (t) => {
    const page = await open(t.browser, null); await page.clock.setFixedTime(new Date('2027-01-10T12:00:00Z')); await page.goto(t.site.url); await page.getByLabel('Open a backup file').setInputFiles(await backup([[await yearOf(2026), '2027-01-05'], [(await yearOf(2027)).slice(0, 2).map((e) => ({ ...e, start: '2027-01-06', end: '2027-01-06', month: 0 })), '2027-01-10']])); await head(page, 'My seasons');
    await page.getByRole('link', { name: 'Overview', exact: true }).click(); await head(page, '2026 season'); await go(page, 'sorted'); await page.getByRole('button', { name: 'See my 2026 season' }).click(); await head(page, '2026 season'); await page.getByRole('link', { name: '2027', exact: true }).click(); await head(page, '2027 season');
  },
  'each season opens as its own review, and its total is the total in the file': async (t) => {
    const page = await opened(t); await shot(page, 'seasons-1280');
    for (const [events] of await years()) { const y = events[0].year; await go(page, 'seasons'); await page.getByRole('link', { name: `Open ${y} review` }).click(); await head(page, `${y} season`); assert.equal(await page.textContent('.total'), money(sum(events))); }
    await sees(page, 'Compared with 2025, Jan to Nov'); await go(page, 'season/2024'); await sees(page, "Your first season here, so there is nothing to compare it with yet."); assert.deepEqual(page.problems, []);
  },
  'the top line compares finished months only, and says which': async (t) => {
    const page = await opened(t, { at: 'season/2026' }), a = (await numbers(page, 'season', 2026)).against, p = (a.now.sales / a.before.sales - 1) * 100;
    await sees(page, `▲ +${p.toFixed(1)}%`); await sees(page, `Jan to Nov: ${money(a.now.sales)}, was ${money(a.before.sales)}`); await shot(page, 'overview-1280');
  },
  'a season whose file is stale asks for a fresh one': async (t) => {
    const page = await opened(t, { day: '2027-01-10', at: 'season/2026' }); await sees(page, 'Add a fresh 2026 file to finish it.'); await go(page, 'season/2025'); await head(page, '2025 season'); assert.equal(await page.getByText(/Add a fresh/).count(), 0);
    const now = await opened(t, { at: 'season/2026' }); await head(now, '2026 season'); assert.equal(await now.getByText(/Add a fresh/).count(), 0);
  },
  'the month chart reads out by mouse, tap and keyboard, and has its numbers in words': async (t) => {
    const page = await opened(t, { at: 'season/2026' }), now = (await numbers(page, 'season', 2026)).months[2], was = (await numbers(page, 'season', 2025)).months[2], say = `Mar: ${money(now)}, was ${money(was)}`;
    const mar = page.getByRole('button', { name: say }), read = () => page.textContent('.readout'); await mar.hover(); assert.equal(await read(), say); const apr = page.locator('.month').nth(3); await apr.focus(); assert.match(await read(), /^Apr/); await page.keyboard.press('Shift+Tab'); assert.equal(await read(), say); await apr.click(); assert.match(await read(), /^Apr/);
  },
  'a booth cost typed on By event shows up as money lost, and is still there next time': async (t) => {
    const page = await opened(t, { at: 'season/2026' }); await sees(page, 'Which shows lost money?'); await go(page, 'shows/2026'); const cost = page.getByLabel('Booth cost for Harbor Living Expo in 2026'); await cost.fill('$4,000'); await cost.press('Enter');
    await go(page, 'season/2026'); await sees(page, '1 show lost money'); await sees(page, '−$625'); await sees(page, /no booth cost yet/); await sees(page, 'Saved on this computer');
    await page.reload(); await sees(page, '1 show lost money'); await page.getByLabel('What reps keep of each sale, before booth cost').fill('50'); await page.keyboard.press('Enter'); await sees(page, 'No show lost money'); await go(page, 'shows/2026');
    assert.equal(await cost.inputValue(), '$4,000'); await cost.fill('abc'); await cost.press('Enter'); assert.equal(await cost.inputValue(), '$4,000', 'nonsense changes nothing'); await cost.fill(''); await cost.press('Enter'); await go(page, 'season/2026'); await sees(page, 'Which shows lost money?');
  },
  'a renamed show is joined into one row, and can be split again': async (t) => {
    const page = await opened(t, { at: 'shows/2026' }); await page.getByLabel('Same show as Harbor Living Expo').selectOption({ label: 'Harbor Home Show' }); await sees(page, 'Also called Harbor Home Show');
    let rows = await numbers(page, 'byEvent', 2026); assert.equal(rows.filter((r) => /harbor/.test(r.key)).length, 1); assert.equal(rows.find((r) => /harbor/.test(r.key)).status, 'grew'); assert.equal(await page.locator('.show-row', { hasText: 'Harbor Home Show' }).count(), 1);
    await page.getByRole('button', { name: 'Split Harbor Home Show off again' }).click(); await page.waitForFunction(() => !document.body.textContent.includes('Also called')); rows = await numbers(page, 'byEvent', 2026); assert.equal(rows.filter((r) => /harbor/.test(r.key)).length, 2);
  },
  'By event: every tab counts what the math counts, and finding a show works': async (t) => {
    const page = await opened(t, { at: 'shows/2026' }), rows = await numbers(page, 'byEvent', 2026); await head(page, 'By event'); await shot(page, 'byevent-1280');
    for (const [label, status] of [['Grew', 'grew'], ['Shrank', 'shrank'], ['New', 'new'], ['Back', 'back'], ["Didn't return", 'gone']]) {
      const n = rows.filter((r) => r.status === status).length; assert.ok(n > 0, label); const tab = page.getByRole('button', { name: `${label} ${n}`, exact: true }); await tab.click(); assert.equal(await tab.getAttribute('aria-pressed'), 'true'); assert.equal(await page.locator('.show-row').count(), Math.min(n, 15), label);
    }
    await page.getByRole('button', { name: `All ${rows.length}`, exact: true }).click(); await page.getByLabel('Find a show').fill('harbor'); await page.waitForFunction(() => document.querySelectorAll('.show-row').length === 2); await page.getByLabel('Find a show').fill('zzz'); await sees(page, 'No show matches that.');
  },
  'campaigns add up, and an unfinished month is not compared': async (t) => {
    const page = await opened(t, { at: 'campaigns/2026' }), c = await numbers(page, 'campaigns', 2026); await head(page, 'Campaigns and months'); await shot(page, 'campaigns-1280');
    for (const x of c.campaigns) await sees(page, money(x.sales)); const last = await page.locator('section.card', { hasText: 'Campaign III' }).last().textContent(), x = c.campaigns[2]; for (const say of [`2026, Sep to Nov${money(x.now)}`, `2025, Sep to Nov${money(x.before)}`, `2026 so far${money(x.sales)}`]) assert.ok(last.includes(say), `${say} in ${last}`); assert.match(await page.locator('tr', { hasText: 'Dec' }).last().textContent(), /Not over yet/);
  },
  'a number that did not change says so, without an arrow': async (t) => { const page = await opened(t, { at: 'season/2026' }); await head(page, '2026 season'); assert.match(await page.locator('.card', { hasText: 'Events worked' }).last().textContent(), /Same as 2025/); },
  'on a phone nothing scrolls sideways and By event is one card per show': async (t) => {
    const page = await opened(t, { width: 375 });
    for (const at of ['seasons', 'season/2026', 'shows/2026', 'campaigns/2026']) { await go(page, at); await page.waitForTimeout(80); await shot(page, `p-${at.split('/')[0]}-375`); assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true, at); const small = await page.$$eval('button, a[href], select, input', (all) => all.filter((b) => b.offsetParent && !b.closest('p, footer, .pick') && b.getBoundingClientRect().height < 43.5).map((b) => b.outerHTML.slice(0, 90))); assert.deepEqual(small, [], at); }
    await go(page, 'shows/2026'); assert.equal(await page.locator('.show-row').first().evaluate((e) => getComputedStyle(e).display), 'block'); assert.deepEqual(page.problems, []);
  },
  'an address that does not exist, or a year that is not here, still lands somewhere': async (t) => {
    const page = await opened(t, { at: 'season/1999' }); await head(page, '2026 season'); await go(page, 'nonsense'); await head(page, 'My seasons'); assert.deepEqual(page.problems, []);
  },
});
