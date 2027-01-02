// What an event is called: its number, its name, and which show it is from one year to the next.

/** The event number VectorConnect puts in front of the name, or null. */
export const eventId = (raw) => (String(raw ?? '').match(/^\s*([A-Za-z]{0,2}\d{1,10})\s*[-–—]/) || [])[1]?.toUpperCase() ?? null;

/** The name without the number. */
export const cleanName = (raw) => String(raw ?? '').replace(/^\s*[A-Za-z]{0,2}\d{1,10}\s*[-–—]\s*/, '').replace(/\s+/g, ' ').trim();

// not "may": May Day
const MONTH_WORDS = 'jan|feb|mar|apr|jun|jul|aug|sep|sept|oct|nov|dec|january|february|march|april|june|july|august|september|october|november|december';
/** A name that says its month already. */
export const HAS_MONTH = new RegExp(`\\b(${MONTH_WORDS}|may)\\b`, 'i');
const NOT_THE_SHOW = new RegExp(`\\b(19|20)\\d\\d\\b|\\b(${MONTH_WORDS})\\b|\\b\\d+(st|nd|rd|th)?\\b`, 'g');

/** The words that say which show it is: no number, year, month, "18th Annual" or punctuation. May be empty. */
export const words = (name) => cleanName(name).toLowerCase().replace(/['’.]/g, '').replace(NOT_THE_SHOW, ' ')
  .replace(/\bfestival\b/g, 'fest').replace(/[^\p{L}\d ]/gu, ' ')
  .replace(/\b(the|annual|at|in|of|and)\b/g, ' ').split(/\s+/).filter(Boolean).join(' ');

const DATE_FIRST = /^\d{1,2}\/\d{1,2}(\/\d{2,4})?\s*[-–—]?\s*/, MONTH_LAST = new RegExp(`\\s*[-–—]?\\s*\\b(${MONTH_WORDS})\\b\\.?(\\s+['’]?\\d{2,4}['’]?)?\\s*$`, 'i');
/** What to call a show, from the names it was filed under, the one to show last: no date in front, and no month when it has several. */
export function titleOf(names) {
  const last = names[names.length - 1], key = showKey(last), several = new Set(names.filter((n) => showKey(n) === key)).size > 1;
  const bare = last.replace(DATE_FIRST, '') || last;
  return (several && bare.replace(MONTH_LAST, '')) || bare;
}

/** How much two names have in common, 0 to 1. A spring show is never like a fall one. */
export function alike(a, b) {
  const [x, y] = [a, b].map((n) => new Set(words(n).split(' ').filter(Boolean))), both = [...x].filter((w) => y.has(w)).length;
  const [p, q] = [x, y].map((s) => ['spring', 'summer', 'fall', 'winter'].find((w) => s.has(w === 'fall' && s.has('autumn') ? 'autumn' : w)));
  return !both || (p && q && p !== q) ? 0 : both / (x.size + y.size - both);
}

/** The same show has the same key every year. */
export function showKey(name) {
  const w = words(name);
  if (w && !/^\p{L}{1,4}$/u.test(w)) return w;
  // one short word left ("4th of July" would be nothing): keep the whole name, without the year
  const whole = cleanName(name).toLowerCase();
  return whole.replace(/\b(19|20)\d\d\b/g, ' ').replace(/\s+/g, ' ').trim() || whole;
}
