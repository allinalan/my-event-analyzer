import test from 'node:test';
import assert from 'node:assert/strict';
import { emptyState, addFile, addDivision, setShow, setCost } from '../src/state.js';
import { season, byEvent, campaigns } from '../src/numbers.js';
import { phase, guess, stops, ended, gaps, whatChanged, lookAt, boothSplit, topShows, best, story, within, campaignSeasons, savedOn, eachDivision } from '../src/review.js';
import { ev, file } from './made-up.js';

const two = (n) => String(n).padStart(2, '0'), near = (a, b, by = 0.01) => assert.ok(Math.abs(a - b) < by, `${a} is not ${b}`);
/** A show a month, 1,000 times the month's weight. upTo: months held. */
const WEIGHT = [8, 6, 9, 5, 4, 7, 3, 2, 9, 8, 7, 4], WORDS = 'Lake River Hill Valley Forest Prairie Harbor Canyon Meadow Island Desert Summit'.split(' ');
const year = (y, { k = 1, upTo = 12, d = '', w = WEIGHT } = {}) => w.slice(0, upTo).map((x, m) => ev(`${d}${y}${two(m)}`, `${WORDS[m]} Fair`, `${y}-${two(m + 1)}-10`, x * 1000 * k));
const add = (s, events, exported, div) => addFile(s, file(events, exported), div).state, all = (...f) => f.reduce((s, [e, x, d]) => add(s, e, x, d), emptyState());
const full = (y, o) => [year(y, o), `${y + 1}-01-20`], TOTAL = 72000;

test('running, late, done and stale, each on its dates', () => {
  const at = (saved, today, upTo = 12) => phase(all([year(2026, { upTo }), saved]), 2026, today);
  assert.deepEqual([at('2026-06-20', '2026-06-21', 6), at('2026-12-14', '2026-12-14'), at('2026-12-15', '2026-12-15'), at('2026-12-30', '2026-12-31'), at('2026-12-31', '2026-12-31'), at('2027-01-05', '2027-01-05'), at('2026-12-01', '2027-01-02', 11), at('2026-12-30', '2027-03-01')],
    ['running', 'running', 'late', 'late', 'done', 'done', 'stale', 'stale']);
});

test('a year whose file was saved after it is over stays over, whatever is missing from it or comes after it', () => {
  const late = [year(2026).filter((e) => e.month > 3), '2027-01-05'], s = all(late); assert.equal(phase(s, 2026, '2027-04-02'), 'done'); const t = add(s, year(2027, { upTo: 4 }), '2027-05-02'); assert.equal(phase(t, 2026, '2027-05-02'), 'done'); assert.deepEqual([stops(t, 2026), gaps(t, 2026)], [[], [{ id: 'd1', year: 2026, from: 0 }]]);
  const noFall = all(full(2025), [year(2026, { upTo: 8 }), '2027-01-15']); assert.equal(phase(noFall, 2026, '2027-02-01'), 'done'); assert.deepEqual(gaps(noFall, 2026), [{ id: 'd1', year: 2026, from: 8 }]); assert.equal(season(noFall, 2026).against.upTo, 8, 'the fall it may not hold is not called zero'); assert.equal(story(noFall, 'lake fair', 2026).years.at(-1).over, true);
  assert.deepEqual([ended(all([year(2026), '2026-12-30']), 2026, '2027-03-10'), ended(all([year(2026), '2026-12-30']), 2026, '2026-12-31')], [true, false]);
});
test('nothing sold: no guess, no share, and nothing that is not a number', () => {
  const s = all(full(2025), [[ev('1', 'Order Fair', '2026-02-02', 0, 1)], '2026-07-02']); assert.equal(guess(s, 2026, '2026-07-02'), null); assert.equal(story(s, 'order fair', 2026).share, null);
});

