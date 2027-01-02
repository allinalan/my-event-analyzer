'use strict';
// Where things are, and what each tier did: the five tabs, the numbers on them, and the way between them.
const assert = require('assert'), { open, run, lands } = require('./serve.cjs'), { yearOf, backup } = require('./made-files.cjs');
const head = (page, text) => page.getByRole('heading', { level: 1, name: text }).waitFor(), go = (page, to) => page.evaluate((t) => { location.hash = t; }, to), at = (page) => page.evaluate(() => location.hash);
const money = (n) => '$' + Math.round(n).toLocaleString('en-US'), tidy = (t) => t.replace(/\s+/g, ' ').trim();
async function opened({ browser, site }, { to = 'season/2026', width = 1280, day = '2026-12-30', one = false } = {}) {
  const page = await open(browser, null, { width, height: width < 500 ? 844 : 900 }); await page.clock.setFixedTime(new Date(day + 'T12:00:00Z')); await page.goto(site.url);
  const last = [[await yearOf(2025, { grow: 0.9 }), '2026-01-04']], now = [[await yearOf(2026, { more: [['Plumbers Golf Classic', '2026-04-14', 6100]] }), '2026-12-30']];
  await page.getByLabel('Open a backup file').setInputFiles(await backup(one ? now : [...last, ...now])); await page.locator('.main-nav').waitFor(); await go(page, to); return page;
}
const numbers = (page, fn, ...a) => page.evaluate(async ([fn, a]) => { const N = await import('/src/numbers.js'), { deviceStore } = await import('/src/store-device.js'); return N[fn]((await deviceStore().open()).state, ...a); }, [fn, a]);
/** What is saved for a show, or null. */
const held = (page, key) => page.evaluate(async (k) => { const { deviceStore } = await import('/src/store-device.js'), s = (await deviceStore().open()).state.shows[k]; return s ? { level: s.level, by: s.by } : null; }, key);
const tab = (page, name) => page.getByRole('navigation', { name: 'Main' }).getByRole('link', { name, exact: true });

