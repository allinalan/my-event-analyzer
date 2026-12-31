// What a season says: is it over, where will it land, what changed, what to look at, and one show's story.
import { byEvent, campaigns, closed, divsIn, fair, finished, gap, groups, lost, once, season, seasonYears } from './numbers.js';
import { costOf, divOf, divOfKey, keyOf, kindOf, levelOf, mark, titles, worked } from './shows.js';
import { countsAs, only } from './state.js';

const sales = (list) => list.reduce((t, e) => t + e.sales.total, 0), orders = (list) => list.reduce((t, e) => t + e.orders.total, 0);
const workedIn = (state, year) => Object.values(state.events).filter((e) => e.year === year && worked(e));

// ---- is the year over? ----

/** running; late: the last two weeks of December, too close to guess; done: its files were saved after it ended; stale: the year is over and a file was saved before that. */
export function phase(state, year, today) {
  if (closed(state, year) === 12) return 'done';
  if (today >= `${year + 1}`) return 'stale';
  return today >= `${year}-12-15` ? 'late' : 'running';
}
/** Nothing in it can be called "so far" any more, whatever its file holds. */
export const ended = (state, year, today) => ['done', 'stale'].includes(phase(state, year, today));
/** The divisions whose file was saved before the year was over, and the day it was. */
export const stops = (state, year) => divsIn(state, year).filter((id) => closed(state, year, id) < 12).map((id) => ({ id, saved: state.seasons[mark(id) + year].asOf }));
/** Campaigns that look left out of a file: [{ id, year, from }]. */
export const gaps = (state, year) => divsIn(state, year).map((id) => ({ id, year, from: gap(state, year, id)?.from })).filter((g) => g.from !== undefined);
/** The days a year's files were saved, oldest first, each once. */
export const savedOn = (state, year) => [...new Set(divsIn(state, year).map((d) => state.seasons[mark(d) + year].asOf))].sort();

const ENOUGH = 3, LEAST_SHARE = 0.1; // with under a tenth of a usual year behind it, a guess would be wild
/** Where a running season should finish, by how much of the year those months were before. Null when it would only be a stab in the dark. */
export function guess(state, year, today) {
  if (phase(state, year, today) !== 'running') return null;
  const list = workedIn(state, year), used = new Set(), ends = new Set(); let low = 0, high = 0, mid = 0;
  for (const div of divsIn(state, year)) {
    const mine = list.filter((e) => divOf(e) === div), sold = sales(mine), upTo = finished(state, year, div);
    let each = [sold];
    if (upTo < 12) {
      ends.add(upTo); if (upTo < ENOUGH) return null;
      const so = sales(mine.filter((e) => e.month < upTo)); each = [];
      for (const y of [year - 2, year - 1]) {
        if (finished(state, y, div) < 12) continue;
        const was = workedIn(state, y).filter((e) => divOf(e) === div), share = sales(was.filter((e) => e.month < upTo)) / sales(was);
        if (share >= LEAST_SHARE && share <= 1) { each.push(Math.max(sold, so / share)); used.add(y); }
      }
      if (!each.length) return null;
    }
    low += Math.min(...each); high += Math.max(...each); mid += each.reduce((a, b) => a + b, 0) / each.length;
  }
  if (mid <= 0) return null;
  return { sold: sales(list), low, high, mid, seasons: [...used].sort(), upTo: ends.size === 1 ? [...ends][0] : null };
}

// ---- why it went up or down ----

/** The change against last season in parts that always add up to it: same shows, new or back, didn't come back, moved, and what isn't a show. */
export function whatChanged(state, year) {
  const f = fair(state, year); if (!f.most) return [];
  const by = new Map(), at = (e) => { const k = keyOf(state, e); if (!by.has(k)) by.set(k, { now: [], before: [], later: false, earlier: false }); return by.get(k); };
  for (const e of Object.values(state.events)) {
    if (e.year === year) {
      if (worked(e)) { if (f.inside(e)) at(e).now.push(e); else at(e).later = true; }
      else if (e.end > (state.seasons[mark(divOf(e)) + year]?.asOf ?? '')) at(e).later = true;
    } else if (e.year === year - 1 && worked(e)) { if (f.inside(e)) at(e).before.push(e); else at(e).earlier = true; }
  }
  const parts = { same: [], fresh: [], gone: [], moved: [], other: [] }, kinds = new Set();
  for (const [key, r] of by) {
    if (!r.now.length && !r.before.length) continue;
    const kind = kindOf(state, key) !== 'show' ? 'other' : r.now.length && r.before.length ? 'same' : r.now.length ? (r.earlier ? 'moved' : 'fresh') : r.later ? 'moved' : 'gone';
    if (kind === 'other') kinds.add(kindOf(state, key));
    parts[kind].push({ change: sales(r.now) - sales(r.before), dates: r.now.length || r.before.length });
  }
  return Object.entries(parts).filter(([, l]) => l.length).map(([id, l]) => ({ id, count: id === 'other' ? l.reduce((t, r) => t + r.dates, 0) : l.length, change: l.reduce((t, r) => t + r.change, 0), ...(id === 'other' && { kinds: [...kinds].sort() }) }));
}

