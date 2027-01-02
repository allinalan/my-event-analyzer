// The ten taps: what to ask, what to do with the answers, and what to ask about a new year.
import { learner } from './learner.js';
import { alike } from './names.js';
import { GROUPS, keyOf, levelOf, showList, worked } from './shows.js';
import { setShow } from './state.js';

const SURE = 0.7, MOST_TO_CHECK = 5;
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const money = (n) => (n < 0 ? '−$' : '$') + Math.abs(Math.round(n)).toLocaleString('en-US');

// one learner per list of shows: setting it up is the slow part
const learners = new WeakMap();
function learnerFor(shows, L) {
  let kept = learners.get(shows);
  if (kept?.L !== L) learners.set(shows, kept = { L, it: learner(shows, L) });
  return kept.it;
}

// ---- the quiz. steps: [{ i: which show, a: a level's place | null for a skip | a group }]; fixes: levels changed in the review;
// taught: fixes from an earlier review, by show, that count as answers from then on ----

export function startQuiz(state, goal) {
  const shows = showList(state), known = {}, ruled = {};
  shows.forEach((s, i) => {
    const at = levelOf(state, s.key), l = at && state.levels.findIndex((x) => x.id === at.level);
    if (at && l >= 0 && at.by !== 'guess') (at.by === 'you' ? known : ruled)[i] = l;
  });
  return { shows, levels: state.levels, known, ruled, goal: goal ?? (state.levels.length > 3 ? 15 : 10), steps: [], taught: {}, fixes: {} };
}

/** What to keep so a quiz left half done can go on: by show and level, since places move when a file is added. */
export const keepQuiz = (quiz) => ({ goal: quiz.goal, steps: quiz.steps.map(({ i, a }) => ({ key: quiz.shows[i].key, a: typeof a === 'number' ? quiz.levels[a].id : a })), taught: quiz.taught, fixes: quiz.fixes });
export function resumeQuiz(state) {
  const quiz = startQuiz(state, state.quiz?.goal);
  const steps = (state.quiz?.steps || []).map(({ key, a }) => {
    const l = state.levels.findIndex((x) => x.id === a);
    return { i: quiz.shows.findIndex((s) => s.key === key), a: a === null || GROUPS.includes(a) ? a : l >= 0 ? l : undefined };
  });
  return { ...quiz, steps: steps.filter((s) => s.i >= 0 && s.a !== undefined), taught: state.quiz?.taught || {}, fixes: state.quiz?.fixes || {} };
}

/** The fixes that count: { which show: what it was set to }, as a level's place or a group. */
const taught = (quiz, pick) => Object.fromEntries(quiz.shows.map((s, i) => [i, quiz.taught[s.key]]).filter(([, l]) => l).map(([i, l]) => [i, GROUPS.includes(l) ? l : quiz.levels.findIndex((x) => x.id === l)]).filter(([, l]) => l !== -1 && pick(l)));
const answers = (quiz) => ({ ...quiz.known, ...taught(quiz, (l) => typeof l === 'number'), ...Object.fromEntries(quiz.steps.filter((s) => typeof s.a === 'number').map((s) => [s.i, s.a])) });
const answered = (quiz) => quiz.steps.filter((s) => typeof s.a === 'number').length;
const notAsked = (quiz) => ({ ...Object.fromEntries(Object.keys(quiz.ruled).map((i) => [i, true])), ...taught(quiz, (l) => typeof l === 'string'), ...Object.fromEntries(quiz.steps.filter((s) => typeof s.a !== 'number').map((s) => [s.i, true])) });
const left = (quiz) => { const A = answers(quiz), skip = notAsked(quiz); return quiz.shows.filter((_, i) => A[i] == null && !skip[i]).length; };

/** The question on screen, or null when there is nothing more to ask. */
export function current(quiz) {
  const done = answered(quiz), can = left(quiz);
  if (done >= quiz.goal || !can) return null;
  const A = answers(quiz), it = learnerFor(quiz.shows, quiz.levels.length), i = it.next(A, notAsked(quiz)), show = quiz.shows[i], so = Object.keys(A).length;
  let why;
  if (so === 0) why = i === 0 ? 'Your biggest show.' : 'One of your biggest shows.';
  else if (so === 1 && show.n > 1) why = `One answer covers all ${show.dates} dates.`;
  else {
    const o = it.guess(A)[i].o, two = o.map((_, l) => l).sort((a, b) => o[b] - o[a]).slice(0, 2).sort((a, b) => a - b).map((l) => quiz.levels[l].name);
    why = `Could be ${two.join(' or ')}. Your answer helps sort the ones like it.`;
  }
  return { show, number: done + 1, goal: Math.min(quiz.goal, done + can), why };
}

