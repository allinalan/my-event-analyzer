import test from 'node:test';
import assert from 'node:assert/strict';
import { emptyState, addFile, whichDivision, addDivision, nameDivision, removeDivision, removeSeason, only, undoLast, parseState, setShow, setCost, joinShows, takeOut } from '../src/state.js';
import { season, byEvent, finished, campaigns, fair } from '../src/numbers.js';
import { costOf, levelOf } from '../src/shows.js';
import { newYear } from '../src/quiz.js';
import { toSheets } from '../src/excel-out.js';
import { ev, file } from './made-up.js';

const two = (n) => String(n).padStart(2, '0'), NAMES = 'Alder Birch Cedar Dogwood Elm Fir Ginkgo'.split(' '), sum = (l) => l.reduce((t, e) => t + e.sales.total, 0);
/** Division d's year: a show a month with its own names, a "Home Show" every division has, and a booking with no sales yet. */
const year = (d, y, k = 1) => [...Array.from({ length: 12 }, (_, m) => ev(`${d}${y}${two(m)}`, `${NAMES[d - 1]} ${'Lake River Hill Valley Forest Prairie Harbor Canyon Meadow Island Desert Summit'.split(' ')[m]} Fair`, `${y}-${two(m + 1)}-10`, 1000 * k * (m + d))),
  ev(`${d}${y}90`, 'Home Show', `${y}-03-15`, 5000 * d * k), ev(`${d}${y}91`, `${NAMES[d - 1]} Someday Expo`, `${y}-06-20`, 0, 0)];
/** Seven divisions, or as many as asked, made the way a person does it: each file asked about, or known. */
function drop(state, d, y, { exported = `${y}-12-31`, events = year(d, y) } = {}) {
  const f = file(events, exported), to = whichDivision(state, f);
  if (to.div) return addFile(state, f, to.div).state;
  assert.ok(to.ask, 'asks');
  const there = state.divisions.find((x) => x.name === NAMES[d - 1]);
  const s = there ? state : addDivision(state, NAMES[d - 1]);
  return addFile(s, f, there?.id ?? s.divisions.at(-1).id).state;
}
const start = () => nameDivision(drop(emptyState(), 1, 2026), 'd1', NAMES[0]);
const all = (ds, ys, s = start()) => ys.reduce((a, y) => ds.reduce((b, d) => drop(b, d, y), a), s);
const SEVEN = [1, 2, 3, 4, 5, 6, 7];

test('seven divisions, three years, in a mixed order, twice: every total is the sum of its files', () => {
  const order = [2026, 2024, 2025].flatMap((y) => [...SEVEN].sort((a, b) => ((a * 3 + y) % 7) - ((b * 3 + y) % 7)).map((d) => [d, y]));
  let s = start(); for (const [d, y] of order) s = drop(s, d, y); const once = s; for (const [d, y] of order.reverse()) s = drop(s, d, y);
  assert.equal(s.divisions.length, 7); assert.equal(Object.keys(s.events).length, 7 * 3 * 14); assert.deepEqual(s.events, once.events);
  for (const y of [2024, 2025, 2026]) { assert.equal(season(s, y).sales, SEVEN.reduce((t, d) => t + sum(year(d, y)), 0)); for (const d of SEVEN) assert.equal(season(only(s, s.divisions.find((x) => x.name === NAMES[d - 1]).id), y).sales, sum(year(d, y))); }
});

test('a repeat of any division goes to its own place without asking', () => {
  const s = all(SEVEN, [2026]); for (const [i, d] of SEVEN.entries()) assert.deepEqual(whichDivision(s, file(year(d, 2026))), { div: s.divisions[i].id });
});
test('one division adding another year is never asked', () => assert.deepEqual(whichDivision(start(), file(year(1, 2025))), { div: 'd1' }));
test('a division nobody has seen is asked about, and another year of a known one lists it first', () => {
  const s = all([1, 2, 3], [2026]); assert.deepEqual(whichDivision(start(), file(year(2, 2026))), { ask: ['d1'] });
  const asked = whichDivision(s, file(year(3, 2025))); assert.equal(asked.ask[0], 'd3'); assert.equal(asked.ask.length, 3);
});
test('the first file of all is not asked about', () => assert.deepEqual(whichDivision(emptyState(), file(year(1, 2026))), { div: 'd1' }));
test('a file holding several divisions is refused', () => assert.deepEqual(whichDivision(all([1, 2], [2026]), file([...year(1, 2026), ...year(2, 2026)])).mixed, ['d1', 'd2']));

