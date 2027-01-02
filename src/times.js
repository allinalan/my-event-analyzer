// One name, several times of the year: a home show every January and every October is two shows, each with its own tier, cost and last year.
// An event carries which one it is (`part`, a month's number), so its show's key is "elm grove home show@10".
import { FIRST, GROUPS, baseOf, divOf, mark, partOf, ruleFor, worked } from './shows.js';
import { showKey } from './names.js';

const APART = 45; // days between two times of the year. Easter moves 34
const MARKET = 4; // this many in one season is a market, not a show with a spring and a fall
const SAME_RUN = 5; // days: two booths, or the weekend after the setup day

const dayOf = (e) => Math.round((Date.parse(e.start) - Date.parse(`${e.start.slice(0, 4)}-01-01`)) / 864e5), yearOf = (e) => e.start.slice(0, 4);
const by = (list, of) => { const m = new Map(); for (const x of list) { const k = of(x); m.get(k)?.push(x) ?? m.set(k, [x]); } return m; };
const without = (map, keys) => Object.fromEntries(Object.entries(map).filter(([k]) => !keys.includes(k)));
const sales = (list) => list.reduce((t, e) => t + e.sales.total, 0);

/** The events of one name by time of the year, whichever year. December and January are neighbors. */
function timesOf(list) {
  const out = []; let was = null;
  for (const e of [...list].sort((a, b) => dayOf(a) - dayOf(b))) { const d = dayOf(e); if (was === null || d - was > APART) out.push([]); out.at(-1).push(e); was = d; }
  if (out.length > 1 && 365 - was + dayOf(out[0][0]) <= APART) out[0] = [...out.pop(), ...out[0]];
  return out;
}
const isMarket = (list) => [...by(list, yearOf).values()].some((l) => { const d = l.map(dayOf).sort((a, b) => a - b); return d.filter((x, i) => !i || x - d[i - 1] > SAME_RUN).length >= MARKET; });

/** The times of one name, or null when it is just one show. A booking that sold nothing is no reason to split. Once split it stays split, so taking a file out never loses a tier. */
function split(list) {
  if (list.length < 2 && !list[0].part) return null;
  if (isMarket(list)) return null;
  const times = timesOf(list), at = new Map(times.flatMap((l, i) => l.map((e) => [e, i])));
  return list.some((e) => e.part) || [...by(list.filter(worked), yearOf).values()].some((l) => new Set(l.map((e) => at.get(e))).size > 1) ? times : null;
}

/** Gives each time a month to go by: the one it had, one something is already saved under, or its first month. */
function labels(times, saved) {
  const out = times.map(() => 0), free = (n) => n && !out.includes(n), near = (a, b) => Math.min(Math.abs(a - b), 12 - Math.abs(a - b)) <= 1, first = (l) => Number(l[0].start.slice(5, 7));
  times.forEach((l, i) => { const had = [...by(l.filter((e) => e.part), (e) => e.part)].sort((a, b) => b[1].length - a[1].length).map(([n]) => n).find(free); if (had) out[i] = had; });
  times.forEach((l, i) => { if (out[i]) return; let n = [...saved].filter((s) => near(s, first(l))).find(free) ?? first(l); while (!free(n)) n = (n % 12) + 1; out[i] = n; });
  return out;
}

const KEYED = ['shows', 'counted'];
/** A page that doesn't know a file's shape says "Reload the page" when it sees a higher number: 2 has divisions, 3 has shows split by time of the year. */
export const versioned = (state) => { const v = Object.values(state.events).some((e) => e.part) ? 3 : state.divisions.every((d) => d.id === FIRST) ? 1 : 2; return v === state.v ? state : { ...state, v }; };

