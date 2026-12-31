import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { GOOGLE_CLIENT_ID, ADDRESS } from '../src/config.js';

test('the site has Google\'s Client ID, whole, and its own address', () => {
  assert.match(GOOGLE_CLIENT_ID, /^\d+-[a-z0-9]{32}\.apps\.googleusercontent\.com$/);
  assert.equal(ADDRESS, 'https://analyzer.allinautomation.com/');
});

test('no client secret sits next to it', () => {
  assert.doesNotMatch(readFileSync(new URL('../src/config.js', import.meta.url), 'utf8'), /GOCSPX|client_?secret/i);
});
