'use strict';
const assert = require('assert'), { open, run, lands } = require('./serve.cjs'), { yearOf, backup } = require('./made-files.cjs');
const sees = (page, text) => page.getByText(text).first().waitFor(), go = (page, to) => page.evaluate((t) => { location.hash = t; }, to), head = (page, text) => page.getByRole('heading', { level: 1, name: text }).waitFor();
/** Past the start page: the five tabs are there. */
const inside = (page) => page.locator('.main-nav').waitFor();
const kept = (page) => page.evaluate(async () => { const { deviceStore } = await import('/src/store-device.js'); return (await deviceStore().open()).state; });
const GOLF = [['Plumbers Golf Classic', '2026-04-14', 6100, 4], ['Builders Golf Tournament', '2026-05-15', 0, 0], ['Widget Trade Show', '2026-09-16', 800, 1], ['Widget Awards Dinner', '2026-10-10', 0, 0]];
async function opened({ browser, site }, { at = 'season/2026', width, more = GOLF } = {}) {
  const page = await open(browser, null, { width, height: width ? 844 : 900 }); await page.clock.setFixedTime(new Date('2027-02-01T12:00:00Z')); await page.goto(site.url);
  await page.getByLabel('Open a backup file').setInputFiles(await backup([[await yearOf(2025), '2026-01-20'], [await yearOf(2026, { more }), '2027-01-20']])); await inside(page); await go(page, at); return page;
}
/** The choice sits behind one line at the top of every review screen. */
const opens = async (page) => { const line = page.locator('.ask-line'); if (await line.count() && (await line.getAttribute('aria-expanded')) !== 'true') await line.click(); };
const pick = (page, name) => page.getByRole('group', { name: 'Industry events' }).getByRole('button', { name, exact: true }), choose = async (page, name) => { await opens(page); await pick(page, name).click(); }, pressed = async (page, name) => { await opens(page); return (await pick(page, name).getAttribute('aria-pressed')) === 'true'; };
const listed = (page) => page.getByRole('group', { name: 'Which events' }).getByRole('button', { name: 'Industry events' }).click();
const n = (x) => Number(x.replace(/\D/g, '')), total = async (page) => n(await page.locator('.total').textContent()), card = (page) => page.locator('section.card', { has: page.getByRole('heading', { name: 'Industry events' }) });

