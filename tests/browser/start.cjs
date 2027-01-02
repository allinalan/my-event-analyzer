'use strict';
const assert = require('assert'), { open, run } = require('./serve.cjs'), { fakeGoogle } = require('./fake-google.cjs');
const checks = {};
for (const width of [1280, 375]) for (const google of [true, false]) checks[`the start page at ${width} wide, ${google ? 'with' : 'without'} Google`] = async ({ browser, site }) => {
  const context = await browser.newContext({ viewport: { width, height: 900 } }); if (google) await fakeGoogle().into(context);
  const page = await open(browser, site.url, { context });
  await page.waitForSelector('h1', { timeout: 5000 });
  assert.equal(await page.textContent('h1'), 'See your whole show season in one place');
  assert.ok(await page.getByRole('button', { name: 'Start my copy' }).isVisible());
  assert.equal(await page.getByText('You sign in with Google, and it makes one private file in your own Google Drive.').count(), google ? 1 : 0);
  assert.equal(await page.getByRole('button', { name: 'Keep it on this computer' }).count(), google ? 1 : 0);
  assert.match(await page.textContent('footer'), /A free gift from Alan Hernandez\. Not made by Vector Marketing or CUTCO\./);
  for (const name of ['This is only as accurate as your file and your tiers', 'Your numbers stay with you']) assert.ok(await page.getByRole('region', { name }).getByRole('heading', { level: 2, name }).isVisible(), name);
  assert.equal(await page.getByText('You pick where they live').count(), google ? 1 : 0);
  const fine = await page.textContent('footer'); for (const say of ['as is', "never receives or holds them, and isn't responsible for them", 'This is not an official CUTCO or Vector page.']) assert.ok(fine.includes(say), say);
  const words = await page.textContent('main'); for (const say of ['our best guess', 'the day you exported it', "can't see your numbers"]) assert.ok(words.includes(say), say);
  assert.equal(await page.evaluate(() => fetch('https://example.com').then(() => 'open', () => 'blocked')), 'blocked');
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true, 'no sideways scroll');
  const small = await page.$$eval('button, a[href]', (all) => all.filter((b) => b.offsetParent && !b.closest('p, footer') && b.getBoundingClientRect().height < 44).map((b) => b.textContent));
  assert.deepEqual(small, [], 'every button is at least 44 tall');
  assert.deepEqual(page.problems, []);
  if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/start-${width}${google ? '' : '-no-google'}.png`, fullPage: true });
};
Object.assign(checks, {
  'the privacy page: one tap from every screen, and it says what is kept and where': async ({ browser, site }) => {
    for (const width of [1280, 375]) {
      const page = await open(browser, site.url, { width }); await page.getByRole('link', { name: 'Privacy' }).click(); await page.getByRole('heading', { level: 1, name: 'What this keeps, and where' }).waitFor();
      const text = await page.textContent('body'); for (const say of ['Alan never gets your numbers', 'My Event Analyzer.json', 'only the file it made', 'myaccount.google.com/connections', 'A free gift from Alan Hernandez. Not made by Vector Marketing or CUTCO.']) assert.ok(text.includes(say), say);
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true); assert.equal(await page.locator('script').count(), 0); assert.equal(await page.getByRole('link', { name: 'support@allinautomation.com' }).getAttribute('href'), 'mailto:support@allinautomation.com'); await page.getByRole('link', { name: 'Back to the analyzer' }).click(); await page.getByRole('button', { name: 'Start my copy' }).waitFor(); assert.deepEqual(page.problems, []);
    }
  },
});
run('start', checks);
