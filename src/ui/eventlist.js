// The list of shows: the same one on Events and under each tier. Tap a heading to sort by it, tap a show for its story, tap its tier to change it.
import { alsoCalled } from '../shows.js';
import { html, useState, Button, MONTHS, TierFix, TierTag, count, money, signed, whose } from './parts.js';

const SAY = { new: 'New', back: 'Back after a year off', gone: 'Didn\'t return', early: 'Can\'t compare yet' };
/** A show's place against last year in words, or nothing when the change says it. over: the season is finished. */
export const statusSay = (status, over) => (status === 'later' ? (over ? 'Not in your file' : 'Not yet this year') : SAY[status]);
/** What a list can be sorted by: id, heading, what it goes by, and which way first (1: small or A first). */
const COLS = [['name', 'Show', (r) => r.name, 1], ['tier', 'Tier', null, 1], ['when', 'When', (r) => r.month, 1], ['sales', 'Sales', (r) => r.now, -1], ['change', 'Change', (r) => r.change, -1], ['each', 'Event average', (r) => r.each, -1], ['orders', 'Orders', (r) => (r.dates ? r.orders : null), -1], ['average', 'Average order', (r) => r.average, -1]];
// a phone has no headings to tap
const MENU = [['sales', -1, 'Most sales'], ['change', -1, 'Biggest gain'], ['change', 1, 'Biggest drop'], ['each', -1, 'Event average'], ['orders', -1, 'Most orders'], ['average', -1, 'Average order'], ['when', 1, 'Month'], ['name', 1, 'Name']];
const FIRST = 15;

function sorted(rows, [id, way], state) {
  const [, , by] = COLS.find((c) => c[0] === id), at = by ?? ((r) => { const i = state.levels.findIndex((l) => l.id === r.level); return i < 0 ? 99 : i; });
  // what has no number goes last, whichever way it is sorted
  return [...rows].sort((a, b) => { const x = at(a), y = at(b); if (x === null || y === null) return (x === null) - (y === null) || b.now - a.now; return (typeof x === 'string' ? x.localeCompare(y) : x - y) * way || b.now - a.now || b.before - a.before; });
}
/** Finds by any name a show goes by. */
export const finds = (state, r, q) => !q || [r.name, ...alsoCalled(state, r.key, r.name).map((a) => a.name)].some((n) => n.toLowerCase().includes(q));

const when = (r) => `${r.months.slice(0, 2).map((m) => MONTHS[m]).join(', ')}${r.months.length > 2 ? '…' : ''}`;

/** rows: from eventRows. compared: there is a year before. picked: the one whose story is open. ask(row): a question under its name. which: what was filtered, so a new filter starts short again. */
export const EventList = ({ app, state, rows, year, over, compared, picked = null, ask, onOpen, none = 'None this season.', which = '', start = ['sales', -1] }) => {
  const [want, setSort] = useState(start), [full, setFull] = useState(null), [fix, setFix] = useState(null), all = full === which, cols = COLS.filter(([id]) => compared || id !== 'change'), sort = cols.some(([id]) => id === want[0]) ? want : start;
  const list = sorted(rows, sort, state), shown = all ? list : list.slice(0, FIRST), to = (r) => `shows/${year}/${encodeURIComponent(r.key)}`, tap = ([id, , , way]) => setSort(sort[0] === id ? [id, -sort[1]] : [id, way]);
  const open = (e, r) => { if (e.target.closest('button')) return; onOpen?.(); if (!e.target.closest('a')) app.go(to(r)); };
  if (!rows.length) return html`<p class="muted none">${none}</p>`;
  const menu = MENU.filter(([id]) => cols.some((c) => c[0] === id)), at = menu.findIndex(([id, way]) => id === sort[0] && way === sort[1]);
  return html`<label class="sorts"><span class="muted">Sort by</span><select class="same" aria-label="Sort" value=${at} onChange=${(e) => { const [id, way] = menu[e.target.value]; setSort([id, way]); }}>${at < 0 && html`<option value="-1">${cols.find((c) => c[0] === sort[0])[1]}</option>`}${menu.map(([, , name], i) => html`<option key=${name} value=${i}>${name}</option>`)}</select></label>
    <table class="evs"><thead><tr>${cols.map((c) => html`<th scope="col" key=${c[0]} class=${`c-${c[0]}`} aria-sort=${sort[0] === c[0] ? (sort[1] < 0 ? 'descending' : 'ascending') : null}><button type="button" onClick=${() => tap(c)}>${c[1]}<span class="arrow" aria-hidden="true">${sort[0] === c[0] ? (sort[1] < 0 ? '↓' : '↑') : ''}</span></button></th>`)}<th class="c-go"></th></tr></thead>
      <tbody>${shown.map((r) => { const said = statusSay(r.status, over), q = ask?.(r), on = fix?.key === r.key; return [html`<tr key=${r.key} class=${picked === r.key ? 'li on' : 'li'} onClick=${(e) => open(e, r)}>
        <th scope="row" class="c-name"><a href=${`#${to(r)}`} aria-current=${picked === r.key ? 'true' : null}>${r.name}</a>${r.dates > 1 && html` <span class="muted small dates">${r.dates} dates</span>`}${whose(state, r.key) && html`<span class="muted small of">${whose(state, r.key)}</span>`}${q && html`<span class="small of">${q}</span>`}
          <span class="facts muted small">${[(r.months.length < 3 || !r.dates) && when(r), r.dates > 1 && `${r.dates} dates`, r.dates > 0 && `${count(r.orders, 'order')}${r.average !== null ? `, ${money(r.average)} average` : ''}`].filter(Boolean).join(' · ')}</span></th>
        <td class="c-tier"><${TierTag} state=${state} r=${r} open=${on} onTap=${(from) => setFix(on ? null : { key: r.key, from })} /></td><td class="c-when muted">${when(r)}</td><td class="c-sales num"><strong>${r.dates ? money(r.now) : '–'}</strong></td>
        ${compared && html`<td class="c-change">${said ? html`<span class="muted small">${said}</span>` : r.change !== null && html`<span class=${r.change >= 0 ? 'up num' : 'down num'}>${signed(r.change)}</span>`}</td>`}
        <td class="c-each num">${r.each === null ? '–' : money(r.each)}</td><td class="c-orders num">${r.dates ? r.orders.toLocaleString('en-US') : '–'}</td><td class="c-average num">${r.average === null ? '–' : money(r.average)}</td><td class="c-go" aria-hidden="true"><span class="chev">›</span></td></tr>`, on && html`<tr key=${`${r.key} fix`} class="fix-row"><td colspan=${cols.length + 1}><${TierFix} app=${app} state=${state} r=${r} from=${fix.from} done=${() => setFix(null)} /></td></tr>`]; })}</tbody></table>
    ${shown.length < list.length && html`<div class="li-more"><${Button} onClick=${() => setFull(which)}>Show ${list.length - shown.length} more<//></div>`}`;
};
