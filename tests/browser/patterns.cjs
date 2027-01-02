'use strict';
// One name at two times of the year, and the shows worth a look after a tier is fixed by hand.
const assert = require('assert'), { open, run, lands } = require('./serve.cjs'), { yearOf, backup } = require('./made-files.cjs');
const go = (page, to) => page.evaluate((t) => { location.hash = t; }, to), tidy = (t) => t.replace(/\s+/g, ' ').trim();
const held = (page, key) => page.evaluate(async (k) => { const { deviceStore } = await import('/src/store-device.js'), s = (await deviceStore().open()).state.shows[k]; return s ? { level: s.level, by: s.by } : null; }, key);
const HOME = 'Harbor County Home & Garden Show', KEY = 'harbor county home garden show';
const more = (y) => [[HOME, `${y}-01-10`, 52000], [HOME, `${y}-10-02`, 43000], ['Harbor Lakes Quilt Market', `${y}-03-03`, 5200], ['Summit Lakes Quilt Market', `${y}-04-04`, 5600], ['Harbor County Fair', `${y}-04-10`, 24900, 60, `${y}-04-20`]];
async function opened({ browser, site }, { to = 'shows/2026', width = 1280 } = {}) {
  const page = await open(browser, null, { width, height: width < 500 ? 812 : 900, ...(width < 500 && { touch: true }) }); await page.clock.setFixedTime(new Date('2026-12-30T12:00:00Z')); await page.goto(site.url);
  const file = await backup([[await yearOf(2025, { grow: 0.9, more: more(2025) }), '2026-01-04'], [await yearOf(2026, { more: more(2026) }), '2026-12-30']], (s, S) => { for (const k of ['harbor lakes quilt market', 'summit lakes quilt market']) s = { ...s, shows: { ...s.shows, [k]: { level: 'l3', by: 'guess' } } }; return s; });
  await page.getByLabel('Open a backup file').setInputFiles(file); await page.locator('.main-nav').waitFor(); await go(page, to); await page.getByRole('heading', { level: 1 }).waitFor(); return page;
}
const row = (page, name) => page.locator('.li', { hasText: name });
/** Moves the quilt market to Key, and opens the question about the other one. */
async function asked(page) {
  await page.getByLabel('Find a show').first().fill('quilt'); await row(page, 'Harbor Lakes').locator('.c-tier button').click(); await page.getByRole('group', { name: 'Tier for Harbor Lakes Quilt Market' }).getByRole('button', { name: 'Key' }).click();
  const check = page.locator('.said-so').getByRole('button', { name: /^Check \d like it$/ }); await check.waitFor(); await page.waitForTimeout(300); return check;
}

