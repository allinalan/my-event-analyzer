import test from 'node:test';
import assert from 'node:assert/strict';
import { eventId, cleanName, showKey, titleOf, alike } from '../src/names.js';

const same = (a, b) => assert.equal(showKey(a), showKey(b));
const apart = (a, b) => assert.notEqual(showKey(a), showKey(b));

test('the event number is the one in front of the name', () => {
  assert.equal(eventId('00094424 - Elm Grove Fair'), '00094424');
  assert.equal(eventId('az1234 – Elm Grove Fair'), 'AZ1234');
  assert.equal(eventId('Elm Grove 2026 - Fair'), null);
  assert.equal(eventId(null), null);
});

test('the clean name drops the number and extra spaces', () => {
  assert.equal(cleanName('00094424 -  Elm Grove  Fair '), 'Elm Grove Fair');
  assert.equal(cleanName('Elm Grove Fair'), 'Elm Grove Fair');
});

test('the same show in another year has the same key', () => {
  same('00094424 - 18th Annual Riverside Home & Garden Show 2025', '00101 - Riverside Home and Garden Show');
  same('1 - Cedar Falls Balloon Festival', '2 - Cedar Falls Balloon Fest');
  same("1 - Tri-Town Home Show July 24'", '2 - Tri Town Home Show Aug');
  same('1 - St. Mary’s Craft Fair', "2 - St Mary's Craft Fair");
});

test('different shows have different keys', () => {
  apart('1 - Elm Grove Spring Fair', '1 - Elm Grove Fall Fair');
  apart('1 - Fall Fest', '1 - Spring Fest');
  apart('1 - Riverside Home Expo', '1 - Riverside Home Show');
  apart('1 - May Day Parade', '1 - Day Parade');
});

test('a key is never empty or a scrap', () => {
  assert.equal(showKey('1 - 4th of July'), '4th of july');
  assert.equal(showKey('1 - 2026'), '2026');
  assert.equal(showKey('1 - Feria de Otoño'), 'feria de otoño');
});

test('a short or holiday name with the year in it is still the same show next year', () => {
  same('1 - 4th of July 2025', '2 - 4th of July 2026'); same('1 - NFR 2025', '2 - NFR 2026'); same('1 - 2025 Expo', '2 - Expo'); same('1 - 4th of July', '2 - 2026 4th of July');
});

test('the title leaves out a date in front, and the month too when it goes by several', () => {
  assert.equal(titleOf(['12/19 Mill Pond Family Market']), 'Mill Pond Family Market');
  assert.equal(titleOf(['4/28 - Riverside Craft Fair']), 'Riverside Craft Fair');
  assert.equal(titleOf(['Lakeview Swap Meet - October', 'Lakeview Swap Meet - November']), 'Lakeview Swap Meet');
  assert.equal(titleOf(["Lakeview Swap Meet Dec 24'", "Lakeview Swap Meet Nov 24'"]), 'Lakeview Swap Meet');
  assert.equal(titleOf(['Lakeview Fair November', 'Lakeview Fair November']), 'Lakeview Fair November');
  assert.deepEqual(['12/19', '4th of July Fair', 'May Day Fair'].map((n) => titleOf([n])), ['12/19', '4th of July Fair', 'May Day Fair']);
  assert.equal(titleOf(['November', 'October']), 'October');
});

test('two names are alike when most of their words are the same', () => {
  for (const [a, b] of [['Pine Valley Harvest Wine Festival', 'Pine Valley Harvest Wine & Music Fest'], ['Highland County Home & Garden Expo', 'Highland County Home and Garden Show 2025']]) assert.ok(alike(a, b) >= 0.6, `${a} / ${b}`);
  for (const [a, b] of [['Riverside Home Show', 'Lakeview Auto Expo'], ['Harbor Home Show', 'Harbor Living Expo'], ['Cedar Falls Spring Wine Fest', 'Cedar Falls Fall Wine Fest'], ['4th of July', 'May Day']]) assert.ok(alike(a, b) < 0.6, `${a} / ${b}`);
});
