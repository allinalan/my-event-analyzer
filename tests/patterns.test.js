// After a tier is fixed by hand: which others are worth asking about.
import test from 'node:test';
import assert from 'node:assert/strict';
import { addFile, addRule, emptyState, setShow } from '../src/state.js';
import { levelOf, showList } from '../src/shows.js';
import { likeIt } from '../src/quiz.js';
import { ev, file } from './made-up.js';

const A = ['Amber', 'Birch', 'Cedar', 'Dover', 'Ember', 'Flint', 'Grove', 'Haven', 'Iris', 'Jasper', 'Knoll', 'Laurel', 'Maple', 'Nettle', 'Onyx', 'Poplar', 'Quartz', 'Raven', 'Sable', 'Tulip'], B = ['Parade', 'Jubilee', 'Roundup', 'Gathering'];
const base = (more = []) => { let s = addFile(emptyState(), file([...A.map((a, i) => ev(`9${i}`, `${a} ${B[i % 4]}`, `2026-0${1 + (i % 9)}-10`, Math.round(60000 / (1 + i)))), ...more])).state; showList(s).forEach((x, i) => { s = setShow(s, x.key, i < 2 ? 'l1' : i < 6 ? 'l2' : 'l3', 'guess'); }); return s; };
const more = [ev('1', 'Harbor Lakes Quilt Market', '2026-03-03', 5200), ev('2', 'Summit Lakes Quilt Market', '2026-04-04', 4700), ev('3', 'Valley Quilt Market Lakes', '2026-05-05', 900)];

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
