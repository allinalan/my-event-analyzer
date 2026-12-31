// How often the guesser is right on made-up divisions. One test file per number of levels, so they run side by side.
import test from 'node:test';
import assert from 'node:assert/strict';
import { learner } from '../src/learner.js';
import { division } from './made-up.js';

export const right = (S, L, taps) => {
  const M = learner(S, L), A = {};
  for (let q = 0; q < taps; q++) { const i = M.next(A); A[i] = S[i].t; }
  return M.guess(A).filter((g, i) => g.l === S[i].t).length / S.length;
};

export const accurate = (L, taps, least) =>
  test(`${L} levels, ${taps} taps: at least ${least * 100}% right on made-up divisions of 150 shows`, () => {
    const all = Array.from({ length: 15 }, (_, i) => right(division((i + 1) * 7753, 150, L), L, taps));
    const avg = all.reduce((a, b) => a + b, 0) / all.length;
    assert.ok(avg >= least, `was ${avg.toFixed(3)}`);
  });