test("another division's file leaves the first one's bookings, dates and missing events alone", () => {
  const s = addDivision(start(), 'Birch'), { state, summary } = addFile(s, file(year(2, 2026).filter((e) => e.month < 8), '2026-08-31'), 'd2');
  assert.ok(state.events['1202691'], 'the booking with no sales is still here'); assert.deepEqual([summary.missing, summary.doubt, summary.added], [[], null, 10]);
  assert.deepEqual([finished(state, 2026, 'd1'), finished(state, 2026, 'd2'), finished(state, 2026)], [12, 8, 8]);
});
test('an event number already in another division is kept once, there, with the newer numbers', () => {
  const s = addDivision(start(), 'Birch'), shared = ev('1202600', 'Alder Lake Fair', '2026-01-10', 7777), { state, summary } = addFile(s, file([...year(2, 2026), shared], '2027-01-02'), 'd2');
  assert.deepEqual(summary.elsewhere, ['1202600']); assert.equal(state.events['1202600'].sales.total, 7777); assert.equal(state.events['1202600'].div, undefined);
  assert.equal(Object.keys(state.events).length, 28);
  assert.equal(addFile(s, file([...year(2, 2026), shared], '2026-06-30'), 'd2').state.events['1202600'].sales.total, 1000, 'an older file from the other division never puts old numbers back');
});
test('events with no number, same name and day, in two divisions are two events', () => {
  const e = (x) => ({ ...ev('home show|2026-03-14', 'Home Show', '2026-03-14', x) });
  const s = addFile(addDivision(addFile(emptyState(), file([e(5000)])).state, 'B'), file([e(9000)]), 'd2').state; assert.equal(season(s, 2026).sales, 14000);
  assert.equal(addFile(s, file([e(9500)]), 'd2').summary.updated, 1);
});

test('the same name in two divisions is two shows, each with its own level, cost and joins', () => {
  let s = all([1, 2], [2026]); const homes = byEvent(s, 2026).filter((r) => r.name === 'Home Show'); assert.deepEqual(homes.map((r) => [r.key, r.div, r.now]), [['d2:home show', 'd2', 10000], ['home show', 'd1', 5000]]);
  s = setCost(setShow(s, 'd2:home show', 'l1', 'you'), 2026, 'd2:home show', 900); assert.equal(levelOf(s, 'home show'), null); assert.deepEqual([costOf(s, 2026, 'home show'), costOf(s, 2026, 'd2:home show')], [null, 900]);
  s = joinShows(s, 'd2:birch lake fair', 'd2:birch river fair'); assert.equal(byEvent(only(s, 'd2'), 2026).length, 12); assert.equal(byEvent(only(s, 'd1'), 2026).length, 13);
});
test('a rule about a word never matches the mark in front', () => assert.equal(levelOf({ ...emptyState(), rules: [{ word: 'd2', to: 'mall' }] }, 'd2:birch lake fair'), null));
test('a rule by name works in every division', () => assert.deepEqual(['d2:birch lake fair', 'd2:sharpening service event'].map((k) => levelOf(emptyState(), k)?.level), [undefined, 'service']));

test('only divisions with both years are compared; the total still counts everyone', () => {
  let s = drop(start(), 1, 2025); s = drop(s, 2, 2026); const t = season(s, 2026);
  assert.equal(t.sales, sum(year(1, 2026)) + sum(year(2, 2026))); assert.equal(t.against.now.sales, t.against.before.sales, 'flat is flat');
  assert.deepEqual(fair(s, 2026).left, [{ id: 'd2', year: 2025 }]); assert.deepEqual([...new Set(byEvent(s, 2026).filter((r) => r.div === 'd2').map((r) => r.status))], [null]);
  const c = campaigns(s, 2026); assert.ok(c.campaigns.every((x) => x.now > 0 && x.now === x.before)); assert.ok(c.months.every((m) => m.same > 0 && m.same === m.before));
});
test('each division is compared through its own finished months', () => {
  let s = all([1, 2], [2025]); s = drop(s, 1, 2026); s = drop(s, 2, 2026, { exported: '2026-08-31', events: year(2, 2026).filter((e) => e.month < 8) });
  const t = season(s, 2026); assert.equal(t.against.now.sales, t.against.before.sales); assert.equal(t.against.upTo, 12); assert.deepEqual(fair(s, 2026).short, [{ id: 'd2', upTo: 8 }]);
});

