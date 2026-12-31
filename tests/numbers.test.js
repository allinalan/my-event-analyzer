import test from 'node:test';
import assert from 'node:assert/strict';
import { finished, season, movers, byEvent, campaigns, lost, groups, overdue } from '../src/numbers.js';
import { emptyState, addFile, setShow, setCost, joinShows } from '../src/state.js';
import { ev, file } from './made-up.js';

const on = (d) => ({ events: {}, seasons: { 2026: { asOf: d } } });
const near = (a, b) => assert.ok(Math.abs(a - b) < 0.01, `${a} is not ${b}`);

/** Two seasons with a bit of everything. asOf: when 2026's file was exported. */
function two(asOf = '2026-12-30') {
  const y25 = [ev('1', 'Elm Grove Fair', '2025-03-10', 10000, 20), ev('2', 'Mill Street Market', '2025-04-10', 5000, 10), ev('3', 'Closed Expo', '2025-05-10', 4000, 8), ev('4', 'Winter Fest', '2025-12-12', 3000, 6),
    ev('5', 'Harbor Show', '2025-11-08', 2000, 4), ev('6', 'Sharpening Service Event', '2025-06-10', 900, 9), ev('7', 'Moves Later Fair', '2025-02-10', 1500, 3), ev('8', 'No Date Yet Fair', '2025-12-20', 800, 2)];
  const y26 = [ev('11', 'Elm Grove Fair', '2026-03-10', 14000, 25), ev('12', 'Mill Street Market', '2026-04-10', 3000, 6), ev('14', 'Winter Fest', '2026-12-12', 3500.5, 7), ev('15', 'Harbor Show', '2026-03-20', 2600, 5),
    ev('16', 'Service Day', '2026-06-10', 700, 7), ev('17', 'Moves Later Fair', '2026-12-31', 0, 0), ev('19', 'Brand New Expo', '2026-07-10', 6000, 12), ev('20', 'Old Friend Fair', '2026-08-10', 1000, 2), ev('21', 'Riverbend Mall', '2026-11-20', 400, 1), ev('22', 'Called Off Fair', '2026-01-20', 0, 0)];
  let s = addFile(emptyState(), file([ev('0', 'Old Friend Fair', '2024-08-10', 900, 2)], '2024-12-31')).state;
  s = addFile(s, file(y25, '2026-01-05')).state; s = addFile(s, file(y26, asOf)).state;
  for (const [k, l] of [['elm grove fair', 'l1'], ['mill street market', 'l2'], ['winter fest', 'l3']]) s = setShow(s, k, l, 'you');
  return s;
}
const row = (s, key, y = 2026) => byEvent(s, y).find((r) => r.key === key);

test('finished months come from the day the file was exported', () => {
  const at = (d) => finished(on(d), 2026);
  assert.deepEqual(['2026-12-30', '2026-12-31', '2027-01-05', '2026-01-15', '2026-02-28', '2026-03-01', '2025-11-01'].map(at), [11, 12, 12, 0, 2, 2, 0]);
  assert.equal(finished({ events: {}, seasons: {} }, 2026), 0);
});

test('sales, orders, average and count include worked events only', () => {
  const t = season(two(), 2026); near(t.sales, 31200.5); assert.deepEqual([t.orders, t.worked], [65, 8]); near(t.average, 31200.5 / 65);
  assert.equal(season(emptyState(), 2026).average, null);
});

test('months and levels both add up to sales, groups included', () => {
  const t = season(two(), 2026), sum = (a) => a.reduce((x, y) => x + y, 0);
  near(sum(t.months), t.sales); near(sum(t.byLevel.map((l) => l.sales)), t.sales); assert.equal(sum(t.byLevel.map((l) => l.count)), t.worked);
  assert.deepEqual(t.byLevel.map((l) => l.label), ['Elite', 'Key', 'Traditional', 'Not sorted yet', 'Service events', 'Malls']);
});

test('only finished months are compared; the season total still has every month', () => {
  const t = season(two(), 2026).against; assert.deepEqual([t.year, t.upTo], [2025, 11]);
  near(t.now.sales, 27700); near(t.before.sales, 23400); assert.deepEqual([t.now.worked, t.before.worked], [7, 6]);
  assert.equal(season(two('2027-01-05'), 2026).against.upTo, 12); near(season(two('2027-01-05'), 2026).against.before.sales, 27200);
});

