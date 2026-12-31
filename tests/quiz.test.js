import test from 'node:test';
import assert from 'node:assert/strict';
import { startQuiz, resumeQuiz, keepQuiz, current, answer, back, notAShow, fiveMore, review, finish, newYear, settle } from '../src/quiz.js';
import { emptyState, addFile, addLevel, addRule, setLevels, setShow, removeLevel } from '../src/state.js';
import { levelOf, showList } from '../src/shows.js';
import { division, ev, file } from './made-up.js';

const name = (i) => 'Show ' + String.fromCharCode(97 + Math.floor(i / 26), 97 + (i % 26)).repeat(3);
/** A state holding a made-up division; right[key] is the level each show really has. */
function made(n, L = 3, seed = 7753) {
  const S = division(seed, n, L), right = {};
  const events = S.flatMap((s, i) => Array.from({ length: s.n }, (_, d) => ev(`${i}-${d}`, name(i), `2026-${String((d % 12) + 1).padStart(2, '0')}-10`, s.x)));
  let state = setLevels(emptyState(), ['A', 'B', 'C', 'D', 'E'].slice(0, L));
  if (events.length) state = addFile(state, file(events)).state;
  S.forEach((s, i) => { right[name(i).toLowerCase()] = s.t; });
  return { state, right };
}
const play = (quiz, right) => { for (let c; (c = current(quiz)); ) quiz = answer(quiz, right[c.show.key]); return quiz; };

test('goal is 10 for 2 and 3 levels, 15 for 4 and 5', () => {
  assert.deepEqual([2, 3, 4, 5].map((L) => current(startQuiz(made(40, L).state)).goal), [10, 10, 15, 15]);
});

test('the first question is the biggest show, and says why', () => {
  const { state } = made(40), c = current(startQuiz(state));
  assert.equal(c.show.key, showList(state)[0].key); assert.deepEqual([c.number, c.why], [1, 'Your biggest show.']);
});

test('the second is the one with the most dates; after that it says what the answer decides', () => {
  let q = startQuiz(made(40).state); q = answer(q, 0); const c = current(q);
  assert.match(c.why, /^One answer covers all \d+ dates\.$/); assert.ok(c.show.dates > 1);
  assert.match(current(answer(q, 1)).why, /^Could be (A or B|B or C|A or C)\. Your answer helps sort the ones like it\.$/);
});

test('ten answers, then it is done', () => {
  const { state, right } = made(40), q = play(startQuiz(state), right);
  assert.equal(current(q), null); assert.deepEqual([review(q).answered, review(q).canMore], [10, true]);
  assert.equal(current(fiveMore(q)).number, 11); assert.equal(current(fiveMore(q)).goal, 15);
});

test('a skip is not an answer, is not asked again, and comes up first under check', () => {
  const { state, right } = made(40), first = current(startQuiz(state)).show.key; let q = answer(startQuiz(state), null);
  assert.equal(current(q).number, 1); assert.notEqual(current(q).show.key, first);
  q = play(q, right); assert.equal(review(q).answered, 10); assert.equal(review(q).check[0].key, first);
});

test('Not a show is not an answer, and the show leaves the review', () => {
  const { state, right } = made(40), first = current(startQuiz(state)).show.key, q = play(notAShow(startQuiz(state), 'realtor'), right), r = review(q);
  assert.equal(r.answered, 10); assert.ok(![...r.check, ...r.rest].some((x) => x.key === first)); assert.equal(r.check.length + r.rest.length, 39);
  assert.deepEqual(levelOf(finish(state, q, {}), first), { level: 'realtor', by: 'you' });
});

test('back undoes the last answer, skip or "not a show"', () => {
  const q = startQuiz(made(40).state), first = current(q).show.key;
  for (const f of [(x) => answer(x, 1), (x) => answer(x, null), (x) => notAShow(x, 'mall')]) assert.equal(current(back(f(q))).show.key, first);
  assert.equal(back(q), q, 'nothing to undo');
});

test('review: at most 5 to check, least sure first; the rest biggest first; every show once', () => {
  const { state, right } = made(120), r = review(play(startQuiz(state), right));
  assert.ok(r.check.length > 0 && r.check.length <= 5); assert.ok(r.check.every((x, i) => x.sure < 0.7 && (!i || r.check[i - 1].sure <= x.sure)));
  assert.ok(r.rest.every((x, i) => !i || r.rest[i - 1].show.x >= x.show.x)); assert.equal(new Set([...r.check, ...r.rest].map((x) => x.key)).size, 120);
});

test('small divisions: none, one and seven shows', () => {
  assert.equal(current(startQuiz(emptyState())), null); assert.deepEqual(review(startQuiz(emptyState())), { check: [], rest: [], answered: 0, canMore: false });
  for (const n of [1, 7]) {
    const { state, right } = made(n), q0 = startQuiz(state); assert.equal(current(q0).goal, n);
    const q = play(q0, right); assert.deepEqual([review(q).answered, review(q).canMore, review(q).rest.length], [n, false, n]);
  }
});

