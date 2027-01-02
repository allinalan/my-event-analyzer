// A season in numbers, and next to the one before it. Only months that are over in both are compared.
import { GROUPS, costOf, daily, divOf, divOfKey, keyOf, kindOf, levelOf, mark, titles, worked } from './shows.js';

const SEVERAL = 3;
const LABEL = { service: 'Service events', industry: 'Industry events', realtor: 'Realtor', mall: 'Malls', other: 'Other' };
const inYear = (state, year) => Object.values(state.events).filter((e) => e.year === year);
const sales = (list) => list.reduce((t, e) => t + e.sales.total, 0);
/** worked: events that sold something. each: the event average, sales for each of those. per: orders for each. average: sales for each order. Null, never 0, when there is nothing to divide by. */
function totals(list) {
  const orders = list.reduce((t, e) => t + e.orders.total, 0), s = sales(list), n = list.length;
  return { sales: s, orders, average: orders > 0 ? s / orders : null, worked: n, each: n ? s / n : null, per: n ? orders / n : null };
}

const asOfIn = (state, year, div) => state.seasons[mark(div) + year]?.asOf;
/** The divisions with a file for a year. */
export const divsIn = (state, year) => Object.keys(state.seasons).filter((k) => k === `${year}` || k.endsWith(`:${year}`)).map(divOfKey);
/** The years here, in any division. */
export const seasonYears = (state) => [...new Set(Object.keys(state.seasons).map((k) => Number(k.split(':').at(-1))))];
/** For every division with that year, the one that is least far. */
const least = (state, year, of) => { const all = divsIn(state, year).map(of); return all.length ? Math.min(...all) : 0; };

/** How many of a season's months were over the day its file was exported, 0 to 12. */
export function closed(state, year, div) {
  if (!div) return least(state, year, (d) => closed(state, year, d));
  const asOf = asOfIn(state, year, div);
  if (!asOf || asOf < `${year}`) return 0;
  const [y, m, d] = asOf.split('-').map(Number);
  if (y > year) return 12;
  return d === new Date(Date.UTC(y, m, 0)).getUTCDate() ? m : m - 1;
}
/**
 * A campaign that was over when the file was saved and has nothing at all in it, where the season before or after has several.
 * It may never have been in the file, so it can't be called "nothing sold". { from, upTo }: its first month, and the months
 * before it that can be trusted. Null when there is none. This limits what is compared; it never says a year isn't over.
 */
export function gap(state, year, div) {
  const over = closed(state, year, div), here = new Set(), near = [new Map(), new Map()];
  if (!over) return null;
  for (const e of Object.values(state.events)) {
    if (divOf(e) !== div) continue;
    // a booking counts here: it shows the file went that far
    if (e.year === year) here.add(e.month);
    else if (worked(e) && Math.abs(e.year - year) === 1) { const n = near[e.year < year ? 0 : 1]; n.set(e.month, (n.get(e.month) || 0) + 1); }
  }
  for (let from = 0; from < over; from += 4) {
    const months = [0, 1, 2, 3].map((i) => from + i);
    if (months.some((m) => here.has(m)) || !near.some((n) => months.reduce((t, m) => t + (m < over ? n.get(m) || 0 : 0), 0) >= SEVERAL)) continue;
    return { from, upTo: Math.max(0, ...[...here].filter((m) => m < from).map((m) => m + 1)) };
  }
  return null;
}
/** How many months, counted from January, this season can be compared on: over when the file was saved, and in it. */
export function finished(state, year, div) {
  if (!div) return least(state, year, (d) => finished(state, year, d));
  return gap(state, year, div)?.upTo ?? closed(state, year, div);
}

const answers = new WeakMap(); // a state never changes once made, and every number on a screen asks the same few questions
export const once = (what, of) => (state, ...ask) => {
  const had = answers.get(state) ?? answers.set(state, new Map()).get(state), key = `${what} ${ask.join()}`;
  if (!had.has(key)) had.set(key, of(state, ...ask));
  return had.get(key);
};
/**
 * What can fairly be set against the year before: only divisions with both years, each through the months that are over in both.
 * upTo: those months, by division. most: the furthest one, 0 when there is nothing to compare. inside(event): does it count?
 * left: divisions left out and the year they have no file for. short: compared, but not as far as the others.
 */