test('a guess: what is sold so far, over the share of the year those months were', () => {
  const s = all(full(2024, { w: [10, 6, 9, 5, 4, 7, 3, 2, 9, 8, 7, 2] }), full(2025), [year(2026, { k: 1.1, upTo: 6 }), '2026-07-02']), g = guess(s, 2026, '2026-07-02'), sold = 42900;
  near(g.sold, sold); const ends = [sold / (41 / 72), sold / (39 / 72)]; near(g.low, ends[0]); near(g.high, ends[1]); near(g.mid, (ends[0] + ends[1]) / 2); assert.deepEqual([g.seasons, g.upTo], [[2024, 2025], 6]);
  const one = guess(all(full(2025), [year(2026, { k: 1.1, upTo: 6 }), '2026-07-02']), 2026, '2026-07-02'); near(one.mid, 1.1 * TOTAL); assert.equal(one.low, one.high);
});
test('no guess: too early, no full season before, late December, a finished year, or a file that stopped', () => {
  const g = (upTo, saved, today, before = full(2025)) => guess(all(before, [year(2026, { upTo }), saved]), 2026, today);
  assert.equal(g(2, '2026-03-02', '2026-03-02'), null); assert.ok(g(3, '2026-04-02', '2026-04-02')); assert.equal(g(6, '2026-07-02', '2026-07-02', [year(2025, { upTo: 9 }), '2025-10-02']), null);
  assert.equal(g(12, '2026-12-20', '2026-12-20'), null); assert.equal(g(3, '2026-04-02', '2026-04-02', full(2025, { w: [1, 1, 1, 9, 9, 9, 9, 9, 9, 9, 9, 9] })), null, 'under a tenth of a usual year is too little to go on'); assert.equal(g(12, '2027-01-02', '2027-01-02'), null); assert.equal(g(11, '2026-12-02', '2027-01-05'), null); assert.equal(guess(all([year(2026, { upTo: 6 }), '2026-07-02']), 2026, '2026-07-02'), null);
});
test('a guess is never less than what is already sold', () => {
  const g = guess(all(full(2025), [[...year(2026, { upTo: 6, k: 0.1 }), ev('77777777', 'Huge Expo', '2026-07-01', 500000)], '2026-07-10']), 2026, '2026-07-10'); assert.equal(g.mid, 503900); assert.equal(g.low, 503900);
});
test('all divisions: their guesses added up, a finished one as it is, and none when one cannot be guessed', () => {
  let s = addDivision(all(full(2025), [year(2026, { upTo: 6 }), '2026-07-02']), 'B'); s = add(s, year(2025, { d: '9', k: 2 }), '2026-01-20', 'd2');
  const g = (x) => guess(x, 2026, '2026-07-02'); near(g(add(s, year(2026, { d: '9', k: 2, upTo: 6 }), '2026-07-02', 'd2')).mid, 3 * TOTAL); near(g(add(s, year(2026, { d: '9', k: 2, upTo: 4 }), '2026-05-02', 'd2')).mid, 3 * TOTAL); assert.equal(g(add(s, year(2026, { d: '9', upTo: 2 }), '2026-03-02', 'd2')), null);
});
test('which file stopped, and where', () => {
  let s = addDivision(all([year(2026), '2027-01-02']), 'B'); s = add(s, year(2026, { d: '9', upTo: 11 }), '2026-12-02', 'd2'); assert.deepEqual(stops(s, 2026), [{ id: 'd2', saved: '2026-12-02' }]); assert.deepEqual(savedOn(s, 2026), ['2026-12-02', '2027-01-02']);
});

