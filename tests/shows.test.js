import test from 'node:test';
import assert from 'node:assert/strict';
import { emptyState, addFile, setShow, addRule, removeRule, joinShows, unjoin, setCost } from '../src/state.js';
import { worked, keyOf, kindOf, levelOf, showList, costOf, alsoCalled } from '../src/shows.js';
import { byEvent } from '../src/numbers.js';
import { ev, file } from './made-up.js';

const has = (...events) => addFile(emptyState(), file(events)).state;

test('worked means sales or orders', () => {
  assert.deepEqual([[0, 0], [0, 1], [-50, 0], [900, 2]].map(([t, o]) => worked(ev('1', 'A', '2026-01-01', t, o))), [false, true, true, true]);
});

test('the four groups are not shows; words match whole, with or without s', () => {
  const s = has(ev('1', 'Sharpening Service Event', '2026-01-01', 100), ev('2', 'Riverbend Malls', '2026-01-02', 200), ev('3', 'Small Town Fair', '2026-01-03', 300), ev('4', 'Mallard Fest', '2026-01-04', 400), ev('5', 'Keller Williams Lunch', '2026-01-05', 500), ev('6', 'Realtors Breakfast', '2026-01-06', 600));
  assert.deepEqual(showList(s).map((x) => x.name), ['Mallard Fest', 'Small Town Fair']);
  assert.deepEqual(['sharpening service event', 'riverbend malls', 'small town fair', 'keller williams lunch', 'realtors breakfast'].map((k) => kindOf(s, k)), ['service', 'mall', 'show', 'realtor', 'realtor']);
});

test('a rule word is read the way a name is: Festival finds Fest, & and capitals do not matter', () => {
  const s = has(ev('1', 'Cedar Falls Balloon Fest', '2026-01-01', 100), ev('2', 'Riverside Home and Garden Show', '2026-01-02', 200), ev('3', 'Festive Lights', '2026-01-03', 300));
  assert.equal(levelOf(addRule(s, 'Festival', 'l1'), 'cedar falls balloon fest').level, 'l1'); assert.equal(levelOf(addRule(s, 'Festival', 'l1'), 'festive lights'), null);
  assert.equal(levelOf(addRule(s, 'Home & Garden', 'l2'), 'riverside home garden show').level, 'l2');
});

test('a guess never replaces your own pick', () => {
  const s = setShow(setShow(emptyState(), 'a fair', 'l1', 'you'), 'a fair', 'l3', 'guess'); assert.deepEqual(s.shows, { 'a fair': { level: 'l1', by: 'you' } });
});

test('your own pick beats a rule, a rule beats a guess', () => {
  let s = setShow(has(ev('1', 'Desert Expo', '2026-01-01', 100)), 'desert expo', 'l3', 'guess');
  assert.deepEqual(levelOf(s, 'desert expo'), { level: 'l3', by: 'guess' });
  s = addRule(s, 'expo', 'l2'); assert.deepEqual(levelOf(s, 'desert expo'), { level: 'l2', by: 'rule' });
  s = setShow(s, 'desert expo', 'l1', 'you'); assert.deepEqual(levelOf(s, 'desert expo'), { level: 'l1', by: 'you' });
  assert.equal(levelOf(has(ev('1', 'Desert Expo', '2026-01-01', 100)), 'desert expo'), null);
});

test('when two rules match, the newest wins; removing it goes back', () => {
  const s = addRule(addRule(has(ev('1', 'Desert Home Expo', '2026-01-01', 100)), 'home', 'l1'), 'expo', 'l2');
  assert.equal(levelOf(s, 'desert home expo').level, 'l2'); assert.equal(levelOf(removeRule(s, 'expo'), 'desert home expo').level, 'l1');
});

test('"Not a show" by hand beats every rule, and a level by hand beats a group word', () => {
  let s = has(ev('1', 'Broker Class', '2026-01-01', 100), ev('2', 'Armed Services Expo', '2026-01-02', 200));
  s = setShow(setShow(addRule(s, 'class', 'l1'), 'broker class', 'realtor', 'you'), 'armed services expo', 'l1', 'you');
  assert.deepEqual([kindOf(s, 'broker class'), kindOf(s, 'armed services expo')], ['realtor', 'show']);
  assert.deepEqual(showList(s).map((x) => x.key), ['armed services expo']);
});

test('a show worked 10 times in 2025 and 10 in 2026 is one show', () => {
  const many = [2025, 2026].flatMap((y) => Array.from({ length: 10 }, (_, i) => ev(`${y}${i}`, `Sunday Swap Meet ${y}`, `${y}-${String(i + 1).padStart(2, '0')}-07`, 100 * (i + 1))));
  const [x, ...rest] = showList(has(...many)); assert.deepEqual(rest, []);
  assert.deepEqual([x.key, x.name, x.x, x.n, x.dates, x.seasons, x.month], ['sunday swap meet', 'Sunday Swap Meet 2026', 550, 10, 20, 2, 9]);
  assert.equal(showList(has(...many), 2025)[0].dates, 10);
});