test('undoing the file that made a division takes the division out too, and leaves nothing behind for the next one', () => {
  const s = start(); let t = addFile(addDivision(s, 'Birch'), file(year(2, 2026)), 'd2', true).state; t = setShow(t, 'd2:home show', 'l1', 'you');
  const back = undoLast(t); assert.deepEqual([back.events, back.seasons, back.divisions, back.shows, back.v], [s.events, s.seasons, s.divisions, s.shows, 1]);
});
test('undo never takes out a division that was only empty for the moment', () => {
  let s = setShow(all([1, 2], [2026]), 'd2:home show', 'l1', 'you'); s = removeSeason(s, 2026, 'd2'); s = undoLast(addFile(s, file(year(1, 2026), '2027-01-03')).state);
  assert.deepEqual([s.divisions.map((d) => d.name), s.shows['d2:home show']], [['Alder', 'Birch'], { level: 'l1', by: 'you' }]);
});

test('an event number or two shared between divisions never stops a file, the first time or the next', () => {
  const s = all([1, 2], [2026]), third = file([...year(3, 2026), year(1, 2026)[0], year(2, 2026)[0]]); assert.ok(whichDivision(s, third).ask); const t = addFile(addDivision(s, 'Cedar'), third, 'd3').state; assert.deepEqual(whichDivision(t, third), { div: 'd3' });
  const small = file([...year(3, 2026).slice(0, 3), year(1, 2026)[0]]); assert.ok(whichDivision(s, small).ask); assert.deepEqual(whichDivision(addFile(addDivision(s, 'Cedar'), small, 'd3').state, small), { div: 'd3' });
});
test("one shared event doesn't pull a whole new division into a small one", () => {
  const north = addFile(emptyState(), file(year(1, 2026).slice(0, 2), '2026-03-01')).state; assert.ok(whichDivision(north, file([...year(2, 2026), year(1, 2026)[0]], '2026-12-31')).ask);
  assert.deepEqual(whichDivision(north, file(year(1, 2026), '2026-12-31')), { div: 'd1' }, 'its own file later in the year is still its own');
});
test('a few shared events, or a few of many, never decide where a file goes', () => {
  const six = [...year(3, 2026), ...year(1, 2026).slice(0, 3), ...year(2, 2026).slice(0, 3)]; assert.ok(whichDivision(all([1, 2], [2026]), file(six)).ask, 'three each out of twenty is not a mix');
  const north = addFile(emptyState(), file(year(1, 2026), '2026-08-31')).state; assert.ok(whichDivision(north, file([...year(2, 2026).slice(8), ...year(1, 2026).slice(0, 3)])).ask, 'three of its fourteen');
  const small = addFile(emptyState(), file(year(1, 2026).slice(0, 3), '2026-03-31')).state; assert.ok(whichDivision(small, file([...year(2, 2026).slice(3, 12), ...year(1, 2026).slice(0, 2)])).ask, 'two of its three, in a file of eleven');
});
test('a file of all divisions at once is asked about, with what gives it away', () => {
  const is = whichDivision(start(), file([1, 2, 3].flatMap((d) => year(d, 2026)))); assert.deepEqual(is, { ask: ['d1'], more: { div: 'd1', known: 14, extra: 28 } }); const seven = all(SEVEN, [2026]); assert.equal(whichDivision(seven, file(SEVEN.flatMap((d) => year(d, 2026)))).mixed.length, 7);
});
test("one long event that ends in another year touches nothing there, and doesn't bring up the question", () => {
  const s = start(), lease = ev('1202599', 'Alder Long Lease', '2025-07-01', 300, 1, '2026-06-30'), f = file([...year(1, 2025), lease]); assert.deepEqual(whichDivision(s, f), { div: 'd1' });
  const { state, summary } = addFile(s, f); assert.ok(state.events['1202691'], 'the booking is still here'); assert.deepEqual([summary.missing, summary.doubt], [[], null]);
});

