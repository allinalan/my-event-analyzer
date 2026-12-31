import test from 'node:test';
import assert from 'node:assert/strict';
import { emptyState, addFile, addDivision, parseState, removeRule, setShow, joinShows, removeDivision, countIndustry, setCounted, countsAs, view } from '../src/state.js';
import { byEvent, groups, season } from '../src/numbers.js';
import { industry, industryElsewhere, industrySum } from '../src/review.js';
import { everyShow, levelOf } from '../src/shows.js';
import { toSheets } from '../src/excel-out.js';
import { ev, file } from './made-up.js';

const events = [ev('1', 'Elm Grove Fair', '2026-03-03', 5000), ev('2', 'Builders Golf Tournament', '2026-04-04', 700, 1), ev('3', 'Plumbers Annual Golf Classic', '2026-05-05', 0, 0), ev('4', 'Widget Trade Show', '2026-02-02', 300, 1), ev('5', 'Winter Golf Cup', '2026-12-20', 0, 0), ev('6', 'Riverside Expo', '2026-06-06', 0, 0)];
const made = () => addFile(addFile(emptyState(), file([ev('11', 'Elm Grove Fair', '2025-03-03', 4000), ev('12', 'Builders Golf Tournament', '2025-04-04', 900, 1)], '2026-01-10')).state, file(events, '2026-12-01')).state;

test('golf and trade shows are industry events by name, and a realtor or service event stays what it is', () => {
  const of = (name) => levelOf(emptyState(), name)?.level; assert.deepEqual(['builders golf tournament', 'widget trade show', 'realtor golf day', 'golf service event', 'elm grove expo'].map(of), ['industry', 'industry', 'realtor', 'service', undefined]);
});
test('they have their own line, and are not in the list of shows', () => {
  assert.deepEqual(byEvent(made(), 2026).map((r) => r.name), ['Elm Grove Fair']); assert.deepEqual(groups(made(), 2026), [{ id: 'industry', label: 'Industry events', count: 2, sales: 1000, now: 1000, before: 900 }]);
});
test('every one is listed, the ones that sold nothing too', () => {
  assert.deepEqual(industry(made(), 2026).map((e) => [e.name, e.sales, e.is]), [['Builders Golf Tournament', 700, 'sold'], ['Widget Trade Show', 300, 'sold'], ['Plumbers Annual Golf Classic', 0, 'none'], ['Winter Golf Cup', 0, 'ahead']]);
  const s = setShow(made(), 'riverside expo', 'industry', 'you'); assert.equal(industry(s, 2026).length, 5, 'one picked by hand, with no sales'); assert.deepEqual(industry(emptyState(), 2026), []);
});
test('switched off, they are out of every number, both years; switched on, they are back', () => {
  const s = made(), off = view(countIndustry(s, 'none'), null), t = season(off, 2026); assert.equal(season(view(s, null), 2026).sales, 6000); assert.deepEqual([t.sales, t.worked, t.against.now.sales, t.against.before.sales], [5000, 1, 5000, 4000]);
  assert.deepEqual(groups(off, 2026), []); assert.equal(view(s, null), s, 'nothing to leave out: the same thing, not a copy'); assert.equal(season(view(countIndustry(countIndustry(s, 'none'), 'all'), null), 2026).sales, 6000);
  assert.equal(Object.keys(countIndustry(s, 'none').events).length, 8, 'nothing is thrown away'); assert.match(JSON.stringify(toSheets(countIndustry(s, 'none'))), /Industry event/);
});
test('the switch and a division work together', () => {
  const s = countIndustry(addFile(addDivision(made(), 'B'), file([ev('91', 'Lake Fair', '2026-03-03', 100), ev('92', 'Lake Golf Cup', '2026-03-04', 50)], '2026-12-01'), 'd2').state, 'none'); assert.equal(season(view(s, 'd2'), 2026).sales, 100); assert.equal(season(view(s, null), 2026).sales, 5100);
});
test('a file saved before this opens with the switch on and the new rules, under their own; a rule taken out stays out', () => {
  const { industry: _, ...old } = { ...made(), rules: [{ word: 'service', to: 'service' }, { word: 'golf', to: 'l1' }] }, s = parseState(JSON.stringify(old)); assert.equal(s.industry, 'all'); assert.equal(levelOf(s, 'builders golf tournament').level, 'l1'); assert.equal(levelOf(s, 'widget trade show').level, 'industry');
  const r = removeRule(made(), 'golf'); assert.deepEqual(parseState(JSON.stringify(r)), r); assert.equal(parseState(JSON.stringify(countIndustry(made(), 'none'))).industry, 'none'); assert.throws(() => parseState(JSON.stringify({ ...made(), industry: 'no' })), /damaged/);
});
test('a pick by hand beats the rule', () => assert.equal(byEvent(setShow(made(), 'builders golf tournament', 'l3', 'you'), 2026).length, 2));
test('the finder can look through events that sold nothing', () => { assert.ok(!everyShow(made()).some((s) => s.name === 'Riverside Expo')); assert.ok(everyShow(made(), undefined, true).some((s) => s.name === 'Riverside Expo')); });

