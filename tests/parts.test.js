// A show under one name that runs at different times of the year is a show for each time. A market that runs all year stays one.
import test from 'node:test';
import assert from 'node:assert/strict';
import { addFile, addRule, emptyState, joinShows, parseState, removeSeason, setCost, setCounted, setShow, undoLast, unjoin } from '../src/state.js';
import { everyShow, keyOf, levelOf, partsOf, showList, costOf } from '../src/shows.js';
import { byEvent } from '../src/numbers.js';
import { ev, file } from './made-up.js';

const K = 'harbor county home garden show';
const named = (y, days, name = 'Harbor County Home & Garden Show', x = 50000) => days.map((d, i) => ev(`${y}${d.replace('-', '')}${i}`, name, `${y}-${d}`, x - i * 1000));
const add = (s, events, exported) => addFile(s, file(events, exported)).state;
const both = () => add(add(emptyState(), named(2025, ['01-10', '09-26']), '2026-01-05'), named(2026, ['01-09', '10-02']));
const keys = (s) => showList(s).map((x) => x.key).sort();
/** A file as it was saved before shows were split. */
const old = (s, over) => JSON.stringify({ ...s, v: 1, events: Object.fromEntries(Object.entries(s.events).map(([id, { part, ...e }]) => [id, e])), ...over });