test('nothing to compare: a January file, or the first season', () => {
  assert.equal(season(two('2026-01-15'), 2026).against, null); assert.equal(season(two(), 2024).against, null); assert.deepEqual(movers(two(), 2024), { up: [], down: [] });
});

test("last year's file was cut off early: only months both files finished are compared", () => {
  const s = addFile(addFile(emptyState(), file([ev('1', 'A Fair', '2025-03-01', 100)], '2025-06-15')).state, file([ev('2', 'A Fair', '2026-03-01', 200)], '2026-12-31')).state;
  assert.equal(season(s, 2026).against.upTo, 5);
});

test('by event plus the four groups adds up to sales', () => {
  const s = two(), t = season(s, 2026), groups = t.byLevel.filter((l) => ['Service events', 'Realtor', 'Malls', 'Other'].includes(l.label)).reduce((a, l) => a + l.sales, 0);
  near(byEvent(s, 2026).reduce((a, r) => a + r.now, 0) + groups, t.sales);
});

test('what happened to each show', () => {
  const s = two(), is = (k) => row(s, k)?.status;
  assert.deepEqual(['elm grove fair', 'mill street market', 'brand new expo', 'old friend fair', 'closed expo', 'moves later fair', 'no date yet fair', 'called off fair', 'sharpening service event'].map(is), ['grew', 'shrank', 'new', 'back', 'gone', 'later', 'later', undefined, undefined]);
  assert.deepEqual([row(s, 'elm grove fair').change, row(s, 'closed expo').change, row(s, 'moves later fair').change], [4000, -4000, null]); near(row(s, 'elm grove fair').pct, 40);
});

test('a booking that is already past and sold nothing is not "later"', () => {
  assert.equal(row(two('2027-01-05'), 'moves later fair').status, 'gone'); assert.equal(row(two('2027-01-05'), 'no date yet fair').status, 'gone');
});

test('a show in a month that is not over yet is set against its whole last year', () => assert.deepEqual([row(two(), 'winter fest').before, row(two(), 'winter fest').status], [3000, 'grew']));
test('a show that moved from November to March is set against its whole last year', () => assert.deepEqual([row(two('2026-10-15'), 'harbor show').before, row(two('2026-10-15'), 'harbor show').change], [2000, 600]));

test('percent against nothing is null, never Infinity', () => assert.deepEqual([row(two(), 'brand new expo').pct, row(two(), 'brand new expo').change], [null, 6000]));
test('in a first season nothing is called new', () => assert.deepEqual(byEvent(two(), 2024).map((r) => [r.status, r.change]), [[null, null]]));
test('joined shows are one row', () => assert.deepEqual([row(joinShows(two(), 'closed expo', 'brand new expo'), 'brand new expo')].map((r) => [r.before, r.now, r.status]), [[4000, 6000, 'grew']]));

test('movers: three each way, biggest first, never a service event or a show still to come', () => {
  const m = movers(two(), 2026); assert.deepEqual(m.up.map((r) => r.key), ['brand new expo', 'elm grove fair', 'old friend fair']); assert.deepEqual(m.down.map((r) => r.key), ['closed expo', 'mill street market']);
});

test('campaigns are Jan to Apr, May to Aug, Sep to Dec and add up to the season', () => {
  const s = two(), { campaigns: c, months } = campaigns(s, 2026); near(c.reduce((a, x) => a + x.sales, 0), season(s, 2026).sales);
  assert.deepEqual(c.map((x) => [x.name, x.span]), [['Campaign I', 'Jan to Apr'], ['Campaign II', 'May to Aug'], ['Campaign III', 'Sep to Dec']]);
  assert.deepEqual(c.map((x) => [x.now, x.before, x.upTo]), [[19600, 16500, 4], [7700, 4900, 8], [400, 2000, 11]]);
  assert.equal(months.length, 12); assert.deepEqual([months[2].now, months[2].before, months[2].biggest], [16600, 10000, 'Elm Grove Fair']); assert.deepEqual([months[11].before, months[0].biggest], [null, null]);
});

