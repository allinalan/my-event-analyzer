import test from 'node:test';
import assert from 'node:assert/strict';
import { emptyState, addFile, takeOut, removeSeason, undoLast, parseState, setLevels, renameLevel, addLevel, removeLevel, setShow, setCost, setRate, addRule, removeRule, joinShows, unjoin, putBack } from '../src/state.js';
import { FileProblem } from '../src/export.js';
import { ev, file } from './made-up.js';

const TOWNS = ['Elm Grove', 'Riverside', 'Cedar Falls', 'Mill Street', 'Northgate', 'Lakeview', 'Pine Valley', 'Blue Ridge', 'Harvest', 'Highland', 'Old Mill', 'Tri Town'];
/** One show a month in a year. */
const yearOf = (y, times = 1000) => TOWNS.map((t, i) => ev(`${y}${String(i).padStart(2, '0')}`, `${t} Fair`, `${y}-${String(i + 1).padStart(2, '0')}-10`, times * (i + 1)));
const add = (s, events, exported) => addFile(s, file(events, exported)).state;
const total = (s) => Object.values(s.events).reduce((t, e) => t + e.sales.total, 0);

test('starts with Elite, Key, Traditional, 37.5 and the words for what is not a show', () => {
  const s = emptyState();
  assert.deepEqual(s.levels.map((l) => l.name), ['Elite', 'Key', 'Traditional']);
  assert.equal(s.rate, 37.5);
  assert.deepEqual(s.rules.map((r) => [r.word, r.to]), [['golf', 'industry'], ['trade show', 'industry'], ['sporting clays', 'industry'], ['service', 'service'], ['realtor', 'realtor'], ['realty', 'realtor'], ['real estate', 'realtor'], ['keller williams', 'realtor'], ['kw', 'realtor'], ['coldwell banker', 'realtor'], ['remax', 'realtor'], ['re/max', 'realtor'], ['mall', 'mall'], ['kiosk', 'mall'], ['fashion square', 'mall'], ['fashion center', 'mall'], ['towne center', 'mall']]);
});

test('a second file adds and updates, never erases', () => {
  const all = yearOf(2026), one = add(emptyState(), all, '2026-12-01');
  const newer = [...all.slice(0, 11).map((e) => ({ ...e, sales: { ...e.sales, total: e.sales.total + 50 } })), ev('202699', 'Brand New Expo', '2026-06-06', 700)];
  const { state, summary } = addFile(one, file([...newer.slice(0, 5), ...newer.slice(6)], '2026-12-30'));
  assert.equal(Object.keys(state.events).length, 13);
  assert.deepEqual([summary.added, summary.updated, summary.missing, summary.doubt], [1, 10, ['202605'], null]);
  assert.equal(state.events['202600'].sales.total, 1050);
  assert.equal(state.events['202605'].sales.total, 6000, 'the one that was not in the new file is still here');
  assert.equal(one.events['202600'].sales.total, 1000, 'the old state is untouched');
});

test('adding 2025 after 2026 leaves 2026 untouched', () => {
  const one = add(emptyState(), yearOf(2026)), two = add(one, yearOf(2025), '2026-12-29');
  for (const id of Object.keys(one.events)) assert.deepEqual(two.events[id], one.events[id]);
  assert.deepEqual(two.seasons, { 2026: { asOf: '2026-12-30' }, 2025: { asOf: '2026-12-29' } });
});

test("missing counts only events inside the new file's dates", () => {
  const all = yearOf(2026), { state, summary } = addFile(add(emptyState(), all, '2026-09-01'), file(all.slice(4, 8), '2026-09-02'));
  assert.deepEqual([summary.missing, summary.doubt], [[], null]);
  assert.equal(Object.keys(state.events).length, 12);
});

test('a booked show with no sales that is gone from a newer file goes quietly, and undo brings it back', () => {
  const booked = ev('9', 'Someday Fair', '2026-08-08', 0, 0), one = add(emptyState(), [...yearOf(2026), booked], '2026-05-01');
  const { state, summary } = addFile(one, file(yearOf(2026), '2026-12-30'));
  assert.deepEqual([summary.missing, state.events['9']], [[], undefined]);
  assert.deepEqual(undoLast(state).events['9'], booked);
});

test('asks when 10 or more events are inside its dates and under half of them are in the file', () => {
  const one = add(emptyState(), yearOf(2026), '2026-12-01'), other = yearOf(2026).map((e) => ({ ...e, id: 'X' + e.id }));
  assert.equal(addFile(one, file(other)).summary.doubt, 'division');
  assert.equal(addFile(one, file([...yearOf(2026).slice(0, 5), ...other.slice(5)])).summary.doubt, 'division');
  assert.equal(addFile(one, file([...yearOf(2026).slice(0, 6), ...other.slice(6)])).summary.doubt, null);
  const few = add(emptyState(), yearOf(2026).slice(0, 9), '2026-12-01');
  assert.equal(addFile(few, file(other)).summary.doubt, null);
});