run('layout', {
  'a saved copy opens on the Overview, with All In Automation at the top of every screen': async (t) => {
    const page = await opened(t); await page.reload(); await head(page, /^2026 is/);
    for (const to of ['season/2026', 'tiers/2026', 'shows/2026', 'campaigns/2026', 'seasons', 'rules', 'add', 'report/2026']) { await go(page, to); await page.waitForTimeout(60); const mark = page.locator('header.top .brand'); assert.match(await mark.textContent(), /All In Automation Event Analyzer/, to); assert.ok((await mark.boundingBox()).y < 30, to); }
    await page.locator('header.top .brand').click(); await head(page, /^2026 is/); await page.goto(t.site.url + 'privacy.html'); await page.getByText('All In Automation').first().waitFor(); assert.deepEqual(page.problems, []);
  },
  'five tabs: each one says what is in it, opens it, and is lit there': async (t) => {
    const page = await opened(t);
    for (const [name, hint, title] of [['Tiers', 'Elite, Key, Traditional', 'Tiers'], ['Events', 'Every show in one list', 'Events'], ['Campaigns', 'I, II, III and months', 'Campaigns'], ['Files & settings', 'Add a file, change a tier', 'Files & settings'], ['Overview', 'How the year is going', /^2026 is/]]) {
      await page.getByText(hint, { exact: true }).waitFor(); await tab(page, name).click(); await head(page, title); assert.equal(await tab(page, name).getAttribute('aria-current'), 'page', name); assert.equal(await page.locator('.main-nav [aria-current="page"]').count(), 1, name);
    }
    for (const [ask, name] of [['Which shows are my best?', 'Events'], ['What makes a tier strong?', 'Tiers'], ['How did this campaign go?', 'Campaigns'], ['Is a show in the wrong tier?', 'Files & settings']]) { await go(page, 'season/2026'); await page.getByRole('link', { name: new RegExp(ask.replace('?', '\\?')) }).click(); await head(page, name); }
    assert.deepEqual(page.problems, []);
  },
  'the Overview has events, event average, orders and average order, for the season and for every tier': async (t) => {
    const page = await opened(t), s = await numbers(page, 'season', 2026), rows = await numbers(page, 'tiers', 2026), top = tidy(await page.locator('.figures').first().textContent());
    for (const say of [`Events${s.worked}`, `Event average${money(s.each)}`, `Orders${s.orders.toLocaleString('en-US')}`, `Average order${money(s.average)}`]) assert.ok(top.includes(say), `${say} in ${top}`);
    assert.deepEqual((await page.locator('.tiers thead th').allTextContents()).filter(Boolean), ['Tier', 'Events', 'Sales', 'Event average', 'Orders', 'Orders per event', 'Average order']);
    for (const r of rows) { const line = page.locator('.tiers tr.tap', { hasText: r.label }), got = (await line.locator('td .num').allTextContents()).map(tidy); assert.deepEqual(got, [String(r.all.worked), money(r.all.sales), money(r.all.each), r.all.orders.toLocaleString('en-US'), r.all.per.toFixed(1), money(r.all.average)], r.label); }
    assert.match(tidy(await page.locator('.tiers tr.sum').textContent()), new RegExp(`^Everything${s.worked}`));
  },
  'a tap on a tier opens its numbers and only its shows, and a show there opens its story': async (t) => {
    const page = await opened(t), key = (await numbers(page, 'tiers', 2026)).find((r) => r.label === 'Key'), shows = (await numbers(page, 'eventRows', 2026)).filter((r) => r.level === key.id); await page.locator('.tiers tr.tap', { hasText: 'Key' }).click(); await head(page, 'Tiers'); assert.match(await at(page), /tiers\/2026\/l2/);
    const card = page.locator('.one-tier'); await card.getByRole('heading', { name: 'Key' }).waitFor(); assert.ok(tidy(await card.locator('.figures').textContent()).includes(`Average order${money(key.all.average)}`)); assert.equal(await card.locator('.li').count(), Math.min(shows.length, 15));
    await page.getByRole('group', { name: 'Tier' }).getByRole('button', { name: 'Elite' }).click(); await card.getByRole('heading', { name: 'Elite' }).waitFor(); await card.getByRole('link', { name: 'Elm Grove Home Show' }).click(); await page.locator('.story').getByRole('heading', { name: 'Elm Grove Home Show' }).waitFor(); await page.goBack(); await card.getByRole('heading', { name: 'Elite' }).waitFor(); assert.deepEqual(page.problems, []);
  },
  'a heading sorts the list, and a second tap turns it around': async (t) => {
    const page = await opened(t, { to: 'shows/2026' }), rows = (await numbers(page, 'eventRows', 2026)).filter((r) => r.orders), by = page.getByRole('columnheader', { name: 'Average order' }), first = () => page.locator('.li .c-average').first().textContent(), all = rows.map((r) => Math.round(r.average));
    await by.getByRole('button').click(); assert.equal(await first(), money(Math.max(...all))); assert.equal(await by.getAttribute('aria-sort'), 'descending'); await by.getByRole('button').click(); assert.equal(await first(), money(Math.min(...all))); assert.equal(await by.getAttribute('aria-sort'), 'ascending');
  },
  'a wrong tier is fixed right in the list: tap the tier, tap the right one, and undo puts it back': async (t) => {
    const page = await opened(t, { to: 'shows/2026' }), elm = page.locator('.li', { hasText: 'Elm Grove Home Show' }), tag = elm.getByRole('button', { name: 'Elm Grove Home Show is Elite. Change its tier' }), was = await held(page, 'elm grove home show');
    await tag.click(); const pick = page.getByRole('group', { name: 'Tier for Elm Grove Home Show' }); assert.equal(await pick.getByRole('button', { name: 'Elite' }).getAttribute('aria-pressed'), 'true'); await pick.getByRole('button', { name: 'Key' }).click();
    await lands(() => held(page, 'elm grove home show'), { level: 'l2', by: 'you' }); await pick.waitFor({ state: 'detached' }); assert.equal(await at(page), '#shows/2026'); assert.match(await elm.locator('.c-tier').textContent(), /Key/); assert.ok(await elm.locator('.c-tier button').evaluate((e) => e === document.activeElement));
    const said = page.locator('.said-so'); assert.match(tidy(await said.textContent()), /^Elm Grove Home Show is now Key, in every season\./); await said.getByRole('button', { name: 'Undo' }).click(); await lands(() => held(page, 'elm grove home show'), was); assert.match(await elm.locator('.c-tier').textContent(), /Elite/); assert.equal(await said.count(), 0);
    await tag.click(); await page.keyboard.press('Escape'); await pick.waitFor({ state: 'detached' }); await tag.click(); await tag.click(); assert.equal(await pick.count(), 0); await tag.click(); await pick.getByRole('button', { name: 'Elite' }).click(); assert.equal(await pick.count(), 0); await lands(() => held(page, 'elm grove home show'), { level: 'l1', by: 'you' }); assert.equal(await said.count(), 0); assert.deepEqual(page.problems, []);
  },
  'under a tier, a show that does not belong there is moved out in two taps': async (t) => {
    const page = await opened(t, { to: 'tiers/2026/l1' }), card = page.locator('.one-tier'), elm = card.locator('.li', { hasText: 'Elm Grove Home Show' }); await elm.locator('.c-tier button').click(); await page.getByRole('group', { name: 'Tier for Elm Grove Home Show' }).getByRole('button', { name: 'Key' }).click();
    await elm.waitFor({ state: 'detached' }); await page.getByRole('group', { name: 'Tier', exact: true }).getByRole('button', { name: 'Key' }).click(); await elm.waitFor(); await page.locator('.said-so').getByRole('button', { name: 'Undo' }).click(); await elm.waitFor({ state: 'detached' }); assert.deepEqual(page.problems, []);
  },
  'a show a rule decided can be changed by hand, and undo gives it back to the rule': async (t) => {
    const page = await opened(t, { to: 'shows/2026' }); await page.getByLabel('Find a show').fill('plumbers'); const row = page.locator('.li', { hasText: 'Plumbers Golf Classic' }); await row.locator('.c-tier button').click(); await page.locator('.fix').getByText(/golf.* in the name/i).waitFor(); await page.locator('.fix').getByRole('button', { name: 'Traditional' }).click(); await row.locator('.c-tier', { hasText: 'Traditional' }).waitFor();
    await page.locator('.said-so').getByRole('button', { name: 'Undo' }).click(); await row.locator('.c-tier', { hasText: 'Industry' }).waitFor(); assert.equal(await held(page, 'plumbers golf classic'), null); assert.deepEqual(page.problems, []);
  },
  'the top of a story has the tier and a way to change it, and Esc closes one thing at a time': async (t) => {
    const page = await opened(t, { to: 'shows/2026/elm%20grove%20home%20show' }), story = page.locator('.story'), change = story.getByRole('button', { name: /Change its tier/ }), pick = story.getByRole('group', { name: 'Tier for Elm Grove Home Show' });
    assert.ok((await change.boundingBox()).y - (await story.boundingBox()).y < 130); await change.click(); await pick.waitFor(); await page.keyboard.press('Escape'); await pick.waitFor({ state: 'detached' }); assert.equal(await story.count(), 1);
    await change.click(); await pick.getByRole('button', { name: 'Traditional' }).click(); await lands(() => held(page, 'elm grove home show'), { level: 'l3', by: 'you' }); assert.match(await page.locator('.li.on .c-tier').textContent(), /Traditional/); await page.keyboard.press('Escape'); await story.waitFor({ state: 'detached' }); assert.equal(await at(page), '#shows/2026');
  },
  'on a phone: two taps in the list, big enough for a thumb, and the page stays where it was': async (t) => {
    const ctx = await t.browser.newContext({ viewport: { width: 375, height: 667 }, screen: { width: 375, height: 667 }, isMobile: true, hasTouch: true }), page = await open(t.browser, null, { context: ctx }); await page.goto(t.site.url);
    await page.getByLabel('Open a backup file').setInputFiles(await backup([[await yearOf(2026), '2026-12-30']])); await page.locator('.main-nav').waitFor();
    for (const to of ['shows/2026', 'tiers/2026/l3']) {
      await go(page, to); await page.waitForTimeout(350); const row = page.locator('.li').nth(5), tag = row.locator('.c-tier button'), name = await row.locator('.c-name a').textContent(); await tag.scrollIntoViewIfNeeded(); const box = await tag.boundingBox(); assert.ok(box.height >= 44 && box.width >= 44, JSON.stringify(box));
      const y = await page.evaluate(() => scrollY); await tag.tap(); const pick = page.getByRole('group', { name: `Tier for ${name}` }); for (const b of await pick.getByRole('button').all()) { const r = await b.boundingBox(); assert.ok(r.height >= 44 && r.x >= 0 && r.x + r.width <= 375, JSON.stringify(r)); }
      await page.waitForTimeout(300); await pick.locator('[aria-pressed="false"]').first().tap(); const said = page.locator('.said-so'); await said.waitFor(); await page.waitForTimeout(350); const s = await said.boundingBox(), nav = await page.locator('.main-nav').boundingBox(); assert.ok(s.y + s.height <= nav.y && s.x >= 0 && s.x + s.width <= 375, JSON.stringify([s, nav]));
      assert.equal(await at(page), '#' + to); assert.ok(Math.abs(await page.evaluate(() => scrollY) - y) < 130, to); await said.getByRole('button', { name: 'Undo' }).tap(); await said.waitFor({ state: 'detached' }); assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), to);
    }
    assert.deepEqual(page.problems, []); await ctx.close();
  },
  'which industry events count opens from one line, and Esc puts the keyboard back on it': async (t) => {
    const page = await opened(t), line = page.locator('.ask-line'); assert.equal(await page.locator('.pop').count(), 0); await line.focus(); await page.keyboard.press('Enter'); await page.locator('.pop').waitFor(); await page.keyboard.press('Escape'); await page.locator('.pop').waitFor({ state: 'detached' }); assert.ok(await line.evaluate((e) => e === document.activeElement));
    await line.click(); await page.locator('h1').click(); await page.locator('.pop').waitFor({ state: 'detached' });
  },
  'with one season there is nothing to compare, and no screen pretends there is': async (t) => {
    const page = await opened(t, { one: true }); for (const to of ['season/2026', 'tiers/2026', 'shows/2026', 'campaigns/2026', 'report/2026']) { await go(page, to); await page.waitForTimeout(60); const text = await page.textContent('main'); assert.doesNotMatch(text, /NaN|undefined|Infinity|▲|▼|Compared with|null/, to); } assert.deepEqual(page.problems, []);
  },
  'on a phone: no box zooms the page when it is tapped, the whole report fits, and it says phone, not computer': async (t) => {
    const page = await opened(t, { width: 375 });
    for (const to of ['tiers/2026', 'shows/2026', 'rules', 'add']) { await go(page, to); await page.waitForTimeout(80); assert.deepEqual(await page.evaluate(() => [...document.querySelectorAll('input, select, textarea')].filter((e) => e.offsetParent && !['checkbox', 'file'].includes(e.type) && parseFloat(getComputedStyle(e).fontSize) < 16).map((e) => e.outerHTML.slice(0, 80))), [], to); }
    await go(page, 'season/2026'); await head(page, /^2026 is/); assert.equal(await page.locator('h1 .goes-up').evaluate((e) => e.getClientRects().length), 1);
    await go(page, 'report/2026'); await page.locator('.paper').waitFor(); await page.waitForTimeout(80); const fits = () => page.locator('.paper').evaluate((e) => { const r = e.getBoundingClientRect(); return r.left >= 0 && r.right <= innerWidth && r.width > innerWidth * 0.8; }); assert.ok(await fits(), 'upright');
    await page.setViewportSize({ width: 740, height: 375 }); await page.waitForTimeout(120); assert.ok(await fits(), 'sideways'); await page.emulateMedia({ media: 'print' }); assert.equal(await page.locator('.paper').evaluate((e) => getComputedStyle(e).zoom), '1'); assert.deepEqual(page.problems, []);
    const phone = await t.browser.newPage({ viewport: { width: 390, height: 844 }, screen: { width: 390, height: 844 }, isMobile: true, hasTouch: true }); await phone.goto(t.site.url); await phone.getByText(/on this phone/).first().waitFor(); assert.equal(await phone.getByText(/this computer/).count(), 0); await phone.close();
  },
  'on a phone a search moves to the top, clear of the keyboard, and return puts the keyboard away': async (t) => {
    const ctx = await t.browser.newContext({ viewport: { width: 390, height: 664 }, screen: { width: 390, height: 844 }, isMobile: true, hasTouch: true }), page = await open(t.browser, null, { context: ctx }); await page.goto(t.site.url);
    await page.getByLabel('Open a backup file').setInputFiles(await backup([[await yearOf(2026), '2026-12-30']])); await page.locator('.main-nav').waitFor();
    for (const to of ['shows/2026', 'rules']) {
      await go(page, to); const box = page.getByLabel('Find a show'); await box.tap(); await box.pressSequentially('elm'); await page.waitForTimeout(80); const top = (await box.boundingBox()).y; assert.ok(top >= 0 && top < 60, `${to}: ${top}`);
      assert.equal(await box.getAttribute('enterkeyhint'), 'search'); await box.press('Enter'); assert.equal(await box.evaluate((e) => e === document.activeElement), false, to); assert.equal(await box.inputValue(), 'elm');
    }
    assert.deepEqual(page.problems, []); await ctx.close();
  },
  'on a phone the tabs are at the bottom, in reach of a thumb, and never cover the last line': async (t) => {
    const page = await opened(t, { width: 375 }), nav = page.locator('.main-nav'), box = await nav.boundingBox(); assert.ok(Math.abs(box.y + box.height - 844) < 1.5, JSON.stringify(box)); for (const a of await nav.locator('a').all()) { const b = await a.boundingBox(); assert.ok(b.height >= 44 && b.width >= 60, JSON.stringify(b)); }
    await page.evaluate(() => scrollTo(0, document.documentElement.scrollHeight)); await page.waitForTimeout(60); const foot = await page.locator('footer a').boundingBox(); assert.ok(foot.y + foot.height < box.y, `${foot.y} under ${box.y}`); await tab(page, 'Events').click(); await head(page, 'Events'); assert.equal(await page.evaluate(() => scrollY), 0);
    await page.getByLabel('Sort').selectOption({ label: 'Name' }); assert.match((await page.locator('.li').first().textContent()).trim(), /^Blue Ridge/);
  },
});