test('finish marks answers and fixes "you" and the rest "guess"', () => {
  const { state, right } = made(40), q = play(startQuiz(state), right), r = review(q), fixed = r.rest.find((x) => !x.you).key, done = finish(state, q, { [fixed]: 'l3' });
  const by = Object.values(done.shows).map((p) => p.by); assert.equal(by.filter((b) => b === 'you').length, 11); assert.equal(by.length, 40);
  assert.deepEqual(done.shows[fixed], { level: 'l3', by: 'you' }); assert.equal(done.quiz, null);
});

test('only your own picks teach the next quiz', () => {
  const { state, right } = made(40), done = finish(state, play(startQuiz(state), right), {}), again = startQuiz(done);
  assert.equal(Object.keys(again.known).length, 10); assert.equal(current(again).number, 1); assert.ok(!done.shows[current(again).show.key] || done.shows[current(again).show.key].by === 'guess');
});

test('after a new level: your own picks stay, only guesses move', () => {
  const { state, right } = made(60), done = finish(state, play(startQuiz(state), right), {}), more = addLevel(done, 'Extra');
  const low = showList(more).filter((s) => right[s.key] === 2), extra = new Set(low.slice(0, low.length / 2).map((s) => s.key));
  const four = Object.fromEntries(Object.entries(right).map(([k, l]) => [k, l < 2 ? l : extra.has(k) ? 2 : 3]));
  const after = finish(more, play(startQuiz(more), four), {});
  for (const [k, p] of Object.entries(done.shows)) if (p.by === 'you') assert.deepEqual(after.shows[k], p);
  assert.ok(Object.values(after.shows).some((p) => p.level === 'l4' && p.by === 'guess'), 'some guesses moved into the new level');
});

test('a show a rule already placed is not asked and keeps the rule', () => {
  const { state, right } = made(12), key = current(startQuiz(state)).show.key, s = addRule(state, key, 'l3'), q = play(startQuiz(s), right);
  assert.ok(!q.steps.some((t) => q.shows[t.i].key === key)); assert.equal(review(q).rest.find((x) => x.key === key).level, 'l3');
  assert.deepEqual(levelOf(finish(s, q, {}), key), { level: 'l3', by: 'rule' });
});

test('a quiz left half done picks up where it was, even after a level is removed or a file is added', () => {
  const { state } = made(40); let q = startQuiz(state); for (const a of [0, 1, null, 2]) q = answer(q, a); q = notAShow(q, 'mall');
  const kept = JSON.parse(JSON.stringify({ ...state, quiz: keepQuiz(q) })), again = resumeQuiz(kept);
  assert.deepEqual(again.steps, q.steps); assert.deepEqual(current(again), current(q));
  const less = resumeQuiz(removeLevel(kept, 'l2')); assert.deepEqual(less.steps.map((t) => t.a), [0, 1, null, 1, 'mall']);
  const more = resumeQuiz(addFile(kept, file([ev('new', 'Giant New Expo', '2026-06-06', 999999)])).state);
  assert.deepEqual(more.steps.map((t) => more.shows[t.i].key), q.steps.map((t) => q.shows[t.i].key));
  assert.deepEqual(resumeQuiz(state).steps, []);
  const fixed = { ...kept, quiz: keepQuiz({ ...q, fixes: { 'show aaaaaa': 'l2', 'show bababa': 'mall' } }) }; assert.deepEqual(resumeQuiz(removeLevel(fixed, 'l2')).fixes, { 'show aaaaaa': 'l3', 'show bababa': 'mall' });
});

// ---- a new file, after the quiz ----

/** 30 shows in 2025, sorted: sizes 30,000 down to 1,000; top 3 are Elite, next 7 Key. */
function sorted() {
  const events = Array.from({ length: 30 }, (_, i) => ev('a' + i, name(i), '2025-03-10', (30 - i) * 1000));
  let s = addFile(emptyState(), file(events, '2025-12-30')).state;
  for (let i = 0; i < 30; i++) s = setShow(s, name(i).toLowerCase(), i < 3 ? 'l1' : i < 10 ? 'l2' : 'l3', i % 2 ? 'you' : 'guess');
  return { s, events };
}
const next2026 = (list) => file(list.map(([i, x], n) => ev('b' + n, typeof i === 'number' ? name(i) : i, '2026-03-10', x)));

test('known shows keep their level and are not asked', () => {
  const { s } = sorted(), r = newYear(addFile(s, next2026([[0, 30000], [5, 25000], [20, 9000]])).state, 2026);
  assert.deepEqual([r.ask, r.known, r.byName, r.guessed], [[], 3, 0, 0]); assert.deepEqual(r.state.shows, s.shows);
});

test('asks about a new show that is not small, and says what it looks like', () => {
  const { s } = sorted(), r = newYear(addFile(s, next2026([['Brand New Expo', 24000], ['Tiny Market', 300]])).state, 2026);
  assert.deepEqual(r.ask.map((a) => a.key), ['brand new expo']); assert.equal(r.ask[0].level, 'l2');
  assert.equal(r.ask[0].why, 'New show. Mar, $24,000. About the size of your Key shows.');
  assert.deepEqual([r.known, r.byName, r.guessed], [0, 0, 1]); assert.deepEqual(r.state.shows['tiny market'], { level: 'l3', by: 'guess' }); assert.equal(r.state.shows['brand new expo'].level, 'l2');
});

