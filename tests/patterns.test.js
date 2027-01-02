// After a tier is fixed by hand: which others are worth asking about.
import test from 'node:test';
import assert from 'node:assert/strict';
import { addFile, addRule, emptyState, setShow } from '../src/state.js';
import { levelOf, showList } from '../src/shows.js';
import { likeIt } from '../src/quiz.js';
import { ev, file } from './made-up.js';

const A = ['Amber', 'Birch', 'Cedar', 'Dover', 'Ember', 'Flint', 'Grove', 'Haven', 'Iris', 'Jasper', 'Knoll', 'Laurel', 'Maple', 'Nettle', 'Onyx', 'Poplar', 'Quartz', 'Raven', 'Sable', 'Tulip'], B = ['Parade', 'Jubilee', 'Roundup', 'Gathering'];
const base = (more = []) => { let s = addFile(emptyState(), file([...A.map((a, i) => ev(`9${i}`, `${a} ${B[i % 4]}`, `2026-0${1 + (i % 9)}-10`, Math.round(60000 / (1 + i)))), ...more])).state; showList(s).forEach((x, i) => { s = setShow(s, x.key, i < 2 ? 'l1' : i < 6 ? 'l2' : 'l3', 'guess'); }); return s; };
const more = [ev('1', 'Harbor Lakes Quilt Market', '2026-03-03', 5200), ev('2', 'Summit Lakes Quilt Market', '2026-04-04', 5600), ev('3', 'Valley Quilt Market Lakes', '2026-05-05', 900)];

test('a show with nearly the same name, about the same size, is asked about', () => {
  let s = base(more); s = setShow(s, 'harbor lakes quilt market', 'l2', 'you'); const ask = likeIt(s, 'harbor lakes quilt market'), it = ask.find((a) => a.key === 'summit lakes quilt market');
  assert.equal(it.to, 'l2'); assert.equal(it.from, 'l3'); assert.equal(it.like, 'name'); assert.ok(!ask.some((a) => a.key === 'valley quilt market lakes'), 'a much smaller one is not'); assert.ok(ask.length <= 5);
});
test('what they picked, and what a rule decides, is never asked about', () => {
  let s = setShow(setShow(base(more), 'harbor lakes quilt market', 'l2', 'you'), 'summit lakes quilt market', 'l3', 'you'); assert.ok(!likeIt(s, 'harbor lakes quilt market').some((a) => a.key === 'summit lakes quilt market'));
  s = addRule(setShow(base(more), 'harbor lakes quilt market', 'l2', 'you'), 'summit', 'l3'); assert.ok(!likeIt(s, 'harbor lakes quilt market').some((a) => a.key === 'summit lakes quilt market'));
});
test('several picks that move the line are noticed by size alone', () => {
  let s = base(); for (const k of showList(s).slice(0, 2)) s = setShow(s, k.key, 'l1', 'you'); const [a, b, c, d] = showList(s).slice(6, 12).map((x) => x.key); for (const k of [b, c, d]) s = setShow(s, k, 'l2', 'you');
  const ask = likeIt(s, d); assert.ok(ask.some((x) => x.key === a && x.to === 'l2' && x.like === 'size'), JSON.stringify(ask)); for (const x of ask) assert.equal(levelOf(s, x.key).by, 'guess');
});
test('nothing is asked when it was called something that is not a tier', () => { const s = setShow(base(more), 'harbor lakes quilt market', 'other', 'you'); assert.deepEqual(likeIt(s, 'harbor lakes quilt market'), []); });

// ---- sales per day: an eleven day fair and a four day one can sell the same and not be the same tier ----
import { eventRows } from '../src/numbers.js';
import { learner } from '../src/learner.js';
const run = (id, name, from, to, x) => ev(id, name, from, x, Math.ceil(x / 400), to);

test('a show knows its days and what it sold on each', () => {
  const s = addFile(emptyState(), file([run('1', 'Harbor Fair', '2026-04-10', '2026-04-20', 22000), run('2', 'Lakes Fair', '2026-09-04', '2026-09-07', 17000), run('3', 'Month Market', '2026-10-01', '2026-10-31', 31000)])).state, by = Object.fromEntries(showList(s).map((x) => [x.key, x]));
  assert.deepEqual([by['harbor fair'].days, by['harbor fair'].perDay, by['lakes fair'].days, by['lakes fair'].perDay], [11, 2000, 4, 4250]); assert.equal(by['month market'].perDay, null, 'a whole month in one line is not a show that ran every day');
  const r = eventRows(s, 2026).find((x) => x.key === 'harbor fair'); assert.deepEqual([r.days, r.perDay], [11, 2000]);
});
test('of two that sold the same, the shorter one is guessed higher', () => {
  const S = Array.from({ length: 40 }, (_, i) => ({ x: Math.round(60000 / (1 + i * 0.5)), n: 1, days: 3 })), A = Object.fromEntries(S.map((_, i) => [i, i < 4 ? 0 : i < 12 ? 1 : 2]).filter(([i]) => i % 2)); S.push({ x: 9000, n: 1, days: 2 }, { x: 9000, n: 1, days: 11 });
  const G = learner(S, 3).guess(A); assert.equal(G[40].l, 1); assert.equal(G[41].l, 2);
});
test('moving a long fair down does not put a shorter one in doubt that sells more a day', () => {
  let s = base([run('1', 'Harbor County Fair', '2026-04-10', '2026-04-20', 24900), run('2', 'Lakes County Fair', '2026-09-04', '2026-09-07', 17400), run('3', 'Summit County Fair', '2026-08-04', '2026-08-13', 16000)]); for (const k of ['harbor', 'lakes', 'summit']) s = setShow(s, `${k} county fair`, 'l2', 'guess');
  const ask = likeIt(setShow(s, 'harbor county fair', 'l3', 'you'), 'harbor county fair').map((a) => a.key); assert.ok(!ask.includes('lakes county fair'), 'it sells $4,350 a day, not $2,264'); assert.ok(ask.includes('summit county fair'));
  const up = likeIt(setShow({ ...s, shows: { ...s.shows, 'harbor county fair': { level: 'l3', by: 'guess' } } }, 'lakes county fair', 'l2', 'you'), 'lakes county fair'); assert.ok(!up.some((a) => a.key === 'harbor county fair'), 'and moving the better one up says nothing about the weaker one');
});
test('a guess that was already in doubt before this pick is not brought up by it', () => {
  // the biggest show is down as the lowest tier, from some older guess: nothing to do with the small one picked here
  let s = base(); const [top, a, b] = showList(s).map((x) => x.key), low = showList(s).at(-1).key; for (const k of [a, b]) s = setShow(s, k, 'l1', 'you'); for (const k of showList(s).slice(4, 9)) s = setShow(s, k.key, 'l2', 'you');
  s = { ...s, shows: { ...s.shows, [top]: { level: 'l3', by: 'guess' } } }; assert.ok(!likeIt(setShow(s, low, 'l3', 'you'), low).some((x) => x.key === top));
});
test('every one asked about is asked about the tier that was just picked', () => {
  let s = base(); for (const k of showList(s).slice(0, 2)) s = setShow(s, k.key, 'l1', 'you'); const [a, b, c, d] = showList(s).slice(6, 12).map((x) => x.key); for (const k of [b, c, d]) s = setShow(s, k, 'l2', 'you'); for (const x of likeIt(s, d)) assert.equal(x.to, 'l2');
});