run('industry', {
  'none takes them out of every number, all puts them back, and it is remembered': async (t) => {
    const page = await opened(t), on = await total(page); assert.ok(await pressed(page, 'All')); await choose(page, 'None'); await sees(page, 'None counted'); assert.equal(on - await total(page), 6900);
    await lands(async () => (await kept(page)).industry, 'none'); assert.equal(Object.keys((await kept(page)).events).length, 38 * 2 + 4, 'all still saved');
    for (const at of ['shows/2026', 'campaigns/2026', 'report/2026', 'rules']) { await go(page, at); await page.waitForTimeout(80); assert.ok(await pressed(page, 'None'), at); if (!['shows/2026', 'rules'].includes(at)) assert.equal(await page.getByText('Plumbers Golf Classic').count(), 0, at); }
    await go(page, 'report/2026'); await head(page, 'Season report'); assert.match(await page.locator('.paper').textContent(), /No industry events are counted\./); await page.reload(); await head(page, 'Season report'); await choose(page, 'All'); await page.waitForFunction(() => !/industry events are counted/.test(document.querySelector('.paper').textContent));
    await go(page, 'season/2026'); await page.waitForTimeout(80); assert.equal(await total(page), on); assert.deepEqual(page.problems, []);
  },
  'some: pick which ones takes them to the list, and each tick counts at once and next time': async (t) => {
    const page = await opened(t), on = await total(page); await choose(page, 'Some'); await sees(page, 'None counted'); assert.equal(on - await total(page), 6900); await page.getByRole('button', { name: 'Pick which ones', exact: true }).click(); await head(page, 'Events');
    await page.waitForFunction(() => { const c = [...document.querySelectorAll('h2')].find((h) => h.textContent === 'Industry events').getBoundingClientRect(); return c.top >= 0 && c.top < innerHeight; });
    const box = page.getByRole('checkbox', { name: /Plumbers Golf Classic/ }); await box.focus(); await page.keyboard.press('Space'); await sees(page, /1 of 3 counted: \$6,100 of \$6,900/); assert.ok(await box.isChecked()); assert.ok(await box.evaluate((e) => e === document.activeElement), 'the keyboard stays there');
    await lands(async () => (await kept(page)).counted['plumbers golf classic'], true); await page.reload(); await go(page, 'season/2026'); await page.locator('.total').waitFor(); assert.equal(on - await total(page), 800); await sees(page, '1 of 3 counted');
    await go(page, 'report/2026'); await head(page, 'Season report'); assert.match(await page.locator('.paper').textContent(), /1 of 3 industry events is counted\./); assert.deepEqual(page.problems, []);
  },
  'some: a new one says so, and one tap leaves it out': async (t) => {
    const page = await opened(t, { at: 'shows/2026' }); await choose(page, 'Some'); await go(page, 'rules'); await page.getByLabel('Find a show').fill('awards'); await page.locator('.row', { hasText: 'Widget Awards Dinner' }).getByRole('button', { name: 'Industry event' }).click(); await go(page, 'season/2026');
    await opens(page); await page.getByRole('button', { name: 'Pick which ones (1 new)' }).click(); await sees(page, "1 is new and isn't counted yet."); assert.equal(await card(page).locator('.badge.new').count(), 1); await card(page).getByRole('button', { name: 'Leave it out' }).click(); await page.waitForFunction(() => !document.querySelector('.badge.new')); await lands(async () => (await kept(page)).counted['widget awards dinner'], false);
  },
  'Events lists every one, the ones with no sales too': async (t) => {
    const page = await opened(t, { at: 'shows/2026' }), list = card(page); await listed(page); await list.waitFor(); assert.match(await list.textContent(), /3 events, 2 with sales/); assert.match(await list.locator('.pair', { hasText: 'Builders Golf Tournament' }).textContent(), /May 15.*No sales/); assert.match(await list.locator('.pair').first().textContent(), /Plumbers Golf Classic.*\$6,100/); assert.equal(await page.getByRole('checkbox').count(), 0);
    await choose(page, 'None'); await sees(page, /None of these 3 are counted/); await list.getByText('Plumbers Golf Classic').waitFor();
  },
  'one with no sales can be found in Rules and called an industry event': async (t) => {
    const page = await opened(t, { at: 'rules' }); await page.getByLabel('Find a show').fill('awards'); const row = page.locator('.row', { hasText: 'Widget Awards Dinner' }); await row.getByRole('button', { name: 'Industry event' }).click(); await go(page, 'shows/2026'); await listed(page); await sees(page, '4 events, 2 with sales'); await sees(page, 'Widget Awards Dinner');
  },
  'no industry events: no choice, no list': async (t) => { const page = await opened(t, { more: [] }); await sees(page, 'Sales by month'); assert.equal(await pick(page, 'All').count(), 0); await go(page, 'shows/2026'); await head(page, 'Events'); assert.equal(await page.getByText('Industry events').count(), 0); },
  'on a phone: everything is big enough and nothing scrolls sideways': async (t) => {
    const page = await opened(t, { width: 375 }); await choose(page, 'Some'); for (const at of ['season/2026', 'shows/2026', 'rules', 'report/2026', 'campaigns/2026']) { await go(page, at); await page.waitForTimeout(100); assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), at); await opens(page); await page.waitForTimeout(300); assert.ok((await pick(page, 'Some').boundingBox()).height >= 43.5, at); }
    await go(page, 'shows/2026'); await listed(page); for (const l of await card(page).locator('label.tick').all()) assert.ok((await l.boundingBox()).height >= 44);
  },
});
