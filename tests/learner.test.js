import test from 'node:test';
import assert from 'node:assert/strict';
import { learner } from '../src/learner.js';
import { division } from './made-up.js';
import { right } from './accuracy.js';

test('first asks the biggest show, then the one with the most dates', () => {
  const S = [{ x: 500, n: 1 }, { x: 90000, n: 1 }, { x: 700, n: 30 }, { x: 4000, n: 1 }], M = learner(S, 3);
  assert.equal(M.next({}), 1); assert.equal(M.next({ 1: 0 }), 2);
  assert.equal(M.next({}, { 1: true }), 3, 'a skipped show is not asked again');
});

test('same answers, same guesses, every time', () => {
  const S = division(99, 40, 3), A = { 0: S[0].t, 5: S[5].t };
  assert.deepEqual(learner(S, 3).guess(A), learner(S, 3).guess(A)); assert.equal(learner(S, 3).next(A), learner(S, 3).next(A));
});

test('no guess is broken with 150 answers', () => {
  const S = division(5, 160, 4), A = Object.fromEntries(S.slice(0, 150).map((s, i) => [i, s.t]));
  for (const g of learner(S, 4).guess(A)) assert.ok(g.sure > 0 && g.sure <= 1.0001 && g.o.every(Number.isFinite));
});

test('400 shows and 5 levels: ten questions in under 2 seconds', () => {
  const S = division(3, 400, 5), t = performance.now(); right(S, 5, 10);
  assert.ok(performance.now() - t < 2000, `${Math.round(performance.now() - t)} ms`);
});

test('every show asked: nothing left to ask', () => assert.equal(learner([{ x: 5, n: 1 }], 3).next({ 0: 1 }), -1));