test('January and October are two shows, each against its own last year', () => {
  const s = both(); assert.deepEqual(keys(s), [`${K}@1`, `${K}@9`]);
  const rows = byEvent(s, 2026); assert.deepEqual(rows.map((r) => [r.name, r.now, r.before, r.dates]), [['Harbor County Home & Garden Show (Jan)', 50000, 50000, 1], ['Harbor County Home & Garden Show (Oct)', 49000, 49000, 1]]);
  assert.deepEqual(partsOf(s, `${K}@1`), [`${K}@1`, `${K}@9`]);
});
test('a market most months, two weekends in a row, and a show that only moved are each still one show', () => {
  for (const days of [['01-04', '03-04', '06-04', '11-04'], ['04-03', '04-17'], ['12-28', '01-04']]) assert.deepEqual(keys(add(emptyState(), named(2026, days))), [K], days.join());
  assert.deepEqual(keys(add(add(emptyState(), named(2025, ['03-08']), '2026-01-05'), named(2026, ['10-10']))), [K]);
});
test('a booking that sold nothing does not split a show', () => {
  assert.deepEqual(keys(add(emptyState(), [ev('1', 'Harbor Fair', '2026-03-05', 900), ev('2', 'Harbor Fair', '2026-10-05', 0, 0)])), ['harbor fair']);
});
test('with three dates, combining two leaves the months on, so they can be told apart', () => {
  const s = add(emptyState(), named(2026, ['01-10', '05-10', '09-26'])), two = joinShows(s, `${K}@9`, `${K}@1`); assert.deepEqual(showList(two).map((x) => x.name).sort(), ['Harbor County Home & Garden Show (May)', 'Harbor County Home & Garden Show (Sep)']);
  assert.deepEqual(showList(joinShows(two, `${K}@5`, `${K}@1`)).map((x) => x.name), ['Harbor County Home & Garden Show']);
});
test('a month already in the name is not said twice', () => {
  const s = add(emptyState(), [ev('1', 'Harbor Fair - March', '2026-03-05', 900), ev('2', 'Harbor Fair - October', '2026-10-05', 800)]); assert.deepEqual(showList(s).map((x) => x.name), ['Harbor Fair - March', 'Harbor Fair - October']);
});
test('service events and the like are never split', () => {
  assert.deepEqual(everyShow(add(emptyState(), named(2026, ['01-10', '09-26'], 'Harbor Service Event'))).map((x) => x.key), ['harbor service event']);
  const golf = add(emptyState(), named(2026, ['02-10', '09-26'], 'Plumbers Golf Classic')); assert.deepEqual(everyShow(golf).map((x) => x.key), ['plumbers golf classic']);
});
test('a copy saved before this opens with every tier, cost and check still there', () => {
  const s = both(), was = JSON.parse(old(s, { shows: { [K]: { level: 'l1', by: 'you' } }, costs: { 2026: { [K]: 3000 } }, counted: { [K]: true } })), now = parseState(JSON.stringify(was));
  assert.deepEqual([`${K}@1`, `${K}@9`].map((k) => levelOf(now, k)), [{ level: 'l1', by: 'you' }, { level: 'l1', by: 'guess' }], 'the bigger one is what they picked, the other follows it');
  assert.equal(costOf(now, 2026, `${K}@1`) + costOf(now, 2026, `${K}@9`), 3000); assert.deepEqual(now.counted, { [`${K}@1`]: true, [`${K}@9`]: true }); assert.equal(now.shows[K], undefined);
  assert.deepEqual(parseState(JSON.stringify(now)), now, 'opening it again changes nothing'); assert.equal(now.v, 3, 'a page still open on the old version says to reload');
});
test('a pick made by hand beats a rule for every date it was made for', () => {
  const s = addRule(both(), 'harbor', 'l3'), now = parseState(old(s, { shows: { [K]: { level: 'l1', by: 'you' } } })); for (const k of keys(now)) assert.equal(levelOf(now, k).level, 'l1');
});
test('tiers stay put when another year is added, and the same file twice changes nothing', () => {
  let s = setShow(setShow(both(), `${K}@1`, 'l1', 'you'), `${K}@9`, 'l2', 'you'); const y24 = named(2024, ['01-12', '04-19', '09-27']); s = add(s, y24, '2025-01-05');
  assert.deepEqual(keys(s), [`${K}@1`, `${K}@4`, `${K}@9`]); assert.equal(levelOf(s, `${K}@1`).level, 'l1'); assert.equal(levelOf(s, `${K}@9`).level, 'l2'); assert.deepEqual(keys(add(s, y24, '2025-01-06')), keys(s)); assert.deepEqual(add(s, y24, '2025-01-06').shows, s.shows);
  const less = undoLast(s); assert.deepEqual(keys(less), [`${K}@1`, `${K}@9`]); assert.equal(levelOf(less, `${K}@9`).level, 'l2');
});
test('one that turns into a market is one show again and keeps the tier picked for it', () => {
  let s = setCost(setShow(both(), `${K}@9`, 'l2', 'you'), 2026, `${K}@9`, 700); s = add(s, named(2024, ['01-05', '04-05', '07-05', '10-05']), '2025-01-05'); assert.deepEqual(keys(s), [K]); assert.deepEqual(levelOf(s, K), { level: 'l2', by: 'you' }); assert.equal(costOf(s, 2026, K), 700); assert.equal(s.v, 1);
});
test('the dates can be combined by hand, stay combined with the next file, and split again', () => {
  let s = joinShows(both(), `${K}@9`, `${K}@1`); assert.deepEqual(keys(s), [`${K}@1`]); assert.equal(showList(s)[0].name, 'Harbor County Home & Garden Show'); s = add(s, named(2024, ['01-12', '09-27']), '2025-01-05'); assert.deepEqual(keys(s), [`${K}@1`]);
  s = unjoin(s, `${K}@9`); assert.deepEqual(keys(s), [`${K}@1`, `${K}@9`]);
});
test('one joined to another name by hand is left as they had it', () => {
  const was = JSON.parse(old(both(), { same: { 'old harbor show': K } })), s = parseState(JSON.stringify(was)); assert.deepEqual(keys(s), [K]);
});
test('a season taken out and put back keeps the tiers of both dates', () => {
  let s = setShow(setShow(both(), `${K}@1`, 'l1', 'you'), `${K}@9`, 'l2', 'you'); s = removeSeason(removeSeason(s, 2025), 2026); s = add(s, named(2026, ['01-09', '10-02'])); const by = Object.fromEntries(showList(s).map((x) => [x.month, levelOf(s, x.key).level])); assert.deepEqual(by, { 0: 'l1', 9: 'l2' });
});
test('every event still belongs to a show that is listed', () => { const s = both(), all = new Set(keys(s)); for (const e of Object.values(s.events)) assert.ok(all.has(keyOf(s, e))); });
