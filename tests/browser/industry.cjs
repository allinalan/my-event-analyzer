'use strict';
const assert = require('assert'), { open, run, lands } = require('./serve.cjs'), { yearOf, backup } = require('./made-files.cjs');
const sees = (page, text) => page.getByText(text).first().waitFor(), go = (page, to) => page.evaluate((t) => { location.hash = t; }, to), head = (page, text) => page.getByRole('heading', { level: 1, name: text }).waitFor();
const kept = (page) => page.evaluate(async () => { const { deviceStore } = await import('/src/store-device.js'); return (await deviceStore().open()).state; });
const GOLF = [['Plumbers Golf Classic', '2026-04-14', 6100, 4], ['Builders Golf Tournament', '2026-05-15', 0, 0], ['Widget Trade Show', '2026-09-16', 800, 1], ['Widget Awards Dinner', '2026-10-10', 0, 0]];
async function opened({ browser, site }, { at = 'season/2026', width, more = GOLF } = {}) {
  const page = await open(browser, null, { width, height: width ? 844 : 900 }); await page.clock.setFixedTime(new Date('2027-02-01T12:00:00Z')); await page.goto(site.url);
  await page.getByLabel('Open a backup file').setInputFiles(await backup([[await yearOf(2025), '2026-01-20'], [await yearOf(2026, { more }), '2027-01-20']])); await head(page, 'My seasons'); await go(page, at); return page;
}
const flip = (page) => page.getByRole('switch', { name: /^Industry events/ }), total = (page) => page.locator('.total').textContent();

run('industry', {
  'one switch takes them out of every number and puts them back, and it is remembered': async (t) => {
    const page = await opened(t), on = await total(page); assert.equal(await flip(page).getAttribute('aria-checked'), 'true'); await sees(page, 'are counted'); await flip(page).click(); await sees(page, 'are left out of every number');
    const n = (x) => Number(x.replace(/\D/g, '')); assert.equal(n(on) - n(await total(page)), 6900); await lands(async () => (await kept(page)).industry, false); assert.equal(Object.keys((await kept(page)).events).length, 38 * 2 + 4, 'all still saved');
    for (const at of ['shows/2026', 'campaigns/2026', 'report/2026', 'seasons']) { await go(page, at); await page.waitForTimeout(80); assert.equal(await flip(page).getAttribute('aria-checked'), 'false', at); assert.equal(await page.getByText('Plumbers Golf Classic').count(), 0, at); }
    await go(page, 'report/2026'); await sees(page, 'Industry events are left out.'); await page.reload(); await head(page, 'Season report'); await flip(page).click(); assert.equal(await page.getByText('Industry events are left out.').count(), 0); await go(page, 'season/2026'); await page.waitForTimeout(80); assert.equal(await total(page), on); assert.deepEqual(page.problems, []);
  },
  'By event lists every one, the ones with no sales too': async (t) => {
    const page = await opened(t, { at: 'shows/2026' }), card = page.locator('section.card', { has: page.getByRole('heading', { name: 'Industry events' }) }); await card.waitFor(); assert.match(await card.textContent(), /3 events, 2 with sales/); assert.match(await card.locator('.pair', { hasText: 'Builders Golf Tournament' }).textContent(), /May 15.*No sales/); assert.match(await card.locator('.pair').first().textContent(), /Plumbers Golf Classic.*\$6,100/);
    await page.getByRole('button', { name: 'Industry events ↓' }).click(); await page.waitForFunction(() => scrollY > 100);
  },
  'one with no sales can be found in Rules and called an industry event': async (t) => {
    const page = await opened(t, { at: 'rules' }); await page.getByLabel('Find a show').fill('awards'); const row = page.locator('.row', { hasText: 'Widget Awards Dinner' }); await row.getByRole('button', { name: 'Industry event' }).click(); await go(page, 'shows/2026'); await sees(page, '4 events, 2 with sales'); await sees(page, 'Widget Awards Dinner');
  },
  'no industry events: no switch, no list': async (t) => { const page = await opened(t, { more: [] }); await sees(page, 'Sales by month'); assert.equal(await flip(page).count(), 0); await go(page, 'shows/2026'); await head(page, 'By event'); assert.equal(await page.getByText('Industry events').count(), 0); },
  'on a phone: the switch is big enough and nothing scrolls sideways': async (t) => {
    const page = await opened(t, { width: 375 }); for (const at of ['season/2026', 'shows/2026', 'rules', 'report/2026']) { await go(page, at); await page.waitForTimeout(100); assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), at); if (at !== 'rules') assert.ok((await flip(page).boundingBox()).height >= 44); }
  },
});