/** Shows worth a second look, worst or best first. Each list can be empty. */
export function lookAt(state, year) {
  const rows = byEvent(state, year), was = new Map(byEvent(state, year - 1).map((r) => [r.key, r]));
  const shrank = rows.filter((r) => r.status === 'shrank' && was.get(r.key)?.status === 'shrank').map((r) => ({ ...r, series: [was.get(r.key).before, r.before, r.now] }));
  return {
    shrank: shrank.sort((a, b) => a.change + was.get(a.key).change - b.change - was.get(b.key).change),
    gone: rows.filter((r) => r.status === 'gone').sort((a, b) => a.change - b.change),
    fresh: rows.filter((r) => r.status === 'new').sort((a, b) => b.now - a.now),
    lost: lost(state, year).shows,
  };
}

// ---- the shape of a season ----

const part = (list) => { const all = sales(list), booth = list.reduce((t, e) => t + e.sales.booth, 0); return all > 0 && booth >= 0 && booth <= all ? booth / all : null; };
/** What sold at the booth and what came after. was: the same share for the months both seasons have. */
export function boothSplit(state, year) {
  const list = workedIn(state, year), share = part(list), f = fair(state, year); if (share === null) return null;
  const booth = list.reduce((t, e) => t + e.sales.booth, 0), now = part(list.filter(f.inside)), before = part(workedIn(state, year - 1).filter(f.inside));
  return { booth, after: sales(list) - booth, share, was: f.most && now !== null && before !== null ? { now, before, upTo: f.most } : null };
}
/** The ten biggest shows and how much of the season they are. Null with ten or fewer: that's just everything. */
export function topShows(state, year) {
  const rows = byEvent(state, year).filter((r) => r.dates), total = season(state, year).sales; if (rows.length <= 10 || total <= 0) return null;
  const shows = rows.slice(0, 10); return { shows, share: Math.min(1, shows.reduce((t, r) => t + r.now, 0) / total) };
}
export function best(state, year) {
  const c = campaigns(state, year), most = (l, of) => l.reduce((a, b) => (of(b) > of(a) ? b : a)), m = most(c.months, (x) => x.now), top = most(c.campaigns, (x) => x.sales), show = byEvent(state, year).find((r) => r.dates);
  return { month: { month: m.month, sales: m.now }, campaign: { name: top.name, sales: top.sales }, show: show ?? null };
}
/** Every division's own season, biggest first. */
export const eachDivision = once('eachDivision', (state, year) => divsIn(state, year).map((id) => { const one = only(state, id); return { id, ...season(one, year), had: seasonYears(one).includes(year - 1) }; }).sort((a, b) => b.sales - a.sales));

// ---- one show, one month, one campaign ----

/** A show through every season of its division. run: how many years in a row it grew (or shrank, below zero). rank: its place this season. */
export function story(state, key, year) {
  const div = divOfKey(key), events = Object.values(state.events).filter((e) => worked(e) && keyOf(state, e) === key);
  const years = seasonYears(state).filter((y) => state.seasons[mark(div) + y]).sort((a, b) => a - b).map((y) => {
    const l = events.filter((e) => e.year === y);
    return { year: y, sales: sales(l), orders: orders(l), dates: l.length, booth: part(l), over: closed(state, y, div) === 12 };
  });
  let run = 0;
  for (let y = year; ; y--) { const r = byEvent(state, y).find((x) => x.key === key), step = r?.status === 'grew' || r?.status === 'shrank' ? Math.sign(r.change) : 0; if (!step || run * step < 0) break; run += step; }
  const all = season(state, year).sales, ranked = byEvent(state, year).filter((r) => r.dates), at = ranked.findIndex((r) => r.key === key);
  return { years, run, rank: at < 0 ? null : at + 1, of: ranked.length, share: at < 0 || all <= 0 ? null : ranked[at].now / all, cost: costOf(state, year, key), months: [...new Set(events.map((e) => e.month))].sort((a, b) => a - b) };
}