export const fair = once('fair', (state, year) => {
  const now = divsIn(state, year), before = divsIn(state, year - 1), same = now.filter((d) => before.includes(d));
  const upTo = new Map(same.map((d) => [d, Math.min(finished(state, year, d), finished(state, year - 1, d))])), most = Math.max(0, ...upTo.values());
  return {
    upTo, most, inside: (e) => e.month < (upTo.get(divOf(e)) ?? 0),
    left: !same.length ? [] : [...now.filter((d) => !before.includes(d)).map((id) => ({ id, year: year - 1 })), ...before.filter((d) => !now.includes(d)).map((id) => ({ id, year }))],
    short: [...upTo].filter(([, n]) => n < most).map(([id, n]) => ({ id, upTo: n })),
  };
});

export const season = once('season', (state, year) => {
  const list = inYear(state, year).filter(worked), f = fair(state, year), early = (l) => l.filter(f.inside), last = f.most ? early(inYear(state, year - 1).filter(worked)) : [];
  const at = (e) => { const l = levelOf(state, keyOf(state, e)); return l ? l.level : null; };
  const sort = (l) => { const by = new Map(); for (const e of l) { const x = at(e); if (by.has(x)) by.get(x).push(e); else by.set(x, [e]); } return by; };
  const placed = sort(list), was = sort(last);
  // now and before: the part that can be compared, null when there is none
  const line = (id, label) => { const here = placed.get(id) || []; return { id, label, count: here.length, sales: sales(here), now: f.most ? sales(early(here)) : null, before: f.most ? sales(was.get(id) || []) : null }; };
  return {
    ...totals(list),
    months: Array.from({ length: 12 }, (_, m) => sales(list.filter((e) => e.month === m))),
    byLevel: [...state.levels.map((l) => line(l.id, l.name)), ...[line(null, 'Not sorted yet'), ...GROUPS.map((g) => line(g, LABEL[g]))].filter((l) => l.count || l.before)],
    against: f.most ? { year: year - 1, upTo: f.most, now: totals(early(list)), before: totals(last) } : null,
  };
});

/**
 * Every tier they named, then everything else, each with the same numbers. kind: tier or other. all: the whole season so far.
 * now and before: the part that can fairly be set side by side, null when nothing can.
 */
export const tiers = once('tiers', (state, year) => {
  const f = fair(state, year), at = (e) => levelOf(state, keyOf(state, e))?.level ?? null, here = inYear(state, year).filter(worked), last = f.most ? inYear(state, year - 1).filter((e) => worked(e) && f.inside(e)) : [];
  const line = (id, label, kind) => { const mine = here.filter((e) => at(e) === id); return { id, label, kind, all: totals(mine), now: f.most ? totals(mine.filter(f.inside)) : null, before: f.most ? totals(last.filter((e) => at(e) === id)) : null }; };
  return [...state.levels.map((l) => line(l.id, l.name, 'tier')), ...[line(null, 'Not sorted yet', 'other'), ...GROUPS.map((g) => line(g, LABEL[g], 'other'))].filter((l) => l.all.worked || l.before?.worked)];
});

/** The year is over, but its file was saved before December was. */
export const overdue = (state, year, today) => year < Number(today.slice(0, 4)) && closed(state, year) < 12;

/** Service events, realtors and malls by total: their names change every time. now and before are finished months only. */
export const groups = once('groups', (state, year) => {
  const f = fair(state, year), of = (y, g) => inYear(state, y).filter((e) => worked(e) && kindOf(state, keyOf(state, e)) === g), early = (l) => sales(l.filter(f.inside));
  return GROUPS.map((g) => { const here = of(year, g), last = f.most ? of(year - 1, g) : []; return { id: g, label: LABEL[g], count: here.length, sales: sales(here), now: f.most ? early(here) : null, before: f.most ? early(last) : null }; }).filter((l) => l.count || l.before);
});

/**
 * Every show worked this season or last, side by side. before and now are the whole of each season so far. change, pct and
 * status never set part of a season against all of the other: than says which months they are about when that isn't everything.
 */