// ---- only some of them ----
const KEY = 'builders golf tournament', some = (keys = []) => setCounted(countIndustry(made(), 'some'), keys, true), total = (s, y = 2026) => season(view(s, null), y).sales;
test('some: they start from none, nothing already there is new, and a tick counts it in both years', () => {
  const s = some(); assert.equal(total(s), 5000); assert.equal(industrySum(s, 2026).fresh, 0); const t = some([KEY]); assert.equal(total(t), 5700); assert.equal(total(t, 2025), 4900); const a = season(view(t, null), 2026).against; assert.deepEqual([a.now.sales, a.before.sales], [5700, 4900]);
  assert.deepEqual(industrySum(t, 2026), { all: 4, on: 1, sales: 1000, counted: 700, fresh: 0 }); assert.equal(total(setCounted(t, [KEY], false)), 5000);
});
test('some: every one stays on the list, saying which count', () => assert.deepEqual(industry(some([KEY]), 2026).map((e) => [e.name, e.on, e.fresh]), [['Builders Golf Tournament', true, false], ['Widget Trade Show', false, false], ['Plumbers Annual Golf Classic', false, false], ['Winter Golf Cup', false, false]]));
test("some: next year's follows the same tick, and one never seen is new and not counted", () => {
  const s = addFile(some([KEY]), file([ev('21', 'Builders Golf Tournament', '2027-04-04', 800, 1), ev('22', 'Brand New Golf Day', '2027-05-05', 4000, 2)], '2027-06-01')).state; assert.equal(total(s, 2027), 800);
  assert.deepEqual(industry(s, 2027).map((e) => [e.name, e.on, e.fresh]), [['Brand New Golf Day', false, true], ['Builders Golf Tournament', true, false]]); assert.equal(industrySum(s, 2027).fresh, 1); assert.equal(industrySum(s, 2026).fresh, 1, 'said on every season'); assert.equal(industrySum(setCounted(s, ['brand new golf day'], false), 2027).fresh, 0);
});
test('some: going to all or none and back keeps the ticks', () => { const s = some([KEY]); assert.equal(total(countIndustry(s, 'all')), 6000); assert.equal(total(countIndustry(s, 'none')), 5000); assert.equal(total(countIndustry(countIndustry(s, 'none'), 'some')), 5700); });
test('some: one that only ran another year can be ticked too', () => {
  const s = countIndustry(addFile(made(), file([ev('11', 'Elm Grove Fair', '2025-03-03', 4000), ev('13', 'Old Golf Cup', '2025-06-04', 600, 1)], '2026-01-11')).state, 'some'); assert.deepEqual(industryElsewhere(s, 2026).map((e) => [e.name, e.year, e.sales]), [['Old Golf Cup', 2025, 600]]);
  assert.equal(season(view(setCounted(s, ['old golf cup'], true), null), 2026).against.before.sales, 4600);
});
test('some: a renamed one that was joined follows its tick, whichever name had it', () => { const s = joinShows(some([KEY]), KEY, 'widget trade show'); assert.equal(countsAs(s, 'widget trade show'), true); assert.equal(total(s), 6000); assert.equal(total(setCounted(s, ['widget trade show'], false)), 5000); });
test('some: a division has its own ticks, and they go with it', () => {
  const s = setCounted(countIndustry(addFile(addDivision(made(), 'B'), file([ev('92', 'Builders Golf Tournament', '2026-03-04', 50)], '2026-12-01'), 'd2').state, 'some'), [`d2:${KEY}`], true); assert.equal(total(s), 5050); assert.equal(season(view(s, 'd2'), 2026).sales, 50); assert.ok(!Object.keys(removeDivision(s, 'd2').counted).some((k) => k.startsWith('d2:')));
});
test('the ticks are saved and read back, and anything else there is refused', () => { const s = some([KEY]); assert.deepEqual(parseState(JSON.stringify(s)), s); assert.throws(() => parseState(JSON.stringify({ ...s, counted: { a: 'yes' } })), /damaged/); });
