import test from 'node:test';
import assert from 'node:assert/strict';
import { emptyState, addFile, addDivision, parseState, removeRule, setShow, showIndustry, view } from '../src/state.js';
import { byEvent, groups, season } from '../src/numbers.js';
import { industry } from '../src/review.js';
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
  const s = made(), off = view(showIndustry(s, false), null), t = season(off, 2026); assert.equal(season(view(s, null), 2026).sales, 6000); assert.deepEqual([t.sales, t.worked, t.against.now.sales, t.against.before.sales], [5000, 1, 5000, 4000]);
  assert.deepEqual([groups(off, 2026), industry(off, 2026)], [[], []]); assert.equal(view(s, null), s, 'nothing to leave out: the same thing, not a copy'); assert.equal(season(view(showIndustry(showIndustry(s, false), true), null), 2026).sales, 6000);
  assert.equal(Object.keys(showIndustry(s, false).events).length, 8, 'nothing is thrown away'); assert.match(JSON.stringify(toSheets(showIndustry(s, false))), /Industry event/);
});
test('the switch and a division work together', () => {
  const s = showIndustry(addFile(addDivision(made(), 'B'), file([ev('91', 'Lake Fair', '2026-03-03', 100), ev('92', 'Lake Golf Cup', '2026-03-04', 50)], '2026-12-01'), 'd2').state, false); assert.equal(season(view(s, 'd2'), 2026).sales, 100); assert.equal(season(view(s, null), 2026).sales, 5100);
});
test('a file saved before this opens with the switch on and the new rules, under their own; a rule taken out stays out', () => {
  const { industry: _, ...old } = { ...made(), rules: [{ word: 'service', to: 'service' }, { word: 'golf', to: 'l1' }] }, s = parseState(JSON.stringify(old)); assert.equal(s.industry, true); assert.equal(levelOf(s, 'builders golf tournament').level, 'l1'); assert.equal(levelOf(s, 'widget trade show').level, 'industry');
  const r = removeRule(made(), 'golf'); assert.deepEqual(parseState(JSON.stringify(r)), r); assert.equal(parseState(JSON.stringify(showIndustry(made(), false))).industry, false); assert.throws(() => parseState(JSON.stringify({ ...made(), industry: 'no' })), /damaged/);
});
test('a pick by hand beats the rule', () => assert.equal(byEvent(setShow(made(), 'builders golf tournament', 'l3', 'you'), 2026).length, 2));
test('the finder can look through events that sold nothing', () => { assert.ok(!everyShow(made()).some((s) => s.name === 'Riverside Expo')); assert.ok(everyShow(made(), undefined, true).some((s) => s.name === 'Riverside Expo')); });