test('asks about a known show that outgrew its level, once a year', () => {
  const { s } = sorted(), with26 = addFile(s, next2026([[5, 58300], [6, 28000]])).state, r = newYear(with26, 2026);
  assert.deepEqual(r.ask.map((a) => [a.key, a.level, a.why]), [[name(5).toLowerCase(), 'l2', 'You had it as Key. This year it did $58,300, as big as your Elite shows.']]);
  const kept = settle(r.state, 2026, [name(5).toLowerCase()], {}); assert.deepEqual(newYear(kept, 2026).ask, []); assert.equal(levelOf(kept, name(5).toLowerCase()).level, 'l2');
});

test('asks at most 5, biggest first', () => {
  const { s } = sorted(), r = newYear(addFile(s, next2026(Array.from({ length: 9 }, (_, i) => [`New ${name(i)}`, 29000 - i * 500]))).state, 2026);
  assert.equal(r.ask.length, 5); assert.deepEqual(r.ask.map((a) => a.show.x), [29000, 28500, 28000, 27500, 27000]); assert.equal(r.guessed, 4);
});

test('counts what rules sorted by name, service events too', () => {
  const { s } = sorted(), r = newYear(addFile(s, next2026([['Sharpening Service Event', 500], ['Riverbend Mall', 700], [1, 29000]])).state, 2026);
  assert.deepEqual([r.known, r.byName, r.guessed, r.ask], [1, 2, 0, []]);
});

test('adding last year later sorts its shows too', () => {
  const { s } = sorted(), r = newYear(addFile(s, file([ev('c1', 'Old Closed Fair', '2024-05-05', 2000), ev('c2', name(0), '2024-03-03', 90000)], '2025-12-31')).state, 2024);
  assert.equal(levelOf(r.state, 'old closed fair').level, 'l3'); assert.deepEqual([r.known, r.guessed, r.ask], [1, 1, []]);
});

test('what you changed in the review counts as yours when it asks 5 more, and a later answer wins', () => {
  const { state, right } = made(60), q = play(startQuiz(state), right), [a, b, c] = review(q).rest.filter((x) => !x.you).map((x) => x.key), more = fiveMore({ ...q, fixes: { [a]: 'l1', [b]: 'l1', [c]: 'mall' } });
  const asked = []; let m = more; for (let s; (s = current(m)); ) { asked.push(s.show.key); m = answer(m, right[s.show.key]); }
  assert.equal(asked.length, 5); assert.ok(![a, b, c].some((k) => asked.includes(k)), 'not asked again'); const r = review(m); assert.ok(![...r.check, ...r.rest].some((x) => x.key === c)); assert.equal(r.rest.find((x) => x.key === a).you, true);
  const again = resumeQuiz(JSON.parse(JSON.stringify({ ...state, quiz: keepQuiz(more) }))); assert.deepEqual(current(again), current(more), 'kept when the tab is closed');
  const done = finish(state, m); assert.deepEqual([done.shows[a], done.shows[b], done.shows[c]], [{ level: 'l1', by: 'you' }, { level: 'l1', by: 'you' }, { level: 'mall', by: 'you' }]); for (const k of asked) assert.deepEqual(done.shows[k], { level: ['l1', 'l2', 'l3'][right[k]], by: 'you' });
});
test('going back to a show and answering it again drops what the review had for it', () => {
  const { state } = made(1), key = showList(state)[0].key, skipped = answer(startQuiz(state), null), again = answer(back({ ...skipped, fixes: { [key]: 'l3' } }), 0); assert.deepEqual(finish(state, again).shows[key], { level: 'l1', by: 'you' });
});
test('removing a level moves what the review had taught too', () => {
  const { state, right } = made(60), q = play(startQuiz(state), right), a = review(q).rest.find((x) => !x.you).key, kept = { ...state, quiz: keepQuiz(fiveMore({ ...q, fixes: { [a]: 'l2' } })) }; assert.deepEqual(finish(removeLevel(kept, 'l2'), resumeQuiz(removeLevel(kept, 'l2'))).shows[a], { level: 'l3', by: 'you' });
});
test('a new year: only what you tapped is yours; a guess you left alone stays a guess and is not asked again', () => {
  const { s } = sorted(), r = newYear(addFile(s, next2026([['Brand New Expo', 24000], ['Other New Expo', 25000]])).state, 2026), kept = settle(r.state, 2026, r.ask.map((a) => a.key), { 'brand new expo': 'l1' });
  assert.deepEqual([kept.shows['brand new expo'], kept.shows['other new expo']], [{ level: 'l1', by: 'you', asked: 2026 }, { level: 'l2', by: 'guess', asked: 2026 }]); assert.deepEqual(newYear(kept, 2026).ask, []);
});
