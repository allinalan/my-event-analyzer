// What an event is called: its number, its name, and which show it is from one year to the next.

/** The event number VectorConnect puts in front of the name, or null. */
export const eventId = (raw) => (String(raw ?? '').match(/^\s*([A-Za-z]{0,2}\d{1,10})\s*[-–—]/) || [])[1]?.toUpperCase() ?? null;

/** The name without the number. */
export const cleanName = (raw) => String(raw ?? '').replace(/^\s*[A-Za-z]{0,2}\d{1,10}\s*[-–—]\s*/, '').replace(/\s+/g, ' ').trim();

// not "may": May Day
const MONTH_WORDS = 'jan|feb|mar|apr|jun|jul|aug|sep|sept|oct|nov|dec|january|february|march|april|june|july|august|september|october|november|december';
const NOT_THE_SHOW = new RegExp(`\\b(19|20)\\d\\d\\b|\\b(${MONTH_WORDS})\\b|\\b\\d+(st|nd|rd|th)?\\b`, 'g');

/** The words that say which show it is: no number, year, month, "18th Annual" or punctuation. May be empty. */
export const words = (name) => cleanName(name).toLowerCase().replace(/['’.]/g, '').replace(NOT_THE_SHOW, ' ')
  .replace(/\bfestival\b/g, 'fest').replace(/[^\p{L}\d ]/gu, ' ')
  .replace(/\b(the|annual|at|in|of|and)\b/g, ' ').split(/\s+/).filter(Boolean).join(' ');

/** The same show has the same key every year. */
export function showKey(name) {
  const w = words(name);
  if (w && !/^\p{L}{1,4}$/u.test(w)) return w;
  // one short word left ("4th of July" would be nothing): keep the whole name, without the year
  const whole = cleanName(name).toLowerCase();
  return whole.replace(/\b(19|20)\d\d\b/g, ' ').replace(/\s+/g, ' ').trim() || whole;
}