test('showList is biggest first and leaves out what was only booked', () => {
  const s = has(ev('1', 'Small Fair', '2026-01-01', 100), ev('2', 'Big Fair', '2026-01-02', 900), ev('3', 'Booked Fair', '2026-12-29', 0, 0));
  assert.deepEqual(showList(s).map((x) => x.name), ['Big Fair', 'Small Fair']);
});

test('joined shows are one show; unjoin gives everything back', () => {
  const before = setCost(setCost(setShow(setShow(has(ev('1', 'Harbor Home Show', '2025-03-03', 1000), ev('2', 'Harbor Living Expo', '2026-03-03', 3000)), 'harbor home show', 'l1', 'you'), 'harbor living expo', 'l3', 'guess'), 2026, 'harbor home show', 10), 2026, 'harbor living expo', 200);
  const s = joinShows(before, 'harbor home show', 'harbor living expo');
  assert.deepEqual(showList(s).map((x) => [x.key, x.name, x.dates, x.x]), [['harbor living expo', 'Harbor Living Expo', 2, 2000]]);
  assert.equal(keyOf(s, s.events['1']), 'harbor living expo');
  assert.deepEqual(levelOf(s, 'harbor living expo'), { level: 'l1', by: 'you' }, 'a pick of yours on either name counts');
  assert.equal(costOf(s, 2026, 'harbor living expo'), 210); assert.equal(costOf(s, 2025, 'harbor living expo'), null);
  assert.equal(costOf(setCost(s, 2026, 'harbor living expo', 300), 2026, 'harbor living expo'), 300, 'typing a new cost replaces both');
  const back = unjoin(s, 'harbor home show'); assert.equal(showList(back).length, 2); assert.equal(levelOf(back, 'harbor living expo').level, 'l3');
});

test('a joined show says what else it is called, and which name splits it off', () => {
  const s = joinShows(addFile(emptyState(), file([ev('1', 'Harbor Home Show', '2025-03-03', 5), ev('2', 'Harbor Living Expo', '2026-03-03', 5)])).state, 'harbor home show', 'harbor living expo');
  assert.deepEqual(alsoCalled(s, 'harbor living expo', 'Harbor Living Expo'), [{ key: 'harbor home show', name: 'Harbor Home Show' }]);
  const back = joinShows(addFile(emptyState(), file([ev('1', 'Harbor Home Show', '2027-03-03', 5), ev('2', 'Harbor Living Expo', '2026-03-03', 5)])).state, 'harbor home show', 'harbor living expo');
  assert.deepEqual(alsoCalled(back, 'harbor living expo', 'Harbor Home Show'), [{ key: 'harbor home show', name: 'Harbor Living Expo' }]);
  assert.deepEqual(alsoCalled(emptyState(), 'x', 'X'), []);
});

test('malls and realtors are known by the names they really go by', () => {
  const names = { mall: ['Lakeview Fashion Square', 'Northgate Fashion Center', 'Highland Towne Center', 'Riverbend Kiosk'], realtor: ['KW Lakeview', 'Remax Northgate', 'RE/MAX Highland', 'Oak Tree Real Estate'], show: ['Old Town Center Art Fair', 'Lakeview Fashion Expo', 'Highland Community Center Craft Fair'] };
  const s = has(...Object.values(names).flat().map((n, i) => ev(String(i + 1), n, '2026-01-01', 100)));
  for (const [kind, list] of Object.entries(names)) for (const n of list) assert.equal(kindOf(s, keyOf(s, { name: n })), kind, n);
});

test('a market with a date in every name goes by its own name', () => {
  const s = has(ev('1', '1/24 Mill Pond Family Market', '2026-01-24', 100), ev('2', '12/19 Mill Pond Family Market', '2026-12-19', 200)), [x] = showList(s);
  assert.deepEqual([x.name, x.dates], ['Mill Pond Family Market', 2]); assert.equal(byEvent(s, 2026)[0].name, 'Mill Pond Family Market');
  const j = joinShows(has(ev('1', '1/24 Mill Pond Market', '2026-01-24', 100), ev('2', 'Pond Side Market - June', '2026-06-19', 200)), 'mill pond market', 'pond side market');
  assert.deepEqual([showList(j)[0].name, alsoCalled(j, showList(j)[0].key, showList(j)[0].name).map((a) => a.name)], ['Pond Side Market - June', ['Mill Pond Market']]);
});