/** Splits and joins names after the events change, and moves what was saved for a show along with it. Gives back the same state when there is nothing to do. */
export function arrange(state) {
  const names = by(Object.values(state.events), (e) => mark(divOf(e)) + showKey(e.name)), saved = new Map();
  for (const k of [...KEYED.flatMap((m) => Object.keys(state[m])), ...Object.values(state.costs).flatMap(Object.keys), ...Object.keys(state.same), ...Object.values(state.same)]) if (partOf(k)) { const b = baseOf(k); (saved.get(b) ?? saved.set(b, new Set()).get(b)).add(partOf(k)); }
  const joined = new Set([...Object.keys(state.same), ...Object.values(state.same)]);
  let s = state;
  for (const [base, list] of names) {
    if (list.length < 2 && !list[0].part && !saved.has(base)) continue;
    const rule = ruleFor(state, base), alone = joined.has(base) || GROUPS.includes(rule?.to) || GROUPS.includes(state.shows[base]?.level), times = alone ? null : split(list);
    if (times) {
      const at = labels(times, saved.get(base) ?? []), keys = at.map((n) => `${base}@${n}`), moved = times.flatMap((l, i) => l.filter((e) => e.part !== at[i]).map((e) => [e.id, { ...e, part: at[i] }]));
      if (moved.length) s = { ...s, events: { ...s.events, ...Object.fromEntries(moved) } };
      s = apart(s, base, keys, times, !!rule);
    } else if (list.some((e) => e.part) || saved.has(base)) {
      s = { ...s, events: { ...s.events, ...Object.fromEntries(list.filter((e) => e.part).map(({ part, ...e }) => [e.id, e])) } };
      s = together(s, base);
    }
  }
  return versioned(s);
}

/** What was saved under the plain name goes to every time of the year. */
function apart(s, base, keys, times, rule) {
  const top = times.reduce((m, l, i) => (sales(l) / l.length > sales(times[m]) / times[m].length ? i : m), 0), pick = s.shows[base];
  // the biggest is the one they had in mind. The others keep its tier too, as a guess, unless a rule would take them somewhere else
  if (pick) s = { ...s, shows: { ...Object.fromEntries(keys.map((k, i) => [k, i === top || rule ? pick : { ...pick, by: 'guess' }])), ...without(s.shows, [base]) } };
  if (base in s.counted) s = { ...s, counted: { ...Object.fromEntries(keys.map((k) => [k, s.counted[base]])), ...without(s.counted, [base]) } };
  for (const [y, costs] of Object.entries(s.costs)) {
    if (!(base in costs)) continue;
    // one cost for all its dates that year: shared out by date, so it still adds up
    const dates = times.map((l) => l.filter((e) => String(e.year) === y).length), all = dates.reduce((a, b) => a + b, 0), next = without(costs, [base]);
    keys.forEach((k, i) => { const part = all ? (costs[base] * dates[i]) / all : i ? 0 : costs[base]; if (part || (all ? dates[i] : !i)) next[k] = (next[k] ?? 0) + part; });
    s = { ...s, costs: { ...s.costs, [y]: next } };
  }
  return s.quiz ? { ...s, quiz: requiz(s.quiz, (k) => (k === base ? keys : [k])) } : s;
}
/** And back: a pick made by hand first, costs added up. */
function together(s, base) {
  const mine = (map) => Object.keys(map).filter((k) => partOf(k) && baseOf(k) === base), keys = mine(s.shows), pick = s.shows[base] ?? (keys.map((k) => s.shows[k]).find((p) => p.by === 'you') || s.shows[keys[0]]), checks = mine(s.counted), costs = {};
  for (const [y, c] of Object.entries(s.costs)) { const k = mine(c); costs[y] = k.length ? { ...without(c, k), [base]: k.reduce((t, x) => t + c[x], c[base] ?? 0) } : c; }
  return {
    ...s, costs, shows: pick ? { ...without(s.shows, keys), [base]: pick } : s.shows, counted: checks.length ? { ...without(s.counted, checks), [base]: s.counted[base] ?? checks.some((k) => s.counted[k]) } : s.counted,
    same: Object.fromEntries(Object.entries(s.same).filter((pair) => !pair.some((k) => partOf(k) && baseOf(k) === base))), quiz: s.quiz && requiz(s.quiz, (k) => [partOf(k) && baseOf(k) === base ? base : k]),
  };
}
const requiz = (quiz, to) => { const map = (m) => Object.fromEntries(Object.entries(m || {}).flatMap(([k, v]) => to(k).map((n) => [n, v]))); return { ...quiz, steps: (quiz.steps || []).flatMap((q) => to(q.key).map((key) => ({ ...q, key }))), taught: map(quiz.taught), fixes: map(quiz.fixes) }; };