/** The newest answer is the one that counts, so it drops what the review had for that show. */
const step = (quiz, a) => { const c = current(quiz); return c ? { ...quiz, steps: [...quiz.steps, { i: quiz.shows.indexOf(c.show), a }], fixes: Object.fromEntries(Object.entries(quiz.fixes).filter(([key]) => key !== c.show.key)) } : quiz; };
/** level: its place, best = 0. null = not sure, skip it. */
export const answer = (quiz, level) => step(quiz, level);
/** Service, realtor, mall or other: not a show, so it teaches nothing about levels. */
export const notAShow = (quiz, group) => step(quiz, group);
export const back = (quiz) => (quiz.steps.length ? { ...quiz, steps: quiz.steps.slice(0, -1) } : quiz);
/** Five more questions. What was changed in the review is yours, so from here on it teaches too and isn't asked. */
export const fiveMore = (quiz) => ({ ...quiz, goal: answered(quiz) + 5, taught: { ...quiz.taught, ...quiz.fixes }, fixes: {} });

/** Every show and its level: what to check first (skipped, then least sure), then the rest, biggest first. */
export function review(quiz) {
  const done = answered(quiz);
  if (!quiz.shows.length) return { check: [], rest: [], answered: done, canMore: false };
  const G = learnerFor(quiz.shows, quiz.levels.length).guess(answers(quiz)), at = new Map([...quiz.steps.map((s) => [s.i, s.a]), ...Object.entries(taught(quiz, () => true)).map(([i, l]) => [Number(i), l])]);
  const rows = quiz.shows.map((show, i) => {
    const l = quiz.ruled[i] ?? G[i].l;
    return { key: show.key, show, level: quiz.levels[l].id, sure: quiz.ruled[i] != null ? 1 : G[i].sure, you: G[i].you, skipped: at.get(i) === null, out: GROUPS.includes(at.get(i)) };
  }).filter((r) => !r.out);
  const check = [...rows.filter((r) => r.skipped), ...rows.filter((r) => !r.skipped && r.sure < SURE).sort((a, b) => a.sure - b.sure)].slice(0, MOST_TO_CHECK);
  return { check, rest: rows.filter((r) => !check.includes(r)), answered: done, canMore: left(quiz) > 0 };
}

/** Writes it all down: answers and fixes as yours, everything else as a guess. fixes: { [key]: a level's id or a group } */
export function finish(state, quiz, fixes = quiz.fixes) {
  const { check, rest } = review(quiz), mine = new Set(quiz.steps.filter((s) => typeof s.a === 'number').map((s) => quiz.shows[s.i].key));
  const ruled = new Set(Object.keys(quiz.ruled).map((i) => quiz.shows[i].key));
  let s = { ...state, quiz: null };
  for (const { i, a } of quiz.steps) if (GROUPS.includes(a)) s = setShow(s, quiz.shows[i].key, a, 'you');
  for (const r of [...check, ...rest]) if (!ruled.has(r.key)) s = setShow(s, r.key, r.level, mine.has(r.key) ? 'you' : 'guess');
  for (const [key, level] of Object.entries({ ...quiz.taught, ...fixes })) s = setShow(s, key, level, 'you');
  return s;
}

// ---- a tier fixed by hand: which others look like it ----

const NAMES_ALIKE = 0.5, TIMES_BIGGER = 2, SURE_ENOUGH = 0.8, MOVED = 0.02, MOST_LIKE_IT = 5;
/**
 * After a pick by hand, the guesses it puts in doubt, biggest first: [{ key, show, from, to, like, as }]. like: 'name' (nearly the same name and about
 * the same size, and not one that sells more a day than a show that went down, or less than one that went up) or 'size' (this pick made
 * that tier likelier for it, going by every pick so far). On a real division about seven in ten were wrong before: good enough to ask about, not to change
 * without asking. So nothing here changes anything.
 */
