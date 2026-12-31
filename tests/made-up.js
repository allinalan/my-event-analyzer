// Made-up shows for the tests. No real division's names or numbers, ever.
const day = (s) => new Date(s + 'T00:00:00Z');
const five = (t) => [t.total ?? 0, t.booth ?? t.total ?? 0, t.sc ?? 0, t.fl ?? 0, t.other ?? 0];

/** One event, the way the app keeps it. */
export function ev(id, name, start, total, orders = Math.ceil(Math.abs(total) / 400), end = start) {
  const year = Number(end.slice(0, 4)), month = Number((start.slice(0, 4) === end.slice(0, 4) ? start : end).slice(5, 7)) - 1;
  return { id, name, start, end, year, month, rank: '0 - Not Ranked',
    sales: { total, booth: total, sc: 0, fl: 0, other: 0 }, orders: { total: orders, booth: orders, sc: 0, fl: 0, other: 0 } };
}

/** The sheet VectorConnect would export for these events. */
export function exportRows(events, exported = '2026-12-30') {
  const sum = (pick) => five({}).map((_, i) => events.reduce((t, e) => t + five(pick(e))[i], 0));
  return [
    ['Event Sales', ...Array(13).fill(null)],
    ['Event', 'Start Date', 'End Date', 'Rank', 'Total', 'Booth', 'S/C', 'F/L', 'Other', 'Total', 'Booth', 'S/C', 'F/L', 'Other'],
    ...events.map((e) => [`${e.id} - ${e.name}`, day(e.start), day(e.end), e.rank, ...five(e.sales), ...five(e.orders)]),
    ['Totals', day(exported), null, '0 - Not Ranked', ...sum((e) => e.sales), ...sum((e) => e.orders)],
    ['Averages per Event', null, null, null, ...Array(10).fill(0)],
  ];
}

/** What readExport gives for these events. */
export function file(events, exported = '2026-12-30') {
  const ends = events.map((e) => e.end).sort();
  return { events, years: [...new Set(events.map((e) => e.year))].sort(), exported, from: ends[0], to: ends[ends.length - 1] };
}

/** A made-up division: long-tailed sizes, lines at known places, a few picks that size can't explain. t = the right level. */
export function division(seed, n, L) {
  let r = seed; const rnd = () => { r = (r * 48271) % 2147483647; return r / 2147483647; };
  const g = () => Math.sqrt(-2 * Math.log(rnd())) * Math.cos(6.2831853 * rnd());
  const S = Array.from({ length: n }, () => ({ x: Math.round(Math.exp(7.9 + 1.05 * g())), n: rnd() < 0.06 ? 2 + Math.floor(rnd() * 9) : 1 }));
  const D = S.map((s) => s.x).sort((a, b) => b - a), cut = []; let at = 0;
  for (let k = 0; k < L - 1; k++) { at += 0.05 + rnd() * 0.12; cut.push(D[Math.floor(at * n)]); }
  for (const s of S) {
    const x = s.x * Math.exp(0.18 * g()); let t = cut.findIndex((c) => x >= c); if (t < 0) t = L - 1;
    if (rnd() < 0.06) t = Math.max(0, Math.min(L - 1, t + (rnd() < 0.5 ? -1 : 1)));
    s.t = t;
  }
  return S;
}