test('removing a division takes its events, seasons, levels and costs, and nothing of the others', () => {
  let s = all([1, 2, 3], [2026]); s = setCost(setShow(setShow(s, 'd2:home show', 'l1', 'you'), 'home show', 'l2', 'you'), 2026, 'd2:home show', 5);
  const r = removeDivision(s, 'd2'); assert.equal(season(r, 2026).sales, sum(year(1, 2026)) + sum(year(3, 2026))); assert.deepEqual([r.shows, r.costs[2026], r.divisions.map((d) => d.id)], [{ 'home show': { level: 'l2', by: 'you' } }, {}, ['d1', 'd3']]);
  const q = removeDivision({ ...joinShows(s, 'd2:birch lake fair', 'd2:birch hill fair'), quiz: { steps: [{ key: 'd2:home show' }, { key: 'home show' }], taught: { 'd2:home show': 'l1' }, fixes: { 'd2:home show': 'l1' } } }, 'd2'); assert.deepEqual([q.same, q.quiz], [{}, { steps: [{ key: 'home show' }], taught: {}, fixes: {} }]);
  const f = removeDivision(s, 'd1'); assert.equal(season(f, 2026).sales, sum(year(2, 2026)) + sum(year(3, 2026))); assert.equal(f.shows['home show'], undefined); assert.equal(addDivision(f, 'New').divisions.at(-1).id, 'd4');
  assert.equal(removeDivision(start(), 'd1').divisions.length, 1, 'the last one stays');
});
test("taking a year out takes one division's", () => {
  const s = setCost(setCost(all([1, 2], [2025, 2026]), 2025, 'home show', 1), 2025, 'd2:home show', 2), r = removeSeason(s, 2025, 'd2');
  assert.equal(season(r, 2025).sales, sum(year(1, 2025))); assert.deepEqual(r.costs[2025], { 'home show': 1 }); assert.deepEqual(removeSeason(s, 2025, 'd1').costs[2025], { 'd2:home show': 2 });
});

test('one division is saved as before; two are version 2 and read back the same', () => {
  assert.equal(start().v, 1); const s = all([1, 2], [2026]); assert.equal(s.v, 2); assert.deepEqual(parseState(JSON.stringify(s)), s);
  const { divisions, ...old } = addFile(emptyState(), file(year(1, 2026))).state; assert.equal(season(parseState(JSON.stringify(old)), 2026).sales, sum(year(1, 2026)));
  assert.throws(() => parseState(JSON.stringify({ ...s, divisions: [{ id: 'd1', name: 'A' }] })), /damaged/, 'an event whose division is gone');
});
test('a new division is sorted from the answers already given, with at most five to check', () => {
  let s = start(); for (const r of byEvent(s, 2026)) s = setShow(s, r.key, r.now > 9000 ? 'l1' : r.now > 4000 ? 'l2' : 'l3', 'you');
  const n = newYear(drop(s, 2, 2026), 2026); assert.ok(n.ask.length <= 5); assert.ok(byEvent(n.state, 2026).every((r) => r.level));
});
test("each division's file is only older than its own", () => {
  const s = drop(start(), 2, 2026, { exported: '2026-06-30', events: year(2, 2026).filter((e) => e.month < 6) }); assert.equal(addFile(s, file([...year(2, 2026).filter((e) => e.month < 7), year(1, 2026)[0]], '2026-07-31'), 'd2').summary.doubt, null); assert.equal(addFile(s, file(year(1, 2026), '2026-07-31')).summary.doubt, 'older');
});
test('the Excel file shows event numbers and shows without the mark', () => {
  const plain = { ...ev('home show|2026-03-14', 'Home Show', '2026-03-14', 5000) }, s = addFile(addDivision(start(), 'Birch'), file([plain]), 'd2').state; assert.doesNotMatch(JSON.stringify(toSheets(s)), /"d2:/);
});
test('taking missing events out touches only the ones named', () => { const s = all([1, 2], [2026]); assert.equal(Object.keys(takeOut(s, ['1202600']).events).length, 27); });
