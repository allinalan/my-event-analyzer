import test from 'node:test';
import assert from 'node:assert/strict';
import { readExport, FileProblem } from '../src/export.js';
import { ev, exportRows } from './made-up.js';

const three = [ev('00000001', 'Elm Grove Fair', '2026-11-09', 1200.25, 3, '2026-11-10'), ev('00000002', 'Mill Street Makers Fair', '2026-03-02', 0, 0), ev('00000003', 'Sunday Swap Meet', '2026-04-05', 900.5, 2)];
const says = (rows, about) => assert.throws(() => readExport(rows), (e) => e instanceof FileProblem && about.test(e.say) && !/error|undefined|null|NaN/i.test(e.say));

test('reads events and skips Totals and Averages per Event', () => {
  const f = readExport(exportRows(three));
  assert.deepEqual(f.events, three);
  assert.deepEqual([f.years, f.exported, f.from, f.to], [[2026], '2026-12-30', '2026-03-02', '2026-11-10']);
});

test('the second Total block is orders, not sales', () => {
  const one = { ...three[0], sales: { total: 100, booth: 60, sc: 30, fl: 10, other: 0 }, orders: { total: 4, booth: 2, sc: 1, fl: 1, other: 0 } };
  assert.deepEqual(readExport(exportRows([one])).events[0], one);
});

test('season is the year it ended', () => {
  const f = readExport(exportRows([ev('1', 'Long Lease Office', '2024-06-17', 500, 1, '2026-06-17'), ev('2', 'New Year Market', '2025-12-31', 700, 2, '2026-01-01')]));
  assert.deepEqual(f.events.map((e) => [e.year, e.month]), [[2026, 5], [2026, 0]]);
});

test('dates may come as Excel day numbers or as text', () => {
  const rows = exportRows([three[0]]);
  rows[2][1] = 46335; rows[2][2] = '2026-11-10';
  const [e] = readExport(rows).events;
  assert.deepEqual([e.start, e.end], ['2026-11-09', '2026-11-10']);
});

test('a missing end date means a one-day show', () => {
  const rows = exportRows([three[0]]); rows[2][2] = null;
  assert.equal(readExport(rows).events[0].end, '2026-11-09');
});

test('no event number: the id is its key and start day', () => {
  const rows = exportRows([three[0]]); rows[2][0] = 'Elm Grove Fair';
  assert.equal(readExport(rows).events[0].id, 'elm grove fair|2026-11-09');
});

test('two rows with one number stay two events, so no sale is lost', () => {
  const f = readExport(exportRows([three[0], { ...three[0], sales: { ...three[0].sales, total: 5, booth: 5 } }]));
  assert.deepEqual(f.events.map((e) => e.id), ['00000001', '00000001#2']);
});

test('exported is the date on the Totals row, also for last year', () => {
  assert.equal(readExport(exportRows([ev('1', 'Elm Grove Fair', '2025-11-09', 100)], '2026-12-21')).exported, '2026-12-21');
});

test('refuses a file that does not add up', () => {
  const off = (n) => { const rows = exportRows(three); rows[5][4] += n; return rows; };
  says(off(2), /doesn't add up/); assert.equal(readExport(off(0.6)).events.length, 3);
  const orders = exportRows(three); orders[5][9] += 1; says(orders, /doesn't add up/);
});

test('refuses a file that is cut short', () => {
  says(exportRows(three).slice(0, 4), /cut short/);
  const undated = exportRows(three); undated[5][1] = null; says(undated, /cut short/);
});

test('refuses the wrong report and says which one to export', () => {
  for (const rows of [[['Event', 'Status', 'Coordinator', 'City'], ['1 - Elm Grove Fair', 'Booked', 'Someone', 'Town']], [], [[null]], [['Rep', 'Total', 'Rank'], ['A', 1, 2]]]) says(rows, /Events, then Eventalytics, then Event Sales/);
});

test('refuses an export with no events in it', () => says(exportRows([]), /no events in it/));

test('refuses one bad row by its line, not by its name', () => {
  const rows = exportRows(three); rows[3][1] = 'soon'; says(rows, /Line 4/);
});