/** Three seasons with every kind of change. */
function mixed(saved = '2026-12-02') {
  let s = all([[ev('1', 'Slow Fair', '2024-03-03', 9000), ev('2', 'Old Friend Fair', '2024-04-04', 500), ev('3', 'Steady Expo', '2024-05-05', 4000)], '2025-01-20'],
    [[ev('11', 'Slow Fair', '2025-03-03', 7000), ev('13', 'Steady Expo', '2025-05-05', 4000), ev('14', 'Gone Rodeo', '2025-06-06', 3000), ev('15', 'Small Gone Fair', '2025-06-07', 100), ev('16', 'Mover Market', '2025-07-07', 2000), ev('17', 'Winter Fest', '2025-12-12', 1500), ev('18', 'Service Day', '2025-02-02', 600), ev('19', 'Early Bird', '2025-12-13', 800)], '2026-01-20'],
    [[ev('21', 'Slow Fair', '2026-03-03', 5000), ev('22', 'Old Friend Fair', '2026-04-04', 700), ev('23', 'Steady Expo', '2026-05-05', 6000), ev('24', 'Brand New Expo', '2026-06-06', 2500), ev('26', 'Mover Market', '2026-12-20', 0, 0), ev('28', 'Service Day', '2026-02-02', 900), ev('29', 'Early Bird', '2026-02-13', 1000)], saved]);
  for (const k of ['slow fair', 'steady expo']) s = setShow(s, k, 'l1', 'you'); return s;
}
const parts = (s, y = 2026) => Object.fromEntries(whatChanged(s, y).map((p) => [p.id, [p.count, p.change]]));
test('what changed: every part, and together the whole change', () => {
  const s = mixed(), a = season(s, 2026).against; assert.deepEqual(parts(s), { same: [2, 0], fresh: [2, 3200], gone: [2, -3100], moved: [2, -1000], other: [1, 300] });
  near(whatChanged(s, 2026).reduce((t, p) => t + p.change, 0), a.now.sales - a.before.sales);
});
test('what changed adds up in every season, on any day, and with divisions', () => {
  for (const saved of ['2026-04-10', '2026-07-20', '2026-12-02', '2027-01-20']) { const s = mixed(saved), a = season(s, 2026).against; near(whatChanged(s, 2026).reduce((t, p) => t + p.change, 0), a.now.sales - a.before.sales); }
  let s = addDivision(mixed(), 'B'); s = add(s, year(2026, { d: '9' }), '2026-12-02', 'd2'); assert.deepEqual(parts(s), parts(mixed())); assert.deepEqual(whatChanged(s, 2024), []);
});

test('what to look at', () => {
  const s = setCost(mixed(), 2026, 'old friend fair', 900), l = lookAt(s, 2026);
  assert.deepEqual([l.shrank.map((r) => [r.key, r.series]), l.gone.map((r) => r.key), l.fresh.map((r) => r.key), l.lost.map((r) => r.key)], [[['slow fair', [9000, 7000, 5000]]], ['gone rodeo', 'small gone fair'], ['brand new expo'], ['old friend fair']]);
  const none = lookAt(all(full(2026)), 2026); assert.deepEqual([none.shrank, none.gone, none.fresh, none.lost], [[], [], [], []]); assert.deepEqual(lookAt(mixed(), 2025).shrank, []);
});
test('booth or after, this season and the same months of the last', () => {
  const b = (e, booth) => ({ ...e, sales: { ...e.sales, booth, sc: 0, fl: 0, other: e.sales.total - booth } });
  const s = all([[b(ev('1', 'A Fair', '2025-03-03', 1000), 800)], '2026-01-20'], [[b(ev('2', 'A Fair', '2026-03-03', 2000), 1500), b(ev('3', 'B Fair', '2026-12-03', 1000), 0)], '2026-12-20']);
  assert.deepEqual(boothSplit(s, 2026), { booth: 1500, after: 1500, share: 0.5, was: { now: 0.75, before: 0.8, upTo: 11 } }); assert.equal(boothSplit(emptyState(), 2026), null);
});
test('the top shows and their share', () => {
  const t = topShows(all(full(2026)), 2026); assert.equal(t.shows.length, 10); assert.equal(t.shows[0].now, 9000); near(t.share, 67 / 72); assert.equal(topShows(mixed(), 2026), null);
});
test('best month, campaign and show', () => { const b = best(all(full(2026)), 2026); assert.deepEqual([b.month, b.campaign, b.show.name], [{ month: 2, sales: 9000 }, { name: 'Campaign I', sales: 28000 }, 'Hill Fair']); });