test('a campaign that has not finished a month has nothing to compare', () => assert.deepEqual(campaigns(two('2026-08-20'), 2026).campaigns[2].before, null));

test('lost money: what reps keep, minus the booth cost', () => {
  const s = setCost(setCost(two(), 2026, 'elm grove fair', 5000), 2026, 'mill street market', 2000), l = lost(s, 2026);
  assert.deepEqual(l, { shows: [{ key: 'mill street market', name: 'Mill Street Market', amount: -875, sales: 3000, cost: 2000 }], noCost: 4 });
  near(lost(setCost(two(), 2026, 'elm grove fair', 6500), 2026).shows[0].amount, -1250);
});

test('service and realtor events are compared by total, finished months only', () => {
  const s = addFile(addFile(emptyState(), file([ev('1', 'Sharpening Service Event', '2025-03-03', 500), ev('2', 'Free Service Day', '2025-12-03', 900), ev('3', 'Elm Grove Fair', '2025-03-04', 5000)], '2026-01-04')).state,
    file([ev('4', 'Service Saturday', '2026-04-04', 700), ev('5', 'Service Event December', '2026-12-05', 300), ev('6', 'Elm Grove Fair', '2026-03-04', 5000)], '2026-12-20')).state;
  assert.deepEqual(groups(s, 2026), [{ id: 'service', label: 'Service events', count: 2, sales: 1000, now: 700, before: 500 }]);
  assert.deepEqual(groups(s, 2025), [{ id: 'service', label: 'Service events', count: 2, sales: 1400, now: null, before: null }]);
});

test('a season is overdue for a file when its year is over and the file stops short', () => {
  const s = two('2026-12-30'); assert.deepEqual([overdue(s, 2026, '2026-12-31'), overdue(s, 2026, '2027-01-02'), overdue(two('2027-01-02'), 2026, '2027-02-02')], [false, true, false]);
});

// ---- shows with several dates, in a season that isn't over ----

const every = (y, amounts, name = 'Sunday Swap Meet') => amounts.map((x, m) => x && ev(`${y}m${m}${name.length}`, name, `${y}-${String(m + 1).padStart(2, '0')}-06`, x)).filter(Boolean);
const YEAR = Array(12).fill(1000), first = (n) => YEAR.map((x, m) => (m < n ? x : 0));
/** A market that sells 1,000 a month, both years. n: how many of its dates this year's file holds. */
const market = (exported, n, now = first(n)) => addFile(addFile(emptyState(), file(every(2025, YEAR), '2026-01-05')).state, file(every(2026, now), exported)).state;

test('a flat market with a date every month is flat, whatever day the file was exported', () => {
  for (const [exported, n] of [['2026-02-20', 2], ['2026-06-20', 6], ['2026-12-30', 12], ['2027-01-05', 12]]) { const r = row(market(exported, n), 'sunday swap meet'); assert.deepEqual([r.change, r.pct], [0, 0], exported); }
});
test('several dates and no finished month yet: too early to say', () => {
  const r = row(market('2026-01-28', 1), 'sunday swap meet'); assert.deepEqual([r.status, r.change, r.pct, r.now, r.before], ['early', null, null, 1000, 12000]);
  assert.deepEqual(movers(market('2026-01-28', 1), 2026), { up: [], down: [] });
});
test('both columns are the whole of each season, and the change says which months it is about', () => {
  const r = row(market('2026-12-30', 12, YEAR.map((x) => x * 1.1)), 'sunday swap meet'); near(r.now, 13200); assert.equal(r.before, 12000); near(r.pct, 10); near(r.change, 1100);
  assert.equal(r.than.upTo, 11); near(r.than.now, 12100); assert.equal(r.than.before, 11000); assert.equal(row(market('2027-01-05', 12), 'sunday swap meet').than, null);
});
test('by event: last season\'s column adds up to last season too', () => {
  const s = market('2026-06-20', 6), t = season(s, 2025); near(byEvent(s, 2026).reduce((a, r) => a + r.before, 0), t.sales);
});
test('every date it had last year has come round: the whole of both is compared', () => {
  const s = addFile(addFile(emptyState(), file([...every(2025, [500, 500]), ev('x', 'Late Fair', '2025-12-01', 5)], '2026-01-05')).state, file([ev('n1', 'Sunday Swap Meet', '2026-12-06', 1400), ev('y', 'Late Fair', '2026-11-01', 5)], '2026-12-30')).state;
  const r = row(s, 'sunday swap meet'); assert.deepEqual([r.change, r.than], [400, null]);
});
test('a market that stopped is only judged on the months that are over', () => {
  const s = addFile(addFile(emptyState(), file(every(2025, YEAR), '2026-01-05')).state, file([ev('z', 'Other Fair', '2026-03-03', 10)], '2026-06-20')).state, r = row(s, 'sunday swap meet');
  assert.deepEqual([r.status, r.change, r.than], ['gone', -5000, { upTo: 5, now: 0, before: 5000 }]);
});
test("last year's file stops in June: a show from July on is not called new", () => {
  const last = addFile(emptyState(), file([ev('1', 'A Fair', '2025-03-01', 100), ev('2', 'B Fair', '2025-05-01', 100)], '2025-06-15')).state;
  const s = addFile(last, file([ev('3', 'A Fair', '2026-03-01', 200), ev('4', 'Autumn Fair', '2026-10-01', 900), ev('5', 'Early Fair', '2026-02-01', 50)], '2026-12-31')).state;
  assert.deepEqual(['a fair', 'autumn fair', 'early fair'].map((k) => [row(s, k).status, row(s, k).change]), [['grew', 100], ['early', null], ['new', 50]]); assert.deepEqual(movers(s, 2026).up.map((r) => r.key), ['a fair', 'early fair']);
});