export const byEvent = once('byEvent', (state, year) => {
  const rows = new Map(), row = (e) => { const key = keyOf(state, e); if (!rows.has(key)) rows.set(key, { now: [], before: [], older: false, booked: false }); return rows.get(key); };
  const title = titles(state), about = new Map();
  /** How far a show's own division goes, this year and last. */
  const file = (div) => {
    if (!about.has(div)) { const here = finished(state, year, div), last = finished(state, year - 1, div), comparable = !!asOfIn(state, year - 1, div); about.set(div, { asOf: asOfIn(state, year, div) ?? '', here, last, upTo: comparable ? Math.min(here, last) : 0, comparable }); }
    return about.get(div);
  };
  for (const e of Object.values(state.events)) {
    if (e.year === year && worked(e)) row(e).now.push(e);
    else if (e.year === year && e.end > file(divOf(e)).asOf) row(e).booked = true;
    else if (e.year === year - 1 && worked(e)) row(e).before.push(e);
    else if (e.year < year - 1 && worked(e)) row(e).older = true;
  }
  return [...rows].filter(([key, r]) => (r.now.length || r.before.length) && kindOf(state, key) === 'show').map(([key, r]) => {
    const { here, last, upTo, comparable } = file(divOfKey(key)), now = sales(r.now), before = sales(r.before), until = (l, m) => l.filter((e) => e.month < m);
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
    return { key, div: divOfKey(key), name: title(latest), level: levelOf(state, key)?.level ?? null, month: list.reduce((a, b) => (b.start < a.start ? b : a)).month, dates: r.now.length, before, now, status,
      change: set && set.now - set.before, pct: set && set.before > 0 ? (set.now / set.before - 1) * 100 : null, than: set && set !== all ? set : null };
  }).sort((a, b) => b.now - a.now || b.before - a.before || (a.key < b.key ? -1 : 1));
});

/**
 * One list of everything: every row of byEvent, then what isn't a show, by name. Each has its kind, its months, and the averages over
 * the dates that sold this season. What isn't a show has no status or change: its name is new every time.
 */
export const eventRows = once('eventRows', (state, year) => {
  const by = new Map(), title = titles(state), put = (e, side) => { const k = keyOf(state, e); if (!by.has(k)) by.set(k, { now: [], before: [] }); by.get(k)[side].push(e); };
  for (const e of inYear(state, year).filter(worked)) put(e, 'now');
  for (const e of inYear(state, year - 1).filter(worked)) put(e, 'before');
  const more = ({ now, before }) => { const t = totals(now); return { orders: t.orders, average: t.average, each: t.each, ...daily(now), months: [...new Set((now.length ? now : before).map((e) => e.month))].sort((a, b) => a - b) }; };
  const shows = byEvent(state, year).map((r) => ({ ...r, kind: 'show', ...more(by.get(r.key)) }));
  const rest = [...by].filter(([key, r]) => r.now.length && kindOf(state, key) !== 'show').map(([key, r]) => {
    const kind = kindOf(state, key), m = more(r);
    return { key, div: divOfKey(key), name: title(r.now.reduce((a, b) => (b.start > a.start ? b : a))), kind, level: kind, month: m.months[0], dates: r.now.length, before: null, now: sales(r.now), status: null, change: null, pct: null, than: null, ...m };
  }).sort((a, b) => b.now - a.now || (a.key < b.key ? -1 : 1));
  return [...shows, ...rest];
});

/** sales is the whole campaign so far; now and before are its finished months only. */
export const campaigns = once('campaigns', (state, year) => {
  const list = inYear(state, year).filter(worked), last = inYear(state, year - 1).filter(worked), f = fair(state, year), upTo = f.most, title = titles(state), early = (l) => l.filter(f.inside);
  const between = (l, a, b) => sales(l.filter((e) => e.month >= a && e.month < b));
  return {
    campaigns: [['Campaign I', 'Jan to Apr', 0], ['Campaign II', 'May to Aug', 4], ['Campaign III', 'Sep to Dec', 8]].map(([name, span, a]) => {
      const to = Math.min(a + 4, upTo), has = to > a;
      return { name, span, sales: between(list, a, a + 4), now: has ? between(early(list), a, to) : null, before: has ? between(early(last), a, to) : null, upTo: has ? to : null };
    }),
    months: Array.from({ length: 12 }, (_, m) => {
      const here = list.filter((e) => e.month === m), top = here.filter((e) => kindOf(state, keyOf(state, e)) === 'show').sort((a, b) => b.sales.total - a.sales.total)[0];
      return { month: m, now: sales(here), same: m < upTo ? between(early(list), m, m + 1) : null, before: m < upTo ? between(early(last), m, m + 1) : null, biggest: top ? title(top) : null };
    }),
  };
});

/** Shows where what the reps keep didn't cover the booth. Only shows with a cost typed in are judged. */
export function lost(state, year) {
  const sold = byEvent(state, year).filter((r) => r.dates).map((r) => ({ key: r.key, name: r.name, sales: r.now, cost: costOf(state, year, r.key) }));
  const shows = sold.filter((r) => r.cost !== null).map(({ key, name, sales: s, cost }) => ({ key, name, amount: (s * state.rate) / 100 - cost, sales: s, cost }));
  return { shows: shows.filter((r) => r.amount < 0).sort((a, b) => a.amount - b.amount), noCost: sold.length - shows.length };
}