export function likeIt(state, key) {
  const shows = showList(state), me = shows.find((s) => s.key === key), at = shows.map((s) => levelOf(state, s.key)), place = (i) => (at[i] ? state.levels.findIndex((l) => l.id === at[i].level) : -1), mine = shows.indexOf(me);
  if (!me || at[mine]?.by !== 'you' || place(mine) < 0) return [];
  const known = {}; shows.forEach((s, i) => { if (at[i]?.by === 'you' && place(i) >= 0) known[i] = place(i); });
  const it = learnerFor(shows, state.levels.length), { [mine]: _, ...others } = known, G = it.guess(known), before = it.guess(others), to = place(mine), id = (l) => state.levels[l].id;
  const aDay = (s) => s.x / s.days, follows = (show, was) => (to > was ? aDay(show) <= aDay(me) : aDay(show) >= aDay(me));
  return shows.flatMap((show, i) => {
    const was = place(i); if (at[i]?.by !== 'guess' || was < 0) return [];
    if (was !== to && alike(show.name, me.name) >= NAMES_ALIKE && Math.max(show.x, me.x) <= TIMES_BIGGER * Math.min(show.x, me.x) && follows(show, was)) return [{ key: show.key, show, from: id(was), to: id(to), like: 'name', as: me.name }];
    return was !== to && G[i].l === to && G[i].sure >= SURE_ENOUGH && G[i].o[to] - before[i].o[to] >= MOVED ? [{ key: show.key, show, from: id(was), to: id(to), like: 'size' }] : [];
  }).slice(0, MOST_LIKE_IT);
}

// ---- a new file, once the quiz has been done ----

const middle = (list) => { const s = [...list].sort((a, b) => a - b); return s.length ? s[Math.floor(s.length / 2)] : null; };

/** Gives every new show a level, and picks out the few worth asking about. */
export function newYear(state, year) {
  const shows = showList(state), names = new Set(state.levels.map((l) => l.id)), place = (id) => state.levels.findIndex((l) => l.id === id);
  const known = {}; shows.forEach((s, i) => { const at = levelOf(state, s.key); if (at?.by === 'you' && names.has(at.level)) known[i] = place(at.level); });
  const fresh = shows.map((show, i) => ({ show, i })).filter(({ show }) => !levelOf(state, show.key));
  const G = fresh.length ? learnerFor(shows, state.levels.length).guess(known) : [];

  let next = state;
  const ask = [];
  for (const { show, i } of fresh) {
    const { id, name } = state.levels[G[i].l];
    next = setShow(next, show.key, id, 'guess');
    if (G[i].l < state.levels.length - 1 || G[i].sure < SURE)
      ask.push({ key: show.key, show, level: id, why: `New show. ${MONTHS[show.month]}, ${money(show.x)}. About the size of your ${name} shows.` });
  }
  // a show you know that now sells like the level above did last season
  const last = showList(state, year - 1);
  for (const show of showList(state, year)) {
    const at = levelOf(state, show.key), l = at && at.by !== 'rule' ? place(at.level) : -1;
    if (l < 1 || state.shows[show.key]?.asked === year) continue;
    const above = state.levels[l - 1], best = last.filter((s) => levelOf(state, s.key)?.level === above.id), bar = middle(best.map((s) => s.x));
    if (bar != null && show.x >= bar && show.x / show.days >= middle(best.map((s) => s.x / s.days))) ask.push({ key: show.key, show, level: at.level, why: `You had it as ${state.levels[l].name}. This year it did ${money(show.x)}${show.dates > 1 ? ' a date' : ''}, as big as your ${above.name} shows.` });
  }
  ask.sort((a, b) => b.show.x - a.show.x);

  const isFresh = new Set(fresh.map((f) => f.show.key)), here = new Set(Object.values(state.events).filter((e) => e.year === year && worked(e)).map((e) => keyOf(state, e)));
  const byName = [...here].filter((k) => levelOf(state, k)?.by === 'rule').length;
  const five = ask.slice(0, MOST_TO_CHECK), asked = new Set(five.map((a) => a.key));
  return { ask: five, known: [...here].filter((k) => !isFresh.has(k)).length - byName, byName, guessed: fresh.filter((f) => !asked.has(f.show.key)).length, state: next };
}

/**
 * Keeps what they tapped about a new year. A guess they left alone stays a guess, so it never teaches the next one.
 * asked: every show that was on the list, so the next file this year doesn't ask again.
 */
export function settle(state, year, asked, picks) {
  const s = Object.entries(picks).reduce((t, [key, level]) => setShow(t, key, level, 'you'), state);
  return { ...s, shows: { ...s.shows, ...Object.fromEntries(asked.map((key) => [key, { ...s.shows[key], asked: year }])) } };
}
