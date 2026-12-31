// A season in numbers, and next to the one before it. Only months that are over in both are compared.
import { GROUPS, costOf, keyOf, kindOf, levelOf, titles, worked } from './shows.js';

const SEVERAL = 3;
const LABEL = { service: 'Service events', realtor: 'Realtor', mall: 'Malls', other: 'Other' };
const inYear = (state, year) => Object.values(state.events).filter((e) => e.year === year);
const sales = (list) => list.reduce((t, e) => t + e.sales.total, 0);
function totals(list) {
  const orders = list.reduce((t, e) => t + e.orders.total, 0), s = sales(list);
  return { sales: s, orders, average: orders > 0 ? s / orders : null, worked: list.length };
}

/** How many of a season's months were over the day its file was exported, 0 to 12. */
export function closed(state, year) {
  const asOf = state.seasons[year]?.asOf;
  if (!asOf || asOf < `${year}`) return 0;
  const [y, m, d] = asOf.split('-').map(Number);
  if (y > year) return 12;
  return d === new Date(Date.UTC(y, m, 0)).getUTCDate() ? m : m - 1;
}
/**
 * How many months, counted from January, this season really holds: over when the file was saved, and in it. A campaign with
 * nothing at all, where the season before or after has several, was never in the file, so it isn't "nothing sold".
 */
export function finished(state, year) {
  const over = closed(state, year), here = new Set(), near = [new Map(), new Map()];
  if (!over) return 0;
  for (const e of Object.values(state.events)) {
    // a booking counts here: it shows the file went that far
    if (e.year === year) here.add(e.month);
    else if (worked(e) && Math.abs(e.year - year) === 1) { const n = near[e.year < year ? 0 : 1]; n.set(e.month, (n.get(e.month) || 0) + 1); }
  }
  for (let from = 0; from < over; from += 4) {
    const months = [0, 1, 2, 3].map((i) => from + i);
    if (months.some((m) => here.has(m)) || !near.some((n) => months.reduce((t, m) => t + (m < over ? n.get(m) || 0 : 0), 0) >= SEVERAL)) continue;
    return Math.max(0, ...[...here].filter((m) => m < from).map((m) => m + 1));
  }
  return over;
}
/** Months that are over in both this season and the one before; 0 when there is nothing to compare. */
const both = (state, year) => (state.seasons[year - 1] ? Math.min(finished(state, year), finished(state, year - 1)) : 0);

export function season(state, year) {
  const list = inYear(state, year).filter(worked), upTo = both(state, year), early = (l) => l.filter((e) => e.month < upTo);
  const at = (e) => { const l = levelOf(state, keyOf(state, e)); return l ? l.level : null; };
  const placed = new Map(); for (const e of list) { const l = at(e); placed.set(l, [...(placed.get(l) || []), e]); }
  const line = (id, label) => ({ id, label, count: placed.get(id)?.length ?? 0, sales: sales(placed.get(id) || []) });
  return {
    ...totals(list),
    months: Array.from({ length: 12 }, (_, m) => sales(list.filter((e) => e.month === m))),
    byLevel: [...state.levels.map((l) => line(l.id, l.name)), ...[line(null, 'Not sorted yet'), ...GROUPS.map((g) => line(g, LABEL[g]))].filter((l) => l.count)],
    against: upTo ? { year: year - 1, upTo, now: totals(early(list)), before: totals(early(inYear(state, year - 1).filter(worked))) } : null,
  };
}

/** The year is over, but its file was saved before December was. */
export const overdue = (state, year, today) => year < Number(today.slice(0, 4)) && finished(state, year) < 12;

/** Service events, realtors and malls by total: their names change every time. now and before are finished months only. */
export function groups(state, year) {
  const upTo = both(state, year), of = (y, g) => inYear(state, y).filter((e) => worked(e) && kindOf(state, keyOf(state, e)) === g), early = (l) => sales(l.filter((e) => e.month < upTo));
  return GROUPS.map((g) => { const here = of(year, g), last = upTo ? of(year - 1, g) : []; return { id: g, label: LABEL[g], count: here.length, sales: sales(here), now: upTo ? early(here) : null, before: upTo ? early(last) : null }; }).filter((l) => l.count || l.before);
}

/**
 * Every show worked this season or last, side by side. before and now are the whole of each season so far. change, pct and
 * status never set part of a season against all of the other: than says which months they are about when that isn't everything.
 */
