'use strict';
// Serves this folder to a real browser for the tests. Nothing here ships.
const http = require('http'), fs = require('fs'), path = require('path'), assert = require('assert'), { isDeepStrictEqual } = require('util');
const ROOT = path.join(__dirname, '..', '..');
const TYPE = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml' };

function serve() {
  return new Promise((done) => {
    const server = http.createServer((req, res) => {
      const at = path.join(ROOT, decodeURIComponent(req.url.split('?')[0]).replace(/\/$/, '/index.html'));
      // the tests never use the real Client ID; fake-google.cjs puts in a made-up one where a test wants Google
      if (at === path.join(ROOT, 'src', 'config.js')) { res.writeHead(200, { 'content-type': TYPE['.js'] }); return res.end("export const GOOGLE_CLIENT_ID = ''; export const ADDRESS = 'https://example.com/';"); }
      if (!at.startsWith(ROOT) || !fs.existsSync(at)) { res.writeHead(404); return res.end(); }
      res.writeHead(200, { 'content-type': (TYPE[path.extname(at)] || 'application/octet-stream') + '; charset=utf-8', 'cache-control': 'no-store' });
      res.end(fs.readFileSync(at));
    }).listen(0, '127.0.0.1', () => done({ url: `http://127.0.0.1:${server.address().port}/`, close: () => server.close() }));
  });
}

/** Opens a page at a width and keeps every page error in page.problems. */
async function open(browser, url, { width = 1280, height = 900, context } = {}) {
  const ctx = context || await browser.newContext({ viewport: { width, height }, acceptDownloads: true });
  const page = await ctx.newPage();
  page.setDefaultTimeout(5000);
  page.problems = [];
  page.on('pageerror', (e) => page.problems.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error' && !/example\.com|ERR_INTERNET_DISCONNECTED|status of 40[134]/.test(m.text())) page.problems.push(m.text()); });
  if (url) await page.goto(url);
  return page;
}

/** Waits for look() to give what is expected: a save lands a moment after the screen changes. Fails if it never does. */
async function lands(look, want, ms = 3000) {
  for (const end = Date.now() + ms; ; await new Promise((r) => setTimeout(r, 25))) {
    const got = await look(); if (isDeepStrictEqual(got, want)) return;
    if (Date.now() > end) assert.deepStrictEqual(got, want);
  }
}

/** Runs named checks, four at a time (each opens its own browser window), and says which failed. ONLY=words picks some. */
async function run(name, checks) {
  const { chromium } = require('playwright');
  const site = await serve(), browser = await chromium.launch(), only = process.env.ONLY;
  const todo = Object.entries(checks).filter(([say]) => !only || say.includes(only)), count = todo.length;
  let bad = 0;
  await Promise.all([1, 2, 3, 4].map(async () => {
    for (let next; (next = todo.shift()); ) {
      const [say, fn] = next;
      try { await fn({ browser, site }); console.log('ok   ' + name + ': ' + say); }
      catch (e) { bad++; console.log('FAIL ' + name + ': ' + say + '\n     ' + String(e.message).split('\n').slice(0, 12).join('\n     ')); }
    }
  }));
  await browser.close(); site.close();
  console.log(bad ? `${bad} failed` : `all ${count} passed`);
  process.exitCode = bad ? 1 : 0;
}

module.exports = { serve, open, run, lands };