// ---- a file that holds only part of a year ----

const TOWNS = ['Elm', 'Oak', 'Ash', 'Birch', 'Cedar', 'Pine', 'Maple', 'Holly', 'Hazel', 'Rowan', 'Alder', 'Aspen'];
/** Two shows a month from month a up to month b. */
const shows = (y, a, b) => TOWNS.flatMap((t, m) => (m >= a && m < b ? ['Home Show', 'Craft Fair'].map((k, i) => ev(`${y}${m}${i}`, `${t} ${k}`, `${y}-${String(m + 1).padStart(2, '0')}-0${i + 4}`, 1000)) : []));
const seasonsOf = (...files) => files.reduce((s, [list, exported]) => addFile(s, file(list, exported)).state, emptyState());

test("one campaign's file on top of half a season doesn't finish the months it doesn't hold", () => {
  const s = seasonsOf([shows(2025, 0, 12), '2026-01-05'], [shows(2026, 0, 5), '2026-06-02'], [shows(2026, 0, 4), '2026-09-05']);
  assert.equal(finished(s, 2026), 5); assert.equal(s.seasons[2026].asOf, '2026-06-02'); near(season(s, 2026).against.now.sales, season(s, 2026).against.before.sales); assert.ok(!byEvent(s, 2026).some((r) => r.status === 'gone'));
});
test("last year's file holds only one campaign: only those months are compared, and it asks for a fresh one", () => {
  const s = seasonsOf([shows(2025, 0, 4), '2026-01-05'], [shows(2026, 0, 12), '2026-12-31']);
  assert.equal(season(s, 2026).against.upTo, 4); near(season(s, 2026).against.now.sales, 8000); assert.ok(!byEvent(s, 2026).some((r) => r.status === 'new')); assert.equal(overdue(s, 2025, '2026-12-31'), true);
  const late = seasonsOf([shows(2025, 8, 12), '2026-01-05'], [shows(2026, 0, 12), '2026-12-31']); assert.equal(season(late, 2026).against, null);
});
test('campaign files added one after another end up a whole year', () => {
  const s = seasonsOf([shows(2026, 0, 12), '2026-12-31'], [shows(2025, 0, 4), '2026-01-05'], [shows(2025, 4, 8), '2026-01-05'], [shows(2025, 8, 12), '2026-01-05']); assert.equal(finished(s, 2025), 12); near(season(s, 2026).against.before.sales, 24000);
});
test('a quiet month or two is not a missing one', () => {
  const s = seasonsOf([shows(2025, 0, 12), '2026-01-05'], [shows(2026, 0, 12).filter((e) => ![1, 10, 11].includes(e.month)), '2027-01-05']); assert.equal(finished(s, 2026), 12);
});