export function byEvent(state, year) {
  const rows = new Map(), row = (e) => { const key = keyOf(state, e); if (!rows.has(key)) rows.set(key, { now: [], before: [], older: false, booked: false }); return rows.get(key); };
  const title = titles(state), asOf = state.seasons[year]?.asOf ?? '', here = finished(state, year), last = finished(state, year - 1), upTo = both(state, year), comparable = !!state.seasons[year - 1];
  for (const e of Object.values(state.events)) {
    if (e.year === year && worked(e)) row(e).now.push(e);
    else if (e.year === year && e.end > asOf) row(e).booked = true;
    else if (e.year === year - 1 && worked(e)) row(e).before.push(e);
    else if (e.year < year - 1 && worked(e)) row(e).older = true;
  }
  return [...rows].filter(([key, r]) => (r.now.length || r.before.length) && kindOf(state, key) === 'show').map(([key, r]) => {
    const now = sales(r.now), before = sales(r.before), until = (l, m) => l.filter((e) => e.month < m);
    let status = null, set = null; // set: the two numbers the change is about, and the months they cover
    const all = { upTo: 12, now, before }, part = (m) => ({ upTo: m, now: sales(until(r.now, m)), before: sales(until(r.before, m)) });
    if (comparable && r.now.length && !r.before.length) {
      // in months last year's file doesn't hold, nobody can say it wasn't there
      if (last === 12 || until(r.now, last).length) { status = r.older ? 'back' : 'new'; set = all; } else status = 'early';
    } else if (comparable && r.now.length) {
      // one date each, or every date it had last year has come round: the whole of both. Otherwise only the months that are over
      if ((r.now.length === 1 && r.before.length === 1) || (last === 12 && until(r.before, upTo).length === r.before.length)) set = all;
      else if (until(r.before, upTo).length) set = part(upTo);
      status = !set ? 'early' : set.now >= set.before ? 'grew' : 'shrank';
    } else if (comparable) {
      const over = until(r.before, here).length;
      if (r.booked || !over) status = 'later'; else { status = 'gone'; set = over === r.before.length ? all : part(here); }
    }
    const list = r.now.length ? r.now : r.before, latest = list.reduce((a, b) => (b.start > a.start ? b : a));
    return { key, name: title(latest), level: levelOf(state, key)?.level ?? null, month: list.reduce((a, b) => (b.start < a.start ? b : a)).month, dates: r.now.length, before, now, status,
      change: set && set.now - set.before, pct: set && set.before > 0 ? (set.now / set.before - 1) * 100 : null, than: set && set !== all ? set : null };
  }).sort((a, b) => b.now - a.now || b.before - a.before || (a.key < b.key ? -1 : 1));
}

/** The three shows that added the most and the three that took away the most. */
export function movers(state, year) {
  if (!both(state, year)) return { up: [], down: [] };
  const moved = byEvent(state, year).filter((r) => r.change);
  return { up: moved.filter((r) => r.change > 0).sort((a, b) => b.change - a.change).slice(0, 3), down: moved.filter((r) => r.change < 0).sort((a, b) => a.change - b.change).slice(0, 3) };
}

/** sales is the whole campaign so far; now and before are its finished months only. */
export function campaigns(state, year) {
  const list = inYear(state, year).filter(worked), last = inYear(state, year - 1).filter(worked), upTo = both(state, year), title = titles(state);
  const between = (l, a, b) => sales(l.filter((e) => e.month >= a && e.month < b));
  return {
    campaigns: [['Campaign I', 'Jan to Apr', 0], ['Campaign II', 'May to Aug', 4], ['Campaign III', 'Sep to Dec', 8]].map(([name, span, a]) => {
      const to = Math.min(a + 4, upTo), has = to > a;
      return { name, span, sales: between(list, a, a + 4), now: has ? between(list, a, to) : null, before: has ? between(last, a, to) : null, upTo: has ? to : null };
    }),
    months: Array.from({ length: 12 }, (_, m) => {
      const here = list.filter((e) => e.month === m), top = here.filter((e) => kindOf(state, keyOf(state, e)) === 'show').sort((a, b) => b.sales.total - a.sales.total)[0];
      return { month: m, now: sales(here), before: m < upTo ? between(last, m, m + 1) : null, biggest: top ? title(top) : null };
    }),
  };
}

/** Shows where what the reps keep didn't cover the booth. Only shows with a cost typed in are judged. */
export function lost(state, year) {
  const sold = byEvent(state, year).filter((r) => r.dates).map((r) => ({ key: r.key, name: r.name, sales: r.now, cost: costOf(state, year, r.key) }));
  const shows = sold.filter((r) => r.cost !== null).map(({ key, name, sales: s, cost }) => ({ key, name, amount: (s * state.rate) / 100 - cost, sales: s, cost }));
  return { shows: shows.filter((r) => r.amount < 0).sort((a, b) => a.amount - b.amount), noCost: sold.length - shows.length };
}
