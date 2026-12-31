// VectorConnect's Event Sales export, as rows, into events. Refuses anything that isn't one, in plain words.
import { eventId, cleanName, showKey } from './names.js';

/** Something is wrong with a file. `say` is the sentence the person reads. */
export class FileProblem extends Error {
  constructor(say) { super(say); this.say = say; }
}

export const WRONG = 'This isn\'t the Event Sales file. In VectorConnect, open Events, then Eventalytics, then Event Sales, and export that one.';
const FIVE = ['total', 'booth', 's/c', 'f/l', 'other'];
const low = (v) => (v == null ? '' : String(v).toLowerCase().trim());
const num = (v) => (typeof v === 'number' ? v : Number(String(v ?? '').replace(/[$,\s]/g, '')) || 0);
const block = (row, at) => { const [total, booth, sc, fl, other] = FIVE.map((_, i) => num(row[at + i])); return { total, booth, sc, fl, other }; };

/** A date cell (a date, an Excel day number or text) as 'YYYY-MM-DD', or null. Never shifts a day. */
function dayOf(v) {
  if (v instanceof Date) return Number.isNaN(+v) ? null : v.toISOString().slice(0, 10);
  if (typeof v === 'number') return v > 20000 && v < 80000 ? new Date(Math.floor(v - 25569) * 864e5).toISOString().slice(0, 10) : null;
  const iso = String(v ?? '').match(/^\s*(\d{4})-(\d{2})-(\d{2})/), us = String(v ?? '').match(/^\s*(\d{1,2})\/(\d{1,2})\/(\d{4})/);
  return iso ? iso.slice(1).join('-') : us ? `${us[3]}-${us[1].padStart(2, '0')}-${us[2].padStart(2, '0')}` : null;
}

export function readExport(rows) {
  const top = (rows || []).slice(0, 20).findIndex((r) => { const h = (r || []).map(low); return h.includes('event') && h.includes('rank') && h.includes('total') && h.includes('start date'); });
  if (top < 0) throw new FileProblem(WRONG);
  const head = rows[top].map(low), col = (name) => head.indexOf(name);
  // the same five names twice: sales first, then orders
  const run = (from) => { for (let i = from; i <= head.length - 5; i++) if (FIVE.every((n, k) => head[i + k] === n)) return i; return -1; };
  const sales = run(0), orders = sales < 0 ? -1 : run(sales + 5);
  if (sales < 0 || orders < 0 || col('end date') < 0) throw new FileProblem(WRONG);

  const events = [], seen = new Map(), body = rows.slice(top + 1);
  const end = body.findIndex((r) => r && low(r[col('event')]) === 'totals');
  const totals = body[end], exported = totals && dayOf(totals[col('start date')]);
  if (!totals || !exported) throw new FileProblem('This file is cut short: the Totals row at the bottom is missing. Export it again and let it finish.');
  body.slice(0, end).forEach((r, i) => {
    if (!r || low(r[col('event')]) === '') return;
    const raw = r[col('event')], start = dayOf(r[col('start date')]), last = dayOf(r[col('end date')]) || start;
    if (!start) throw new FileProblem(`Line ${top + 2 + i} of this file has no start date. Export it again without changing anything in it.`);
    const inOneYear = start.slice(0, 4) === last.slice(0, 4), name = cleanName(raw);
    const id = eventId(raw) || `${showKey(name)}|${start}`, times = (seen.get(id) || 0) + 1;
    seen.set(id, times);
    events.push({
      id: times > 1 ? `${id}#${times}` : id, name, start, end: last,
      year: Number(last.slice(0, 4)), month: Number((inOneYear ? start : last).slice(5, 7)) - 1,
      rank: String(r[col('rank')] ?? ''), sales: block(r, sales), orders: block(r, orders),
    });
  });
  if (!events.length) throw new FileProblem('This file has no events in it. Check the period and your division in VectorConnect, press Get Data, then Export.');

  const sum = (pick) => events.reduce((t, e) => t + pick(e), 0);
  if (Math.abs(sum((e) => e.sales.total) - num(totals[sales])) > 1 || sum((e) => e.orders.total) !== num(totals[orders]))
    throw new FileProblem('This file doesn\'t add up to its own Totals row, so something in it was changed or lost. Export it again and drop it in untouched.');

  const ends = events.map((e) => e.end).sort();
  return { events, years: [...new Set(events.map((e) => e.year))].sort(), exported, from: ends[0], to: ends[ends.length - 1] };
}