test('asks before an older export replaces a newer one', () => {
  const one = add(emptyState(), yearOf(2026), '2026-12-30');
  assert.equal(addFile(one, file(yearOf(2026), '2026-10-03')).summary.doubt, 'older');
  assert.equal(addFile(one, file(yearOf(2026), '2026-12-30')).summary.doubt, null);
});

test('takeOut removes only what it is given', () => {
  const s = takeOut(add(emptyState(), yearOf(2026)), ['202600', 'nothing']);
  assert.equal(Object.keys(s.events).length, 11); assert.equal(s.events['202600'], undefined);
});

test('undoLast puts events and seasons back exactly; what was set since stays', () => {
  const one = add(emptyState(), yearOf(2026), '2026-12-01');
  let two = addFile(one, file(yearOf(2026, 2000).slice(0, 11), '2026-12-30')).state;
  two = setCost(setShow(addRule(takeOut(two, ['202611']), 'expo', 'l2'), 'elm grove fair', 'l1', 'you'), 2026, 'elm grove fair', 500);
  const back = undoLast(two);
  assert.deepEqual(back.events, one.events); assert.deepEqual(back.seasons, one.seasons); assert.equal(back.undo, null);
  assert.equal(back.shows['elm grove fair'].level, 'l1'); assert.equal(back.costs[2026]['elm grove fair'], 500); assert.equal(back.rules.at(-1).word, 'expo');
  assert.equal(undoLast(back), back, 'nothing left to undo');
});

test("removeSeason takes one year's events and costs and nothing else", () => {
  let s = add(add(emptyState(), yearOf(2025), '2026-01-02'), yearOf(2026));
  s = setCost(setCost(setShow(s, 'elm grove fair', 'l1', 'you'), 2025, 'elm grove fair', 1), 2026, 'elm grove fair', 2);
  const r = removeSeason(s, 2025);
  assert.deepEqual(Object.values(r.events).map((e) => e.year), Array(12).fill(2026));
  assert.deepEqual([r.costs, r.seasons, r.undo], [{ 2026: { 'elm grove fair': 2 } }, { 2026: { asOf: '2026-12-30' } }, null]);
  assert.equal(r.shows['elm grove fair'].level, 'l1');
});

test('renaming a level changes no show', () => {
  const s = setShow(emptyState(), 'elm grove fair', 'l1', 'you'), r = renameLevel(s, 'l1', 'Top Crown');
  assert.equal(r.levels[0].name, 'Top Crown'); assert.deepEqual(r.shows, s.shows);
});

test('removing a level moves its shows and rules to the one below; the last one, above', () => {
  let s = addRule(setShow(setShow(emptyState(), 'a fair', 'l2', 'you'), 'b fair', 'l3', 'guess'), 'expo', 'l2');
  let r = removeLevel(s, 'l2');
  assert.deepEqual([r.shows['a fair'], r.rules.at(-1).to, r.levels.map((l) => l.id)], [{ level: 'l3', by: 'you' }, 'l3', ['l1', 'l3']]);
  r = removeLevel(s, 'l3'); assert.equal(r.shows['b fair'].level, 'l2');
});

test('a new level goes just above the last, empty, and moves no show', () => {
  const s = setShow(emptyState(), 'a fair', 'l3', 'you'), r = addLevel(s, 'Local');
  assert.deepEqual(r.levels.map((l) => l.name), ['Elite', 'Key', 'Local', 'Traditional']); assert.deepEqual(r.shows, s.shows);
  assert.equal(new Set(r.levels.map((l) => l.id)).size, 4);
  assert.equal(new Set(addLevel(removeLevel(r, r.levels[2].id), 'Again').levels.map((l) => l.id)).size, 4, 'ids are never used twice at once');
});

test('cannot go under 2 or over 5 levels', () => {
  let s = emptyState(); for (let i = 0; i < 5; i++) s = addLevel(s, 'L' + i); assert.equal(s.levels.length, 5);
  for (let i = 0; i < 5; i++) s = removeLevel(s, s.levels[0].id); assert.equal(s.levels.length, 2);
});

test('setLevels takes a whole new set and leaves no show without a level', () => {
  const s = setShow(setShow(emptyState(), 'a fair', 'l1', 'you'), 'b fair', 'l3', 'you');
  assert.deepEqual(setLevels(s, ['Top Crown', 'Crown', 'Key', 'Local']).levels.map((l) => l.name), ['Top Crown', 'Crown', 'Key', 'Local']);
  const two = setLevels(s, ['A', 'B']); assert.ok(two.levels.some((l) => l.id === two.shows['b fair'].level));
});

