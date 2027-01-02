// Everything a coordinator has, in one object. Nothing is changed in place: every function gives back a new one.
import { FileProblem } from './export.js';
import { FIRST, divOf, divOfKey, keyOf, kindOf, mark, namesOf, root, showOf, worked } from './shows.js';

export const MOST_LEVELS = 5, FEWEST_LEVELS = 2;

// first in the list, so a realtor's golf day is still a realtor's
const INDUSTRY = ['golf', 'trade show', 'sporting clays'].map((word) => ({ word, to: 'industry' }));

export const emptyState = () => ({
  app: 'my-event-analyzer', v: 1, divisions: [{ id: FIRST, name: '' }],
  levels: [{ id: 'l1', name: 'Elite' }, { id: 'l2', name: 'Key' }, { id: 'l3', name: 'Traditional' }],
  rate: 37.5, industry: 'all', counted: {},
  rules: [...INDUSTRY, ...[['service', 'service'], ['realtor', 'realtor'], ['realty', 'realtor'], ['real estate', 'realtor'], ['keller williams', 'realtor'], ['kw', 'realtor'], ['coldwell banker', 'realtor'], ['remax', 'realtor'], ['re/max', 'realtor'],
    ['mall', 'mall'], ['kiosk', 'mall'], ['fashion square', 'mall'], ['fashion center', 'mall'], ['towne center', 'mall']].map(([word, to]) => ({ word, to }))],
  events: {}, seasons: {}, shows: {}, same: {}, costs: {}, quiz: null, undo: null,
});

const without = (obj, ...keys) => Object.fromEntries(Object.entries(obj).filter(([k]) => !keys.includes(k)));

// ---- files ----

