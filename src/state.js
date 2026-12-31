// Everything a coordinator has, in one object. Nothing is changed in place: every function gives back a new one.
import { FileProblem } from './export.js';
import { namesOf, root, worked } from './shows.js';

export const MOST_LEVELS = 5, FEWEST_LEVELS = 2;

export const emptyState = () => ({
  app: 'my-event-analyzer', v: 1,
  levels: [{ id: 'l1', name: 'Elite' }, { id: 'l2', name: 'Key' }, { id: 'l3', name: 'Traditional' }],
  rate: 37.5,
  rules: [['service', 'service'], ['realtor', 'realtor'], ['realty', 'realtor'], ['real estate', 'realtor'], ['keller williams', 'realtor'], ['kw', 'realtor'], ['coldwell banker', 'realtor'], ['remax', 'realtor'], ['re/max', 'realtor'],
    ['mall', 'mall'], ['kiosk', 'mall'], ['fashion square', 'mall'], ['fashion center', 'mall'], ['towne center', 'mall']].map(([word, to]) => ({ word, to })),
  events: {}, seasons: {}, shows: {}, same: {}, costs: {}, quiz: null, undo: null,
});

const without = (obj, ...keys) => Object.fromEntries(Object.entries(obj).filter(([k]) => !keys.includes(k)));

// ---- files ----

/** Adds a file and brings what it holds up to date. Says what it would do, so the page can ask before keeping it. */
export function addFile(state, file) {
  const inside = Object.values(state.events).filter((e) => e.end >= file.from && e.end <= file.to);
  const has = new Set(file.events.map((e) => e.id)), gone = inside.filter((e) => !has.has(e.id));
  const known = file.events.filter((e) => state.events[e.id]);
  // a booking that sold nothing and is not in the newer file was called off; one with sales is never dropped without asking
  const calledOff = gone.filter((e) => !worked(e)).map((e) => e.id);
  const events = { ...without(state.events, ...calledOff), ...Object.fromEntries(file.events.map((e) => [e.id, e])) };
  const before = Object.fromEntries([...calledOff, ...has].map((id) => [id, state.events[id] ?? null]));

  const seasons = { ...state.seasons }, inYear = (list, y) => list.filter((e) => e.year === y).length;
  const lastMonth = (list, y) => Math.max(-1, ...list.filter((e) => e.year === y && worked(e)).map((e) => e.month));
  for (const y of file.years) {
    const was = state.seasons[y]?.asOf, most = inYear(file.events, y) * 2 >= inYear(Object.values(events), y);
    // a newer file moves the date on only if it goes as far into the year as what's here: one campaign's file says nothing about the months after it
    const goesOn = file.exported > (was ?? '') ? lastMonth(file.events, y) >= lastMonth(Object.values(state.events), y) : most;
    seasons[y] = { asOf: !was || goesOn ? file.exported : was };
  }
  const division = inside.length >= 10 && (inside.length - gone.length) * 2 < inside.length;
  const older = known.some((e) => file.exported < (state.seasons[e.year]?.asOf ?? ''));
  return {
    state: { ...state, events, seasons, undo: { years: file.years, before, seasons: state.seasons } },
    summary: { years: file.years, added: file.events.length - known.length, updated: known.length, missing: gone.filter(worked).map((e) => e.id), doubt: division ? 'division' : older ? 'older' : null },
  };
}

/** Takes events out by hand. Undoing the last file brings them back too. */
export function takeOut(state, ids) {
  const real = ids.filter((id) => state.events[id]);
  const undo = state.undo && { ...state.undo, before: { ...Object.fromEntries(real.map((id) => [id, state.events[id]])), ...state.undo.before } };
  return { ...state, events: without(state.events, ...real), undo };
}

/** Puts events and seasons back to how they were before the last file. Levels, rules and costs stay. */
export function undoLast(state) {
  if (!state.undo) return state;
  const { before, seasons } = state.undo, back = Object.entries(before).filter(([, e]) => e);
  return { ...state, events: { ...without(state.events, ...Object.keys(before)), ...Object.fromEntries(back) }, seasons, undo: null };
}

export const removeSeason = (state, year) => ({
  ...state, undo: null, seasons: without(state.seasons, String(year)), costs: without(state.costs, String(year)),
  events: Object.fromEntries(Object.entries(state.events).filter(([, e]) => e.year !== year)),
});

