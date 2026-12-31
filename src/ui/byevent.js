// Every show next to the same show last year, with its booth cost, and a way to join one that was renamed.
import { byEvent, groups } from '../numbers.js';
import { alike } from '../names.js';
import { alsoCalled, costOf } from '../shows.js';
import { joinShows, setCost, unjoin } from '../state.js';
import { html, useState, Button, Change, MONTHS, Title, Years, count, levelClass, money, signed, span, yearAt } from './parts.js';

const TABS = [['grew', 'Grew'], ['shrank', 'Shrank'], ['new', 'New'], ['back', 'Back'], ['gone', 'Didn\'t return']];
const SAY = { new: 'New', back: 'Back after a year off', gone: 'Didn\'t return', later: 'Not yet this year', early: 'Can\'t compare yet' };

export const ByEvent = ({ app }) => {
  const [tab, setTab] = useState('all'), [find, setFind] = useState(''), [open, setOpen] = useState(false);
  const st = app.state, y = yearAt(app), rows = byEvent(st, y), compared = !!st.seasons[y - 1], q = find.trim().toLowerCase(), other = groups(st, y);
  const found = rows.filter((r) => (tab === 'all' || r.status === tab) && [r.name, ...alsoCalled(st, r.key, r.name).map((a) => a.name)].some((n) => n.toLowerCase().includes(q))), shown = open ? found : found.slice(0, 15);
  const Tab = ({ id, label, n }) => html`<button type="button" aria-pressed=${tab === id ? 'true' : 'false'} onClick=${() => { setTab(id); setOpen(false); }}>${label} <span class="n">${n}</span></button>`;
  return html`<main>
    <${Title} lead=${compared ? `Every show in ${y} next to the same show in ${y - 1}` : `Every show in ${y}`} end=${html`<${Years} app=${app} year=${y} />`}>By event<//>
    <div class="line">${compared && html`<div class="seg" role="group" aria-label="Which shows"><${Tab} id="all" label="All" n=${rows.length} />${TABS.map(([id, label]) => html`<${Tab} key=${id} id=${id} label=${label} n=${rows.filter((r) => r.status === id).length} />`)}</div>`}
      <input type="search" class="field find" aria-label="Find a show" placeholder="Find a show" value=${find} onInput=${(e) => { setFind(e.target.value); setOpen(false); }} /></div>
    <div class="card table"><table class="t">
      <thead><tr><th scope="col">Show</th><th scope="col">Level</th><th scope="col">Month</th>${compared && html`<th scope="col" class="r">${y - 1}</th>`}<th scope="col" class="r">${y}</th>${compared && html`<th scope="col" class="r">Change</th>`}<th scope="col" class="r">Booth cost</th></tr></thead>
      <tbody>${shown.map((r) => html`<${Show} key=${r.key} app=${app} r=${r} year=${y} rows=${rows} compared=${compared} />`)}</tbody></table>
      ${!found.length && html`<p class="muted none">${q ? 'No show matches that.' : 'None this season.'}</p>`}
      ${shown.length < found.length && html`<div class="row"><${Button} onClick=${() => setOpen(true)}>Show ${found.length - shown.length} more<//></div>`}</div>
    ${other.length > 0 && html`<section class="card"><h2>Everything that isn't a show</h2>${other.map((g) => html`<div class="pair" key=${g.id}><span>${g.label} <span class="muted small">${count(g.count, 'event')}</span></span><span class="num"><strong>${money(g.sales)}</strong> <${Change} now=${g.now} before=${g.before} /></span></div>`)}
      <p class="muted small">Compared by total, because their names change every time.</p></section>`}
    <p class="muted small">Booth cost is optional: VectorConnect's file doesn't include it.</p>
  </main>`;
};

const Show = ({ app, r, year, rows, compared }) => {
  const st = app.state, i = st.levels.findIndex((l) => l.id === r.level), also = alsoCalled(st, r.key, r.name);
  // a new name this year and an old one that didn't return can be the same show, renamed
  const fresh = r.status === 'new' || r.status === 'back', pairs = !fresh && r.status !== 'gone' ? [] : rows.filter((x) => (fresh ? x.status === 'gone' || x.status === 'later' : x.status === 'new' || x.status === 'back')).sort((a, b) => Math.abs(a.month - r.month) - Math.abs(b.month - r.month) || (a.name < b.name ? -1 : 1));
  const join = (to) => app.change((s) => (fresh ? joinShows(s, to, r.key) : joinShows(s, r.key, to)));
  const maybe = pairs.map((x) => ({ ...x, a: alike(x.name, r.name) })).filter((x) => x.a >= 0.6 && Math.abs(x.month - r.month) < 2).sort((a, b) => b.a - a.a)[0];
  return html`<tr class="show-row">
    <th scope="row"><span class="strong">${r.name}</span>${r.dates > 1 && html`<span class="muted small"> ${r.dates} dates</span>`}
      ${also.map((a) => html`<div class="muted small" key=${a.key}>Also called ${a.name} <${Button} kind="link" aria-label=${`Split ${a.name} off again`} onClick=${() => app.change((s) => unjoin(s, a.key))}>Split<//></div>`)}
      ${maybe && html`<div class="maybe"><span class="small">${fresh ? `Was it ${maybe.name} in ${year - 1}?` : `Is it ${maybe.name} now?`}</span> <${Button} kind="slim" aria-label=${`Yes, same show: ${maybe.name}`} onClick=${() => join(maybe.key)}>Yes, same show<//></div>`}
      ${pairs.length > 0 && html`<div><select class="same" aria-label=${`Same show as ${r.name}`} onChange=${(e) => { const to = e.target.value; e.target.value = ''; if (to) join(to); }}><option value="">Same show as…</option>${pairs.map((p) => html`<option key=${p.key} value=${p.key}>${p.name}</option>`)}</select></div>`}</th>
    <td data-label="Level">${i >= 0 ? html`<span class=${'badge ' + levelClass(i, st.levels.length).replace('level', 'solid')}>${st.levels[i].name}</span>` : '–'}</td>
    <td data-label="Month">${MONTHS[r.month]}</td>
    ${compared && html`<td class="r num" data-label=${year - 1}>${r.before ? money(r.before) : '–'}</td>`}
    <td class="r num" data-label=${year}>${r.dates ? money(r.now) : '–'}</td>
    ${compared && html`<td class="r num" data-label="Change">${r.change !== null && html`<div><span class=${r.change >= 0 ? 'up' : 'down'}>${r.change >= 0 ? '▲' : '▼'} ${signed(r.change)}</span></div>`}<div class="muted small">${SAY[r.status] ?? (r.pct !== null && `${r.pct < 0 ? '−' : '+'}${Math.abs(r.pct).toFixed(1)}%`)}</div>${r.than && html`<div class="muted small than">${span(r.than.upTo)}: ${money(r.than.now)}, was ${money(r.than.before)}</div>`}</td>`}
    <td class="r" data-label="Booth cost">${r.dates ? html`<${Cost} app=${app} r=${r} year=${year} />` : '–'}</td>
  </tr>`;
};

const Cost = ({ app, r, year }) => {
  const cost = costOf(app.state, year, r.key), shown = cost === null ? '' : money(cost);
  const keep = (e) => {
    const typed = e.target.value.replace(/[$,\s]/g, ''), n = typed === '' ? null : Number(typed);
    if (n === null ? cost !== null : Number.isFinite(n) && n >= 0 && n !== cost) return app.change((s) => setCost(s, year, r.key, n));
    e.target.value = shown;
  };
  return html`<input type="text" inputmode="decimal" class="field cost" placeholder="Add" aria-label=${`Booth cost for ${r.name} in ${year}`} value=${shown} onChange=${keep} onKeyDown=${(e) => { if (e.key === 'Enter') e.target.blur(); }} />`;
};