const NUMBERED = /^[A-Z]{0,2}\d+(#\d+)?$/;
/** What a division already has for the dates a file is about. One long event reaching into another year doesn't make the file about that year. */
function insideOf(state, file, div) {
  const about = new Set(file.years.filter((y) => file.events.filter((e) => e.year === y).length * 5 >= file.events.length));
  return Object.values(state.events).filter((e) => divOf(e) === div && about.has(e.year) && e.end >= file.from && e.end <= file.to);
}

/**
 * Which division a file is, since it doesn't say: { div } when its event numbers or its shows give it away, { mixed: [ids] } when it
 * holds several, or { ask: [ids] }, the likeliest first. An event or two shared with another division decides nothing.
 * more: { div, known, extra } when it has a division's events and more others for the same dates, which is what "all divisions" looks like.
 */
export function whichDivision(state, file) {
  const all = Object.values(state.events), ids = state.divisions.map((d) => d.id);
  if (!all.length) return { div: ids[0] };
  const hits = new Map(ids.map((id) => [id, 0])); let total = 0;
  for (const e of file.events) { const there = NUMBERED.test(e.id) && state.events[e.id]; if (there) { total++; hits.set(divOf(there), hits.get(divOf(there)) + 1); } }
  const [top, most] = [...hits].sort((a, b) => b[1] - a[1])[0];
  if (total - most >= 3 && (total - most) * 5 >= file.events.length) return { mixed: ids.filter((id) => hits.get(id)) };
  let more = null;
  if (most) {
    // events this division's own file, saved after they ended, would have had
    const held = insideOf(state, file, top).length, extra = file.events.filter((e) => !state.events[e.id] && e.end <= (state.seasons[mark(top) + e.year]?.asOf ?? '')).length;
    if (most * 2 >= held && extra <= most && (most >= 3 || most === held || most * 2 >= file.events.length)) return { div: top };
    if (most >= 3 && extra > most) more = { div: top, known: most, extra: file.events.length - most };
  }
  const names = new Set(file.events.map((e) => showOf({ name: e.name }))), known = new Map(ids.map((id) => [id, new Set()]));
  for (const e of all) { const k = showOf({ name: e.name }); if (names.has(k)) known.get(divOf(e)).add(k); }
  const share = (id) => known.get(id).size / names.size;
  // one division adding another year: nothing of it is there yet, and its shows look familiar
  if (ids.length === 1 && !most && !insideOf(state, file, ids[0]).length && share(ids[0]) >= 0.3) return { div: ids[0] };
  return { ask: [...ids].sort((a, b) => hits.get(b) - hits.get(a) || share(b) - share(a)), ...(more && { more }) };
}

/** Adds a division's file and brings what it holds up to date. Says what it would do, so the page can ask before keeping it. made: the division was made for this file. */
export function addFile(state, file, div = FIRST, made = false) {
  // an event number is one event wherever it turns up; without a number it is only known inside its division
  file = { ...file, events: file.events.map((e) => {
    const id = NUMBERED.test(e.id) ? e.id : mark(div) + e.id, at = state.events[id] ? divOf(state.events[id]) : div;
    // another division's own file is newer than this one: its numbers stay
    if (at !== div && file.exported < (state.seasons[mark(at) + e.year]?.asOf ?? '')) return state.events[id];
    return at === FIRST ? (id === e.id ? e : { ...e, id }) : { ...e, id, div: at };
  }) };
  const elsewhere = file.events.filter((e) => divOf(e) !== div).map((e) => e.id), here = { ...file, events: file.events.filter((e) => divOf(e) === div) };
  const ours = (events) => Object.values(events).filter((e) => divOf(e) === div), key = (y) => mark(div) + y;
  const inside = insideOf(state, file, div);
  const has = new Set(file.events.map((e) => e.id)), gone = inside.filter((e) => !has.has(e.id));
  const known = file.events.filter((e) => state.events[e.id]);
  // a booking that sold nothing and is not in the newer file was called off; one with sales is never dropped without asking
  const calledOff = gone.filter((e) => !worked(e)).map((e) => e.id);
  const events = { ...without(state.events, ...calledOff), ...Object.fromEntries(file.events.map((e) => [e.id, e])) };
  const before = Object.fromEntries([...calledOff, ...has].map((id) => [id, state.events[id] ?? null]));

  const seasons = { ...state.seasons }, inYear = (list, y) => list.filter((e) => e.year === y).length;
  const lastMonth = (list, y) => Math.max(-1, ...list.filter((e) => e.year === y && worked(e)).map((e) => e.month));
  for (const y of file.years) {
    const was = state.seasons[key(y)]?.asOf, most = inYear(here.events, y) * 2 >= inYear(ours(events), y);
    // a newer file moves the date on only if it goes as far into the year as what's here: one campaign's file says nothing about the months after it
    const goesOn = file.exported > (was ?? '') ? lastMonth(here.events, y) >= lastMonth(ours(state.events), y) : most;
    seasons[key(y)] = { asOf: !was || goesOn ? file.exported : was };
  }
  const division = inside.length >= 10 && (inside.length - gone.length) * 2 < inside.length;
  const older = known.some((e) => file.exported < (state.seasons[key(e.year)]?.asOf ?? ''));
  return {
    state: { ...state, events, seasons, undo: { years: file.years, div, before, seasons: state.seasons, ...(made && { made }) } },
    summary: { years: file.years, added: file.events.length - known.length, updated: known.length, missing: gone.filter(worked).map((e) => e.id), elsewhere, doubt: division ? 'division' : older ? 'older' : null },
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
  const next = { ...state, events: { ...without(state.events, ...Object.keys(before)), ...Object.fromEntries(back) }, seasons, undo: null };
  // a division made for that file goes with it; one that was only empty keeps its name and levels
  return state.undo.made ? removeDivision(next, state.undo.div) : next;
}

/** Takes one division's year out. */
export function removeSeason(state, year, div = FIRST) {
  const costs = Object.fromEntries(Object.entries(state.costs[year] || {}).filter(([k]) => divOfKey(k) !== div)), rest = without(state.costs, String(year));
  return {
    ...state, undo: null, seasons: without(state.seasons, mark(div) + year), costs: Object.keys(costs).length ? { ...rest, [year]: costs } : rest,
    events: Object.fromEntries(Object.entries(state.events).filter(([, e]) => e.year !== year || divOf(e) !== div)),
  };
}

// ---- divisions ----

// a page from before divisions can't read a file that has them, and says so when it sees a 2
const versioned = (state) => ({ ...state, v: state.divisions.every((d) => d.id === FIRST) ? 1 : 2 });
export const addDivision = (state, name) => versioned({ ...state, divisions: [...state.divisions, { id: `d${Math.max(1, ...state.divisions.map((d) => Number(d.id.slice(1)))) + 1}`, name: name.trim() }] });
export const nameDivision = (state, id, name) => (name.trim() ? { ...state, divisions: state.divisions.map((d) => (d.id === id ? { ...d, name: name.trim() } : d)) } : state);

/** Takes a division and everything about it out. The last one stays. */
export function removeDivision(state, id) {
  if (state.divisions.length < 2 || !state.divisions.some((d) => d.id === id)) return state;
  const others = (map) => Object.fromEntries(Object.entries(map).filter(([k]) => divOfKey(k) !== id));
  return versioned({
    ...state, undo: null, divisions: state.divisions.filter((d) => d.id !== id), events: Object.fromEntries(Object.entries(state.events).filter(([, e]) => divOf(e) !== id)),
    seasons: others(state.seasons), shows: others(state.shows), same: others(state.same), counted: others(state.counted), costs: Object.fromEntries(Object.entries(state.costs).map(([y, c]) => [y, others(c)])),
    quiz: state.quiz && { ...state.quiz, steps: state.quiz.steps.filter((s) => divOfKey(s.key) !== id), taught: others(state.quiz.taught || {}), fixes: others(state.quiz.fixes || {}) },
  });
}

/** The same state with only one division's events in it, to look at. Never saved. */
export const only = (state, div) => ({
  ...state, divisions: state.divisions.filter((d) => d.id === div), events: Object.fromEntries(Object.entries(state.events).filter(([, e]) => divOf(e) === div)),
  seasons: Object.fromEntries(Object.entries(state.seasons).filter(([k]) => divOfKey(k) === div)),
});

// ---- industry events. industry: all of them count, some, or none. counted: { show: true | false } once somebody has said; a show not in it is new ----
export const COUNTING = ['all', 'some', 'none'];
/** Does this one count when only some do? null: nobody has said yet, so it doesn't. */
export function countsAs(state, key) {
  const said = namesOf(state, root(state, key)).map((k) => state.counted[k]).filter((v) => v !== undefined);
  return said.length ? said.includes(true) : null;
}
export function setCounted(state, keys, on) {
  let counted = state.counted;
  for (const key of keys) { const names = namesOf(state, root(state, key)); counted = { ...without(counted, ...names), [names[0]]: on }; }
  return { ...state, counted };
}
/** Every industry show here, sold or not. */
export const industryKeys = (state) => { const kinds = new Map(); for (const e of Object.values(state.events)) { const k = keyOf(state, e); if (!kinds.has(k)) kinds.set(k, kindOf(state, k)); } return [...kinds].filter(([, kind]) => kind === 'industry').map(([k]) => k); };
/** The first time somebody picks "some", they start from an empty list, and what is there already isn't new. */
export function countIndustry(state, which) {
  const first = which === 'some' && !Object.keys(state.counted).length;
  return { ...(first ? setCounted(state, industryKeys(state), false) : state), industry: which };
}
/** Everything a screen counts: one division or all of them, without the industry events that don't count. */
export function view(state, div) {
  const s = div ? only(state, div) : state; if (s.industry === 'all') return s;
  const out = new Set(industryKeys(s).filter((k) => s.industry === 'none' || !countsAs(s, k)));
  return out.size ? { ...s, events: Object.fromEntries(Object.entries(s.events).filter(([, e]) => !out.has(keyOf(s, e)))) } : s;
}

/** Reads a saved copy. Refuses anything else in plain words. */
export function parseState(text) {
  let s = null;
  try { s = JSON.parse(text); } catch { /* not JSON: refused below */ }
  if (!s || s.app !== 'my-event-analyzer') throw new FileProblem('This isn\'t a My Event Analyzer file. Look for the one named "My Event Analyzer".');
  if (s.v > 2) throw Object.assign(new FileProblem('This file was saved by a newer version of this page. Reload the page, then open it again.'), { newer: true });
  const five = (b) => b && ['total', 'booth', 'sc', 'fl', 'other'].every((k) => Number.isFinite(b[k])), map = (m) => m && typeof m === 'object' && !Array.isArray(m);
  const day = (d) => /^\d{4}-\d\d-\d\d$/.test(d);
  // saved before industry events had a place of their own
  if (s.industry === undefined && Array.isArray(s.rules)) s.rules = [...INDUSTRY.filter((r) => !s.rules.some((x) => x?.word === r.word)), ...s.rules];
  const full = { ...emptyState(), ...s }, ids = Array.isArray(full.divisions) ? full.divisions.map((d) => d?.id) : [];
  const fine = Array.isArray(full.levels) && full.levels.length >= FEWEST_LEVELS && full.levels.length <= MOST_LEVELS && full.levels.every((l) => l?.id && typeof l.name === 'string')
    && ids.length > 0 && new Set(ids).size === ids.length && full.divisions.every((d) => /^d\d+$/.test(d?.id) && typeof d.name === 'string')
    && Number.isFinite(full.rate) && COUNTING.includes(full.industry) && map(full.counted) && Object.values(full.counted).every((v) => typeof v === 'boolean') && Array.isArray(full.rules) && full.rules.every((r) => typeof r?.word === 'string' && r.to)
    && [full.events, full.seasons, full.shows, full.same, full.costs].every(map)
    && Object.entries(full.events).every(([id, e]) => e?.id === id && ids.includes(divOf(e)) && typeof e.name === 'string' && day(e.start) && day(e.end) && Number.isInteger(e.year) && e.month >= 0 && e.month <= 11 && five(e.sales) && five(e.orders));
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
/** Undoes a tier picked by hand: that one show as it was in `was`, and nothing else. */
export function putBack(state, key, was) {
  key = root(state, key);
  return { ...state, shows: was.shows[key] ? { ...state.shows, [key]: was.shows[key] } : without(state.shows, key) };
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