test("one show's story: every season here, held or not", () => {
  const t = story(mixed(), 'old friend fair', 2026); assert.deepEqual(t.years.map((y) => [y.year, y.sales, y.dates]), [[2024, 500, 1], [2025, 0, 0], [2026, 700, 1]]); assert.equal(t.rank, 5);
  assert.deepEqual(story(mixed(), 'slow fair', 2026).run, -2); assert.equal(story(mixed(), 'steady expo', 2026).run, 1); assert.equal(story(mixed(), 'brand new expo', 2026).run, 0);
  assert.deepEqual(story(mixed(), 'gone rodeo', 2026).years.map((y) => y.sales), [0, 3000, 0]);
});
test('inside a month or a campaign: its shows, its levels, and the same total as the card', () => {
  const s = mixed(), c = campaigns(s, 2026), w = within(s, 2026, 0, 4); near(w.shows.reduce((t, r) => t + r.sales, 0) + w.groups.reduce((t, g) => t + g.sales, 0), c.campaigns[0].sales);
  assert.deepEqual(w.shows.map((r) => [r.key, r.sales, r.now, r.before]), [['slow fair', 5000, 5000, 7000], ['early bird', 1000, 1000, 0], ['old friend fair', 700, 700, 0]]); near(w.byLevel.reduce((t, l) => t + l.sales, 0), c.campaigns[0].sales);
  for (let m = 0; m < 12; m++) { const x = within(s, 2026, m, m + 1); near(x.shows.reduce((t, r) => t + r.sales, 0) + x.groups.reduce((t, g) => t + g.sales, 0), c.months[m].now); }
});
test('inside a campaign that is still running: the months to come of last year are not set against it', () => {
  const s = all(full(2025), [year(2026, { upTo: 10 }), '2026-11-02']), w = within(s, 2026, 8, 12); assert.deepEqual(w.shows.map((r) => [r.now, r.before]), [[9000, 9000], [8000, 8000]]); near(w.byLevel.reduce((t, l) => t + l.before, 0), 17000);
  let two = addDivision(s, 'B'); two = add(two, year(2026, { d: '9', upTo: 10, k: 2 }), '2026-11-02', 'd2'); assert.deepEqual(within(two, 2026, 8, 12).shows.map((r) => [r.div, r.can]), [['d2', false], ['d2', false], ['d1', true], ['d1', true]]);
});
test('campaign bars set the same months of each season side by side', () => {
  const s = all(full(2024), full(2025), [year(2026, { k: 1.1, upTo: 11 }), '2026-12-02']), b = campaignSeasons(s, 2026); assert.deepEqual(b.map((c) => c.map((x) => [x.year, Math.round(x.sales)])), [[[2024, 28000], [2025, 28000], [2026, 30800]], [[2024, 16000], [2025, 16000], [2026, 17600]], [[2024, 24000], [2025, 24000], [2026, 26400]]]);
  assert.deepEqual(campaignSeasons(all(full(2026)), 2026).map((c) => c.length), [1, 1, 1]); assert.deepEqual(campaignSeasons(all([year(2024, { upTo: 6 }), '2024-07-01'], full(2025), full(2026)), 2026).map((c) => c.map((x) => x.year)), [[2024, 2025, 2026], [2025, 2026], [2025, 2026]]);
});
test('each division on its own line, biggest first, and together the season', () => {
  let s = addDivision(all(full(2025), full(2026)), 'B'); s = add(s, year(2026, { d: '9', k: 2 }), '2027-01-20', 'd2'); const d = eachDivision(s, 2026); assert.deepEqual(d.map((x) => [x.id, x.sales, x.against?.before.sales ?? null]), [['d2', 144000, null], ['d1', 72000, 72000]]); near(d.reduce((t, x) => t + x.sales, 0), season(s, 2026).sales);
});
