// Events into shows: which events are the same show, whether it is a show at all, and its level.
import { HAS_MONTH, showKey, titleOf, words } from './names.js';

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
export const GROUPS = ['service', 'industry', 'realtor', 'mall', 'other'];

// ---- divisions. The first one's keys are plain; another's have its id in front: "d2:elm grove fair", "d2:2026" ----
export const FIRST = 'd1';
const TAG = /^(d\d+):/;
export const divOf = (event) => event.div ?? FIRST;
export const divOfKey = (key) => key.match(TAG)?.[1] ?? FIRST;
export const mark = (div) => (div === FIRST ? '' : `${div}:`);
const PART = /@(\d{1,2})$/;
/** The time of the year in a key, as a month's number, or 0. See times.js. */
export const partOf = (key) => Number(key.match(PART)?.[1] ?? 0);
export const baseOf = (key) => key.replace(PART, '');
const bare = (key) => baseOf(key.replace(TAG, ''));
/** Which show an event is, before any joining by hand. */
export const showOf = (event) => mark(divOf(event)) + showKey(event.name) + (event.part ? `@${event.part}` : '');

/** Worked = it sold something or took an order. Everything else was only booked. */
export const worked = (e) => e.sales.total !== 0 || e.orders.total !== 0;
const LONGEST = 14; // days. A longer line is a month of weekends, not a show open every day
const lasted = (e) => Math.round((Date.parse(e.end) - Date.parse(e.start)) / 864e5) + 1;
/** days: how long a date runs, on average. perDay: what it sold on each day, null when the file can't say. */
export function daily(events) {
  const all = events.map(lasted), short = all.length > 0 && all.every((d) => d >= 1 && d <= LONGEST), sum = all.reduce((t, d) => t + Math.min(LONGEST, Math.max(1, d)), 0);
  return { days: all.length ? sum / all.length : 1, perDay: short ? events.reduce((t, e) => t + e.sales.total, 0) / sum : null };
}

/** Follows shows joined by hand to the one they were joined into. */
export function root(state, key) {
  for (let hops = 0; state.same[key] && hops < 50; hops++) key = state.same[key];
  return key;
}
export const keyOf = (state, event) => root(state, showOf(event));

/** Every name a joined show goes by, its own first. */
export const namesOf = (state, key) => [key, ...Object.keys(state.same).filter((k) => k !== key && root(state, k) === key)];

/** Gives what to call an event's show: every name it was filed under decides how much of this one is the date. */
export function titles(state) {
  const by = new Map(); for (const e of Object.values(state.events)) { const k = showOf(e); by.set(k, (by.get(k) || new Set()).add(e.name)); }
  const times = new Map(); for (const k of by.keys()) if (partOf(k)) { const b = baseOf(k); times.set(b, [...(times.get(b) || []), k]); }
  return (e) => {
    const name = titleOf([...by.get(showOf(e)), e.name]), key = showOf(e);
    // the month tells two times of the year apart, unless the name has one or all of them were combined
    return e.part && !HAS_MONTH.test(name) && (times.get(baseOf(key)).length < 2 || times.get(baseOf(key)).some((k) => root(state, k) !== root(state, key))) ? `${name} (${MONTHS[e.month]})` : name;
  };
}
/** Every time of the year a show's name runs, this one included: their keys, in order. Empty when it is just one show. */
export function partsOf(state, key) {
  if (!partOf(key)) return [];
  const base = baseOf(key); return [...new Set(Object.values(state.events).map(showOf).filter((k) => partOf(k) && baseOf(k) === base))].sort((a, b) => partOf(a) - partOf(b));
}
/** The month a show last ran in, 0 to 11. */
export const monthOf = (state, key) => Object.values(state.events).filter((e) => showOf(e) === key).reduce((a, b) => (b.start > a.start ? b : a)).month;

/** The names a show was joined from, as the files spell them: [{ key, name }], where key is what splits it off again. */
export function alsoCalled(state, key, shown) {
  const [own, ...rest] = namesOf(state, key), others = rest.filter((k) => baseOf(k) !== baseOf(own)); if (!others.length) return [];
  const spelled = new Map(); for (const e of Object.values(state.events)) { const k = showOf(e), was = spelled.get(k); if (!was || e.start > was.start) spelled.set(k, e); }
  const title = titles(state), say = (k) => (spelled.has(k) ? title(spelled.get(k)) : bare(k)), now = others.find((k) => say(k) === shown) ?? mark(divOfKey(key)) + showKey(shown);
  return others.map((k) => ({ key: k, name: say(k === now ? own : k) }));
}

/** Does a rule's word appear in the show's name, whole, with or without an s? */
export function matches(word, key) {
  key = bare(key);
  const w = (words(word) || word.toLowerCase()).replace(/s$/, ''), name = words(key) || key;
  return w !== '' && [w, w + 's'].some((x) => ` ${name} `.includes(` ${x} `));
}

/** { level, by } where level is a level's id or a group; null when nothing says yet. */
export function levelOf(state, key) {
  const names = namesOf(state, root(state, key)), picks = names.map((k) => state.shows[k]).filter(Boolean);
  const yours = picks.find((p) => p.by === 'you');
  if (yours) return { level: yours.level, by: 'you' };
  const rule = ruleFor(state, key);
  if (rule) return { level: rule.to, by: 'rule' };
  return picks[0] ? { level: picks[0].level, by: 'guess' } : null;
}

export function kindOf(state, key) {
  const at = levelOf(state, key);
  return at && GROUPS.includes(at.level) ? at.level : 'show';
}

/** Everything with sales or orders, biggest first, service events and the like included. booked: also what sold nothing. */
export function everyShow(state, year, booked = false) {
  const by = new Map(), title = titles(state);
  for (const e of Object.values(state.events)) {
    if ((!booked && !worked(e)) || (year && e.year !== year)) continue;
    const key = keyOf(state, e);
    by.get(key)?.push(e) ?? by.set(key, [e]);
  }
  return [...by].map(([key, events]) => {
    const last = events.reduce((a, b) => (b.start > a.start ? b : a)), seasons = new Set(events.map((e) => e.year)).size;
    return { key, div: divOfKey(key), name: title(last), x: events.reduce((t, e) => t + e.sales.total, 0) / events.length, n: Math.round(events.length / seasons), dates: events.length, seasons, month: last.month, ...daily(events) };
  }).sort((a, b) => b.x - a.x || (a.key < b.key ? -1 : 1));
}
/** Only the shows: service events, realtors, malls and others left out. */
export const showList = (state, year) => everyShow(state, year).filter((s) => kindOf(state, s.key) === 'show');

/** The rule that decides a show, or undefined. The last one added wins. */
export const ruleFor = (state, key) => { const names = namesOf(state, root(state, key)); return state.rules.filter((r) => names.some((k) => matches(r.word, k))).at(-1); };

/** What a show cost in a season, or null when nobody typed it. */
export function costOf(state, year, key) {
  const typed = namesOf(state, root(state, key)).map((k) => state.costs[year]?.[k]).filter((v) => v != null);
  return typed.length ? typed.reduce((a, b) => a + b, 0) : null;
}