/** What sold from month a up to month b: shows biggest first, everything else by group. now and before are the months that can be compared, null when none can. */
export const within = once('within', (state, year, a, b) => {
  const f = fair(state, year), list = workedIn(state, year).filter((e) => e.month >= a && e.month < b), last = workedIn(state, year - 1).filter((e) => e.month >= a && e.month < b && f.inside(e));
  const title = titles(state), can = a < f.most, rows = new Map(), row = (e) => { const k = keyOf(state, e); if (!rows.has(k)) rows.set(k, { now: [], before: [] }); return rows.get(k); };
  for (const e of list) row(e).now.push(e); for (const e of last) row(e).before.push(e);
  const status = new Map(byEvent(state, year).map((r) => [r.key, r.status])), groupsHere = groups(state, year);
  const line = (now, before) => ({ count: now.length, sales: sales(now), now: can ? sales(now.filter(f.inside)) : null, before: can ? sales(before) : null });
  const all = [...rows].map(([key, r]) => ({ key, kind: kindOf(state, key), level: levelOf(state, key)?.level ?? null, r }));
  const joined = (l) => line(l.flatMap((x) => x.r.now), l.flatMap((x) => x.r.before));
  return {
    shows: all.filter((x) => x.kind === 'show' && x.r.now.length).map(({ key, level, r }) => ({ key, div: divOfKey(key), name: title(r.now.reduce((p, e) => (e.start > p.start ? e : p))), level, month: Math.min(...r.now.map((e) => e.month)), status: status.get(key) ?? null, can: f.upTo.has(divOfKey(key)), ...line(r.now, r.before) })).sort((p, q) => q.sales - p.sales || (p.key < q.key ? -1 : 1)),
    groups: groupsHere.map((g) => ({ id: g.id, label: g.label, ...joined(all.filter((x) => x.kind === g.id)) })).filter((g) => g.count),
    byLevel: [...state.levels.map((l) => ({ id: l.id, label: l.name, ...joined(all.filter((x) => x.level === l.id)) })), { id: null, label: 'Not sorted yet', ...joined(all.filter((x) => x.level === null)) }, ...groupsHere.map((g) => ({ id: g.id, label: g.label, ...joined(all.filter((x) => x.kind === g.id)) }))].filter((l) => l.count || l.before),
  };
});

const counts = (state, key) => state.industry === 'all' || (state.industry === 'some' && countsAs(state, key) === true), fresh = (state, key) => state.industry === 'some' && countsAs(state, key) === null;
/**
 * Every industry event of a season, counted or not, the ones that sold nothing too. is: sold, none, or ahead when the file was
 * saved before it. on: it counts. fresh: only some count, and nobody has said about this one. Biggest first, then by date.
 */
export const industry = once('industry', (state, year) => {
  const title = titles(state), saved = (e) => state.seasons[mark(divOf(e)) + year]?.asOf ?? '';
  return Object.values(state.events).filter((e) => e.year === year && kindOf(state, keyOf(state, e)) === 'industry').map((e) => {
    const key = keyOf(state, e); return { id: e.id, key, name: title(e), start: e.start, sales: e.sales.total, is: worked(e) ? 'sold' : e.end > saved(e) ? 'ahead' : 'none', on: counts(state, key), fresh: fresh(state, key) };
  }).sort((a, b) => b.sales - a.sales || (a.start < b.start ? -1 : 1));
});
/** The industry shows this season doesn't have: last year's still counts in the comparison. Newest first: { key, name, year, sales, on, fresh }. */
export const industryElsewhere = once('industryElsewhere', (state, year) => {
  const here = new Set(industry(state, year).map((e) => e.key)), by = new Map();
  for (const y of seasonYears(state)) if (y !== year) for (const e of industry(state, y)) if (!here.has(e.key)) { const was = by.get(e.key); if (!was || y > was.year) by.set(e.key, { ...e, id: e.key, year: y }); else if (y === was.year) was.sales += e.sales; }
  return [...by.values()].sort((a, b) => b.year - a.year || b.sales - a.sales);
});
/** What to say about them for a season: how many count, what those sold, and how many nobody has said anything about, in any season. Null when it has none. */
export function industrySum(state, year) {
  const all = industry(state, year), on = all.filter((e) => e.on), sum = (l) => l.reduce((t, e) => t + e.sales, 0), others = industryElsewhere(state, year);
  return all.length + others.length ? { all: all.length, on: on.length, sales: sum(all), counted: sum(on), fresh: new Set([...all, ...others].filter((e) => e.fresh).map((e) => e.key)).size } : null;
}

/** For each campaign, up to three seasons of the same months and the same divisions: [[{ year, sales }]], oldest first. A season that can't be set beside the others is left out. */
export function campaignSeasons(state, year) {
  const f = fair(state, year), now = campaigns(state, year).campaigns;
  return now.map((c, i) => {
    const from = i * 4, in_ = (y) => sales(workedIn(state, y).filter((e) => e.month >= from && e.month < from + 4 && f.inside(e)));
    if (c.now === null) return [{ year, sales: c.sales }];
    const older = [...f.upTo].every(([div, upTo]) => upTo <= from || finished(state, year - 2, div) >= Math.min(upTo, from + 4));
    return [...(older ? [{ year: year - 2, sales: in_(year - 2) }] : []), { year: year - 1, sales: c.before }, { year, sales: c.now }];
  });
}