run('patterns', {
  'January and October are two rows, and can be combined and split again': async (t) => {
    const page = await opened(t), jan = row(page, `${HOME} (Jan)`), oct = row(page, `${HOME} (Oct)`); await jan.waitFor(); await oct.waitFor(); assert.match(tidy(await jan.textContent()), /\$52,000/);
    await jan.getByRole('link').first().click(); const story = page.locator('.story'); await story.getByText('The same show name also runs in Oct.').waitFor(); await story.getByRole('button', { name: 'Combine them' }).click();
    await story.getByRole('heading', { name: HOME, exact: true }).waitFor(); assert.equal(await row(page, HOME).count(), 1); assert.match(tidy(await row(page, HOME).textContent()), /\$95,000/); await story.getByText('Jan and Oct are combined here.').waitFor();
    await story.getByRole('button', { name: 'Split them' }).click(); await oct.waitFor(); await jan.waitFor(); assert.deepEqual(page.problems, []);
  },
  'a tier picked for January leaves October alone': async (t) => {
    const page = await opened(t), was = await held(page, `${KEY}@10`); await row(page, `${HOME} (Jan)`).locator('.c-tier button').click(); await page.getByRole('group', { name: `Tier for ${HOME} (Jan)` }).getByRole('button', { name: 'Traditional' }).click();
    await lands(() => held(page, `${KEY}@1`), { level: 'l3', by: 'you' }); assert.deepEqual(await held(page, `${KEY}@10`), was); assert.deepEqual(page.problems, []);
  },
  'after a fix, a show like it is offered, and nothing moves until it is tapped': async (t) => {
    const page = await opened(t), check = await asked(page); assert.deepEqual(await held(page, 'summit lakes quilt market'), { level: 'l3', by: 'guess' }); await check.click();
    const box = page.locator('.asks'), line = box.locator('.row', { hasText: 'Summit Lakes' }); await line.getByText(/A name like Harbor Lakes Quilt Market/).waitFor(); assert.deepEqual(await line.getByRole('button').allTextContents(), ['Elite', 'Key', 'Traditional'], 'any tier can be the answer'); assert.equal(await line.locator('[aria-pressed="true"]').count(), 0); await line.getByRole('button', { name: 'Key' }).click();
    await lands(() => held(page, 'summit lakes quilt market'), { level: 'l2', by: 'you' }); assert.equal(await line.getByRole('button', { name: 'Key' }).getAttribute('aria-pressed'), 'true'); await box.getByRole('button', { name: 'Done' }).click(); await box.waitFor({ state: 'detached' }); assert.match(await row(page, 'Summit Lakes').locator('.c-tier').textContent(), /Key/); assert.deepEqual(page.problems, []);
  },
  'Not now and Esc change nothing, and it does not ask about that one again': async (t) => {
    const page = await opened(t); await (await asked(page)).click(); const box = page.locator('.asks'); await box.getByRole('button', { name: 'Not now' }).click(); await box.waitFor({ state: 'detached' }); assert.deepEqual(await held(page, 'summit lakes quilt market'), { level: 'l3', by: 'guess' });
    await row(page, 'Harbor Lakes').locator('.c-tier button').click(); await page.getByRole('group', { name: 'Tier for Harbor Lakes Quilt Market' }).getByRole('button', { name: 'Elite' }).click(); await page.locator('.said-so').waitFor(); await page.waitForTimeout(500);
    const again = page.locator('.said-so .more'); if (await again.count()) { await again.click(); assert.equal(await box.locator('.row', { hasText: 'Summit Lakes' }).count(), 0); await page.keyboard.press('Escape'); await box.waitFor({ state: 'detached' }); } assert.deepEqual(page.problems, []);
  },
  'what it sold a day is there where a tier is picked, and in its story': async (t) => {
    const page = await opened(t), fair = row(page, 'Harbor County Fair'); await fair.locator('.c-tier button').click(); await page.locator('.fix').getByText('It sold $2,264 a day over 11 days.').waitFor(); await page.keyboard.press('Escape');
    await fair.getByRole('link').first().click(); assert.match(tidy(await page.locator('.story .trio').textContent()), /Sales per day\s?\$2,264/); await go(page, 'rules'); await page.getByText(/Apr · 11 days · about \$24,900, \$2,264 a day/).first().waitFor(); assert.deepEqual(page.problems, []);
  },
  'the message steps aside when the next tier is opened, so it never covers the choices': async (t) => {
    const page = await opened(t, { width: 375 }); await asked(page); await row(page, 'Summit Lakes').locator('.c-tier button').click(); await page.getByRole('group', { name: 'Tier for Summit Lakes Quilt Market' }).waitFor(); await page.locator('.said-so').waitFor({ state: 'detached', timeout: 2000 }); assert.deepEqual(page.problems, []);
  },
  'Undo still works on a message that offers more': async (t) => {
    const page = await opened(t); await asked(page); await page.locator('.said-so').getByRole('button', { name: 'Undo' }).click(); await lands(() => held(page, 'harbor lakes quilt market'), { level: 'l3', by: 'guess' }); assert.equal(await page.locator('.said-so').count(), 0); assert.deepEqual(page.problems, []);
  },
  'on a phone both fit above the tabs, with room to tap': async (t) => {
    const page = await opened(t, { width: 375 }), check = await asked(page), nav = await page.locator('.main-nav').boundingBox(), inside = async (of) => { const b = await page.locator(of).boundingBox(); assert.ok(b.x >= 0 && b.x + b.width <= 375 && b.y >= 0 && b.y + b.height <= nav.y, `${of} ${JSON.stringify([b, nav])}`); };
    await inside('.said-so'); await check.click(); await page.locator('.asks').waitFor(); await page.waitForTimeout(400); await inside('.asks'); for (const b of await page.locator('.asks button').all()) assert.ok((await b.boundingBox()).height >= 36, await b.textContent());
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)); assert.deepEqual(page.problems, []);
  },
});
