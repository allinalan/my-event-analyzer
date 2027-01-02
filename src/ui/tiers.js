// The tiers side by side, and one of them up close: its numbers and the shows in it.
import { divsIn, eventRows, season, tiers } from '../numbers.js';
import { ended } from '../review.js';
import { html, useEffect, useRef, Change, Figures, Keys, NUMBERS, Pair, Scope, Title, count, levelClass, listed, span, today, written, yearAt } from './parts.js';
import { EventList } from './eventlist.js';

const COLS = ['worked', 'sales', 'each', 'orders', 'per', 'average'];
/** The part of the address that stands for a tier. What isn't sorted yet has no id of its own. */
export const partOfTier = (id) => id ?? 'unsorted';
const Name = ({ state, row }) => { const i = state.levels.findIndex((l) => l.id === row.id); return i < 0 ? row.label : html`<span class=${`badge ${levelClass(i, state.levels.length).replace('level', 'solid')}`}>${row.label}</span>`; };
/** What the two averages are, in a line. */
const Means = () => html`<p class="muted small means">Event average is sales divided by the events that sold something. Average order is sales divided by orders.</p>`;

/** Every tier, everything else, and all of it: the same six numbers for each. */
export const TierTable = ({ app, state, year }) => {
  const rows = tiers(state, year), all = season(state, year), a = all.against, own = rows.filter((r) => r.kind === 'tier'), rest = rows.filter((r) => r.kind === 'other');
  // what isn't a show is a line, not a story: only its sales are set against last year
  const cells = (r) => COLS.map((id) => html`<td key=${id} class=${`k-${id}`} data-label=${NUMBERS[id][0]}><span class="num">${r.all.worked ? written(id, r.all) : id === 'worked' ? '0' : '–'}</span>${r.before && (r.kind !== 'other' || id === 'sales') && html`<span class="small">${r.now[id] !== null && html`<${Change} now=${r.now[id]} before=${r.before[id]} />`}</span>`}</td>`);
  const line = (r) => { const to = `tiers/${year}/${partOfTier(r.id)}`; return html`<tr key=${partOfTier(r.id)} class="tap" onClick=${(e) => { if (!e.target.closest('a')) app.go(to); }}><th scope="row"><a href=${`#${to}`}><${Name} state=${state} row=${r} /></a></th>${cells(r)}<td class="c-go" aria-hidden="true"><span class="chev">›</span></td></tr>`; };
  return html`<section class="card tier-card"><div class="head"><h2>Your tiers, side by side</h2><p class="muted small">Tap a tier to see its shows.${a && ` Changes are against ${span(a.upTo) ? `${span(a.upTo)} ` : ''}${a.year}.`}</p></div>
    <table class="tiers"><thead><tr><th scope="col"><span class="sr">Tier</span></th>${COLS.map((id) => html`<th scope="col" key=${id}>${NUMBERS[id][0]}</th>`)}<th></th></tr></thead>
      <tbody>${own.map(line)}</tbody>
      ${rest.length > 0 && html`<tbody class="rest"><tr class="over"><th colspan="8" scope="rowgroup">Everything else</th></tr>${rest.map(line)}</tbody>`}
      <tbody><tr class="sum"><th scope="row">Everything</th>${cells({ all, now: a?.now ?? null, before: a?.before ?? null })}<td class="c-go"></td></tr></tbody></table>
    <${Means} /></section>`;
};

/** One number for every tier, this year over last. */
const Compare = ({ rows, id }) => {
  const most = Math.max(...rows.flatMap((r) => [r.all[id] ?? 0, r.before?.[id] ?? 0]));
  return html`<section class="card compare"><h2>${NUMBERS[id][0]}</h2>${rows.map((r) => html`<div class="lv" key=${r.id}><div class="split"><span>${r.label}</span><span><strong class="num">${written(id, r.all)}</strong>${r.before && r.now[id] !== null && html` <span class="small"><${Change} now=${r.now[id]} before=${r.before[id]} /></span>`}</span></div><${Pair} now=${r.all[id] ?? 0} before=${r.before ? r.before[id] ?? 0 : null} most=${most} /></div>`)}</section>`;
};

export const Tiers = ({ app }) => {
  const st = app.look(), y = yearAt(app), rows = tiers(st, y), own = rows.filter((r) => r.kind === 'tier'), all = season(st, y), a = all.against, asked = app.at[2], up = useRef(null);
  const on = rows.find((r) => partOfTier(r.id) === asked) ?? own.find((r) => r.all.worked) ?? rows.find((r) => r.all.worked) ?? rows[0], list = eventRows(st, y).filter((r) => r.level === on.id), share = all.sales > 0 && on.all.sales > 0 ? on.all.sales / all.sales : null;
  // from a tap on a tier somewhere else: straight to that one, after the screen has gone to its top
  useEffect(() => { if (asked) setTimeout(() => up.current?.scrollIntoView({ block: 'start' }), 0); }, []);
  return html`<main>
    <${Scope} app=${app} />
    <${Title} lead="What makes each one strong, and which shows are in it. Wrong tier? Tap the tier next to the show." end=${a && html`<${Keys} now=${y} before=${a.year} />`}>Tiers<//>
    <div class="three compares">${['each', 'average', 'per'].map((id) => html`<${Compare} key=${id} rows=${own} id=${id} />`)}</div>
    <div class="picker" ref=${up}><div class="chips" role="group" aria-label="Tier">${rows.map((r) => html`<button type="button" class="chip" key=${partOfTier(r.id)} aria-pressed=${r === on ? 'true' : 'false'} onClick=${() => app.go(`tiers/${y}/${partOfTier(r.id)}`, { replace: !!asked })}>${r.label}</button>`)}</div></div>
    <section class="card one-tier" key=${partOfTier(on.id)}><div class="head split mid"><h2>${on.label}</h2><span class="muted">${count(on.all.worked, 'event')}${share !== null && `, ${Math.round(share * 100)}% of all your sales`}</span></div>
      ${on.all.worked > 0 && html`<${Figures} all=${on.all} now=${on.now} before=${on.before?.worked ? on.before : null} year=${y} upTo=${a?.upTo} />`}
      <${EventList} app=${app} state=${st} rows=${list} year=${y} over=${ended(st, y, today())} compared=${on.kind === 'tier' && divsIn(st, y - 1).length > 0} none=${`No shows in ${on.label} this season.`} />
    </section>
  </main>`;
};
