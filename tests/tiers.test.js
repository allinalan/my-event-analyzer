// The same numbers for every tier, for everything else, and for each show.
import test from 'node:test';
import assert from 'node:assert/strict';
import { byEvent, eventRows, season, tiers } from '../src/numbers.js';
import { addFile, emptyState, setShow } from '../src/state.js';
import { ev, file } from './made-up.js';

/** Two Elite dates and a Key in both years; this year a service event, a booking that sold nothing, and a show after the last finished month. */
function made() {
  const last = [ev('1', 'Pine Home Show', '2025-02-02', 8000, 10), ev('2', 'Lake Expo', '2025-03-03', 3000, 6), ev('3', 'Old Fair', '2025-04-04', 1000, 2), ev('4', 'Winter Market', '2025-12-12', 9000, 9)];
  const now = [ev('11', 'Pine Home Show', '2026-02-02', 9000, 9), ev('12', 'Pine Home Show', '2026-03-08', 3000, 6), ev('13', 'Lake Expo', '2026-03-03', 2000, 5), ev('14', 'Sharpening Service Event', '2026-05-05', 500, 2), ev('15', 'Lake Expo', '2026-06-06', 0, 0), ev('16', 'Winter Market', '2026-12-12', 5000, 4)];
  let s = addFile(addFile(emptyState(), file(last, '2026-01-10')).state, file(now, '2026-12-15')).state;
  for (const [key, level] of [['pine home show', 'l1'], ['lake expo', 'l2'], ['old fair', 'l3'], ['winter market', 'l3']]) s = setShow(s, key, level, 'you');
  return s;
}

test('a tier has its events, sales, event average, orders, orders per event and average order', () => {
  const [elite, key] = tiers(made(), 2026);
  assert.deepEqual([elite.label, elite.kind, elite.all], ['Elite', 'tier', { sales: 12000, orders: 15, average: 800, worked: 2, each: 6000, per: 7.5 }]);
  assert.deepEqual(key.all, { sales: 2000, orders: 5, average: 400, worked: 1, each: 2000, per: 5 }, 'a booking that sold nothing is not in the average');
});

test('a tier is set against the same months of the year before', () => {
  const t = tiers(made(), 2026), elite = t[0], last = t[2];
  assert.deepEqual([elite.now.each, elite.before.each, elite.before.average], [6000, 8000, 800]);
  assert.deepEqual([last.all.sales, last.now.sales, last.before.sales], [5000, 0, 1000], 'December is not over in the file, so it is in the total and in neither side');
  assert.deepEqual([last.now.each, last.now.average, last.now.per], [null, null, null], 'nothing to average is not a zero');
});

test('with no year before, nothing is compared', () => { for (const t of tiers(made(), 2025)) assert.deepEqual([t.now, t.before], [null, null]); });

test('the tiers and everything else add up to the season', () => {
  const s = made(), t = tiers(s, 2026), all = season(s, 2026), sum = (pick) => t.reduce((n, x) => n + pick(x), 0);
  assert.deepEqual([sum((x) => x.all.sales), sum((x) => x.all.orders), sum((x) => x.all.worked)], [all.sales, all.orders, all.worked]);
  assert.deepEqual([all.each, all.per], [all.sales / all.worked, all.orders / all.worked]);
  assert.deepEqual(t.filter((x) => x.kind === 'other').map((x) => [x.id, x.label, x.all.worked]), [['service', 'Service events', 1]]);
});

test('every show has the same averages, over the dates that sold', () => {
  const r = eventRows(made(), 2026), pine = r.find((x) => x.key === 'pine home show'), lake = r.find((x) => x.key === 'lake expo');
  assert.deepEqual([pine.now, pine.dates, pine.each, pine.orders, pine.average, pine.months], [12000, 2, 6000, 15, 800, [1, 2]]);
  assert.deepEqual([lake.dates, lake.each], [1, 2000]);
});

test('the list has every show By event had, and the events that are not shows', () => {
  const s = made(), r = eventRows(s, 2026), shows = r.filter((x) => x.kind === 'show');
  assert.deepEqual(shows.map((x) => x.key), byEvent(s, 2026).map((x) => x.key));
  const gone = r.find((x) => x.key === 'old fair'); assert.deepEqual([gone.dates, gone.orders, gone.each, gone.average, gone.months], [0, 0, null, null, [3]]);
  const service = r.filter((x) => x.kind !== 'show'); assert.deepEqual(service.map((x) => [x.name, x.kind, x.level, x.now, x.each, x.orders, x.status, x.change]), [['Sharpening Service Event', 'service', 'service', 500, 500, 2, null, null]]);
  assert.equal(r.reduce((t, x) => t + x.now, 0), season(s, 2026).sales);
});
