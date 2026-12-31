import test from 'node:test';
import assert from 'node:assert/strict';
import { toSheets } from '../src/excel-out.js';
import { season } from '../src/numbers.js';
import { emptyState, addFile, setShow, setCost, addRule } from '../src/state.js';
import { ev, file } from './made-up.js';

const made = () => {
  let s = addFile(emptyState(), file([ev('11', 'Elm Grove Fair', '2025-03-03', 5000.5), ev('12', 'Harbor Expo', '2025-04-04', 700)], '2026-01-04')).state;
  s = addFile(s, file([ev('21', '=SUM(A1)', '2026-02-02', 900), ev('22', 'Elm Grove Fair', '2026-03-03', 6000, 12), ev('23', 'Booked Only Fair', '2026-12-30', 0, 0)], '2026-12-20')).state;
  s = setShow(setShow(s, 'elm grove fair', 'l1', 'you'), 'harbor expo', 'l2', 'guess'); return setCost(addRule(s, 'sum', 'l3'), 2026, 'elm grove fair', 1200);
};
const plain = (rows) => rows.map((r) => r.map((c) => c?.value ?? null));

test('one sheet a season, newest first, then the levels', () => assert.deepEqual(toSheets(made()).map((s) => s.sheet), ['2026', '2025', 'Levels']));
test('a season sheet: every event by date, with a total that matches the page', () => {
  const s = made(), rows = plain(toSheets(s)[0].data), head = rows[0], sum = rows.at(-1);
  assert.deepEqual(head, ['Event', 'Number', 'Level', 'Starts', 'Ends', 'Sales', 'Booth', 'S/C', 'F/L', 'Other', 'Orders']);
  assert.deepEqual(rows.slice(1, -1).map((r) => [r[0], r[1], r[2], r[5], r[10]]), [['=SUM(A1)', '21', 'Traditional', 900, 3], ['Elm Grove Fair', '22', 'Elite', 6000, 12], ['Booked Only Fair', '23', null, 0, 0]]);
  assert.equal(sum[0], 'Total'); assert.equal(sum[5], season(s, 2026).sales); assert.equal(sum[10], season(s, 2026).orders);
});
test('money and orders are numbers, dates are dates, names are always text', () => {
  const [, first] = toSheets(made())[0].data; assert.deepEqual([0, 1, 3, 5, 10].map((i) => first[i].type), [String, String, Date, Number, Number]); assert.equal(+first[3].value, Date.UTC(2026, 1, 2)); assert.equal(first[5].format, '$#,##0.00');
});
test('the levels sheet: every show, how it got its level, and what the booths cost', () => {
  const rows = plain(toSheets(made()).at(-1).data);
  assert.deepEqual(rows, [['Show', 'Level', 'How', 'Booth cost 2026'], ['Elm Grove Fair', 'Elite', 'You picked it', 1200], ['=SUM(A1)', 'Traditional', 'A rule', null], ['Harbor Expo', 'Key', 'Our guess', null]]);
});
test('an event number with a repeat mark is written the way VectorConnect has it', () => {
  const s = addFile(emptyState(), file([ev('5', 'A Fair', '2026-01-01', 5), ev('5#2', 'A Fair', '2026-02-01', 5)])).state; assert.deepEqual(plain(toSheets(s)[0].data).slice(1, 3).map((r) => r[1]), ['5', '5']);
});