test('levels changed on the naming screen: shows follow their own level, not its place', () => {
  const s = setShow(setShow(setShow(emptyState(), 'a fair', 'l1', 'you'), 'b fair', 'l2', 'you'), 'c fair', 'l3', 'you'), at = (r) => ['a fair', 'b fair', 'c fair'].map((k) => r.levels.find((l) => l.id === r.shows[k].level).name);
  assert.deepEqual(at(setLevels(s, [{ id: 'l1', name: 'Elite' }, { id: 'l2', name: 'Key' }, { name: 'New' }, { id: 'l3', name: 'Traditional' }])), ['Elite', 'Key', 'Traditional']);
  assert.deepEqual(at(setLevels(s, [{ id: 'l1', name: 'Elite' }, { id: 'l3', name: 'Traditional' }])), ['Elite', 'Traditional', 'Traditional']);
  assert.deepEqual(at(setLevels(s, [{ id: 'l2', name: 'Key' }, { id: 'l3', name: 'Traditional' }])), ['Key', 'Key', 'Traditional']);
});

test('a cost is kept per season and can be cleared', () => {
  let s = setCost(setCost(emptyState(), 2025, 'a fair', 500), 2026, 'a fair', 700); assert.deepEqual(s.costs, { 2025: { 'a fair': 500 }, 2026: { 'a fair': 700 } });
  s = setCost(s, 2026, 'a fair', null); assert.deepEqual(s.costs, { 2025: { 'a fair': 500 }, 2026: {} });
});

test('the rate stays between 0 and 100', () => assert.deepEqual([setRate(emptyState(), 40).rate, setRate(emptyState(), 900).rate, setRate(emptyState(), -3).rate], [40, 100, 0]));

test('the same word twice is one rule', () => {
  const s = addRule(addRule(emptyState(), ' Expo ', 'l1'), 'expo', 'l2'); assert.equal(s.rules.filter((r) => r.word === 'expo').length, 1);
  assert.equal(s.rules.at(-1).to, 'l2'); assert.deepEqual(removeRule(s, 'expo').rules, emptyState().rules); assert.deepEqual(addRule(emptyState(), '  ', 'l1').rules, emptyState().rules);
});

test('joining never makes a circle', () => {
  const s = joinShows(emptyState(), 'a fair', 'b fair'); assert.deepEqual(joinShows(s, 'b fair', 'a fair').same, s.same); assert.deepEqual(joinShows(s, 'c', 'c').same, s.same);
  assert.deepEqual(unjoin(s, 'a fair').same, {});
});

test('parseState reads back what was saved', () => {
  const s = setCost(add(emptyState(), yearOf(2026)), 2026, 'elm grove fair', 500); assert.deepEqual(parseState(JSON.stringify(s)), s);
  assert.equal(total(parseState(JSON.stringify(s))), 78000);
});

test('parseState refuses what is not ours, what is damaged, and a newer version', () => {
  const says = (text, about) => assert.throws(() => parseState(text), (e) => e instanceof FileProblem && about.test(e.say));
  says('hello', /isn't a My Event Analyzer file/); says('{"a":1}', /isn't a My Event Analyzer file/); says('null', /isn't a My Event Analyzer file/);
  says(JSON.stringify({ ...emptyState(), v: 4 }), /newer version/);
  says(JSON.stringify({ ...emptyState(), events: { 1: { id: '1', name: 'A' } } }), /damaged/);
  says(JSON.stringify({ ...emptyState(), levels: [] }), /damaged/);
});

test('undoing a tier puts that one show back as it was, and leaves everything else alone', () => {
  const was = { ...emptyState(), shows: { 'elm grove fair': { level: 'l1', by: 'guess', asked: 2026 } } }, moved = setShow(was, 'elm grove fair', 'l2', 'you'), later = setShow(moved, 'harbor show', 'l3', 'you');
  assert.deepEqual(putBack(later, 'elm grove fair', was).shows, { 'elm grove fair': { level: 'l1', by: 'guess', asked: 2026 }, 'harbor show': { level: 'l3', by: 'you' } });
  assert.deepEqual(putBack(setShow(emptyState(), 'elm grove fair', 'l2', 'you'), 'elm grove fair', emptyState()).shows, {}, 'one nothing was written for has nothing written again');
  const joined = { ...emptyState(), same: { 'old fair': 'elm grove fair' } }; assert.deepEqual(putBack(setShow(joined, 'old fair', 'l2', 'you'), 'old fair', joined).shows, {});
});