/** Reads a saved copy. Refuses anything else in plain words. */
export function parseState(text) {
  let s = null;
  try { s = JSON.parse(text); } catch { /* not JSON: refused below */ }
  if (!s || s.app !== 'my-event-analyzer') throw new FileProblem('This isn\'t a My Event Analyzer file. Look for the one named "My Event Analyzer".');
  if (s.v > 1) throw Object.assign(new FileProblem('This file was saved by a newer version of this page. Reload the page, then open it again.'), { newer: true });
  const five = (b) => b && ['total', 'booth', 'sc', 'fl', 'other'].every((k) => Number.isFinite(b[k])), map = (m) => m && typeof m === 'object' && !Array.isArray(m);
  const day = (d) => /^\d{4}-\d\d-\d\d$/.test(d);
  const full = { ...emptyState(), ...s };
  const fine = Array.isArray(full.levels) && full.levels.length >= FEWEST_LEVELS && full.levels.length <= MOST_LEVELS && full.levels.every((l) => l?.id && typeof l.name === 'string')
    && Number.isFinite(full.rate) && Array.isArray(full.rules) && full.rules.every((r) => typeof r?.word === 'string' && r.to)
    && [full.events, full.seasons, full.shows, full.same, full.costs].every(map)
    && Object.entries(full.events).every(([id, e]) => e?.id === id && typeof e.name === 'string' && day(e.start) && day(e.end) && Number.isInteger(e.year) && e.month >= 0 && e.month <= 11 && five(e.sales) && five(e.orders));
  if (!fine) throw new FileProblem('This file is damaged, so nothing was changed. Open an older copy of it, or drop your VectorConnect files in again.');
  return full;
}

// ---- levels ----

/** Moves everything that points at a level somewhere else. */
const moveLevel = (state, from, to) => ({
  ...state,
  shows: Object.fromEntries(Object.entries(state.shows).map(([k, p]) => [k, p.level === from ? { ...p, level: to } : p])),
  rules: state.rules.map((r) => (r.to === from ? { ...r, to } : r)),
  quiz: state.quiz && { ...state.quiz, steps: state.quiz.steps.map((q) => (q.a === from ? { ...q, a: to } : q)), ...Object.fromEntries(['taught', 'fixes'].map((list) => [list, Object.fromEntries(Object.entries(state.quiz[list] || {}).map(([k, l]) => [k, l === from ? to : l]))])) },
});
const nextId = (levels) => 'l' + (Math.max(0, ...levels.map((l) => Number(l.id.slice(1)) || 0)) + 1);

/** Two to five levels, best first: names, or { id, name } to say which one it was. Shows of a level that is gone go to the one below it. */
export function setLevels(state, wanted) {
  const rows = wanted.map((w, i) => (typeof w === 'string' ? { id: state.levels[i]?.id, name: w } : w)).map((r) => ({ ...r, name: r.name.trim() })).filter((r) => r.name).slice(0, MOST_LEVELS);
  if (rows.length < FEWEST_LEVELS) return state;
  const levels = [];
  for (const { id, name } of rows) levels.push({ id: id ?? nextId([...state.levels, ...levels, ...rows.filter((r) => r.id)]), name });
  const stays = (l) => levels.some((x) => x.id === l.id);
  return state.levels.filter((l) => !stays(l)).reduce((s, gone) => {
    const below = state.levels.slice(state.levels.indexOf(gone)).find(stays) ?? levels.at(-1);
    return moveLevel(s, gone.id, below.id);
  }, { ...state, levels });
}
export const renameLevel = (state, id, name) => (name.trim() ? { ...state, levels: state.levels.map((l) => (l.id === id ? { ...l, name: name.trim() } : l)) } : state);
export function addLevel(state, name) {
  if (state.levels.length >= MOST_LEVELS || !name.trim()) return state;
  return { ...state, levels: [...state.levels.slice(0, -1), { id: nextId(state.levels), name: name.trim() }, state.levels.at(-1)] };
}
export function removeLevel(state, id) {
  const at = state.levels.findIndex((l) => l.id === id);
  if (at < 0 || state.levels.length <= FEWEST_LEVELS) return state;
  const levels = state.levels.filter((l) => l.id !== id);
  return moveLevel({ ...state, levels }, id, levels[Math.min(at, levels.length - 1)].id);
}

// ---- shows, costs, rules ----

/** level: a level's id or a group. A guess never replaces a pick made by hand. */
export function setShow(state, key, level, by) {
  key = root(state, key);
  if (by === 'guess' && namesOf(state, key).some((k) => state.shows[k]?.by === 'you')) return state;
  return { ...state, shows: { ...state.shows, [key]: { level, by } } };
}
/** Two names, one show ("Harbor Home Show" was renamed). Nothing stored is changed, so it can be split again. */
export function joinShows(state, key, into) {
  const a = root(state, key), b = root(state, into);
  return a === b ? state : { ...state, same: { ...state.same, [a]: b } };
}
export const unjoin = (state, key) => ({ ...state, same: without(state.same, key) });

/** What a show cost in one season; null clears it. */
export function setCost(state, year, key, amount) {
  const names = namesOf(state, root(state, key)), rest = without(state.costs[year] || {}, ...names);
  return { ...state, costs: { ...state.costs, [year]: amount == null ? rest : { ...rest, [names[0]]: amount } } };
}
export const setRate = (state, n) => (Number.isFinite(n) ? { ...state, rate: Math.min(100, Math.max(0, n)) } : state);

export function addRule(state, word, to) {
  const w = word.trim().toLowerCase().replace(/\s+/g, ' ');
  return w ? { ...state, rules: [...state.rules.filter((r) => r.word !== w), { word: w, to }] } : state;
}
export const removeRule = (state, word) => ({ ...state, rules: state.rules.filter((r) => r.word !== word) });
