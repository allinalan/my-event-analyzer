// The whole thing as an Excel file: a sheet for each season, then every show with its level.
import { worked, costOf, keyOf, levelOf, showList } from './shows.js';

const GROUP = { service: 'Service event', realtor: 'Realtor', mall: 'Mall', other: 'Other' }, HOW = { you: 'You picked it', rule: 'A rule', guess: 'Our guess' };
const text = (value) => ({ value: String(value), type: String }), number = (value) => ({ value, type: Number }), bold = (cell) => ({ ...cell, fontWeight: 'bold' });
const money = (value) => ({ value, type: Number, format: '$#,##0.00' });
const day = (s) => ({ value: new Date(s + 'T00:00:00Z'), type: Date, format: 'mm/dd/yyyy' });
const sum = (list, pick) => Math.round(list.reduce((t, e) => t + pick(e), 0) * 100) / 100;
const PARTS = ['total', 'booth', 'sc', 'fl', 'other'];

/** What writeXlsxFile takes: [{ sheet, data }]. Names are always text, so one that starts with = is never run as a formula. */
export function toSheets(state) {
  const label = (key) => { const at = levelOf(state, key); return at && (GROUP[at.level] ?? state.levels.find((l) => l.id === at.level)?.name ?? null); };
  const years = Object.keys(state.seasons).map(Number).sort((a, b) => b - a);
  const seasons = years.map((y) => {
    const list = Object.values(state.events).filter((e) => e.year === y).sort((a, b) => (a.start < b.start ? -1 : a.start > b.start ? 1 : a.name < b.name ? -1 : 1));
    const rows = list.map((e) => { const l = worked(e) ? label(keyOf(state, e)) : null; return [text(e.name), text(e.id.split('#')[0]), l === null ? null : text(l), day(e.start), day(e.end), ...PARTS.map((p) => money(e.sales[p])), number(e.orders.total)]; });
    return { sheet: String(y), data: [['Event', 'Number', 'Level', 'Starts', 'Ends', 'Sales', 'Booth', 'S/C', 'F/L', 'Other', 'Orders'].map(text).map(bold), ...rows, [bold(text('Total')), null, null, null, null, ...PARTS.map((p) => bold(money(sum(list, (e) => e.sales[p])))), bold(number(sum(list, (e) => e.orders.total)))]] };
  });
  const typed = years.filter((y) => Object.keys(state.costs[y] || {}).length);
  const shows = showList(state).map((s) => { const l = label(s.key); return [text(s.name), l === null ? null : text(l), text(HOW[levelOf(state, s.key)?.by] ?? ''), ...typed.map((y) => { const c = costOf(state, y, s.key); return c === null ? null : money(c); })]; });
  return [...seasons, { sheet: 'Levels', data: [['Show', 'Level', 'How', ...typed.map((y) => `Booth cost ${y}`)].map(text).map(bold), ...shows] }];
}
