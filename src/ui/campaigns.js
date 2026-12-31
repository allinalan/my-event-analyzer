// The three campaigns and the twelve months, next to last year.
import { campaigns, finished, season } from '../numbers.js';
import { html, Change, MONTHS, Title, Years, money, signed, span, yearAt } from './parts.js';

// ", Sep to Nov" while the campaign's last months aren't over
const part = (c) => { const first = c.span.slice(0, 3), last = MONTHS[c.upTo - 1]; return c.upTo % 4 === 0 ? '' : first === last ? `, ${first}` : `, ${first} to ${last}`; };

export const Campaigns = ({ app }) => {
  const st = app.state, y = yearAt(app), { campaigns: three, months } = campaigns(st, y), s = season(st, y), a = s.against, over = finished(st, y), had = !!st.seasons[y - 1];
  const Diff = ({ now, before }) => { const d = now - before; return html`<span class=${d >= 0 ? 'up' : 'down'}>${d >= 0 ? '▲' : '▼'} ${signed(d)}</span>`; };
  return html`<main>
    <${Title} lead=${a ? `${y} compared with ${y - 1}` : `${y}, campaign by campaign`} end=${html`<${Years} app=${app} year=${y} />`}>Campaigns and months<//>
    <div class="grid">${three.map((c) => html`<section class="card" key=${c.name}><div class="split mid"><h2>${c.name}</h2><span class="muted small">${c.span}</span></div>
      ${c.before !== null && html`<div class="stat num">${signed(c.now - c.before)}</div><div class="gap"><${Change} now=${c.now} before=${c.before} /></div>
        <div class="pair"><span>${y}${part(c)}</span><strong class="num">${money(c.now)}</strong></div><div class="pair"><span>${y - 1}${part(c)}</span><strong class="num">${money(c.before)}</strong></div>`}
      ${(c.before === null || part(c)) && html`<div class="pair"><span>${over < 12 ? `${y} so far` : y}</span><strong class="num">${money(c.sales)}</strong></div>`}</section>`)}</div>
    <div class="card table"><table class="t"><thead><tr><th scope="col">Month</th>${had && html`<th scope="col" class="r">${y - 1}</th>`}<th scope="col" class="r">${y}</th>${had && html`<th scope="col" class="r">Change</th>`}<th scope="col">Biggest show in ${y}</th></tr></thead>
      <tbody>${months.map((m) => html`<tr key=${m.month}><th scope="row">${MONTHS[m.month]}</th>
        ${had && html`<td class="r num" data-label=${y - 1}>${m.before === null ? '–' : money(m.before)}</td>`}<td class="r num" data-label=${y}>${money(m.now)}</td>
        ${had && html`<td class="r num" data-label="Change">${m.before !== null ? html`<${Diff} now=${m.now} before=${m.before} />` : html`<span class="muted">${m.month >= over ? 'Not over yet' : `Not in the ${y - 1} file`}</span>`}</td>`}
        <td data-label="Biggest show">${m.biggest ?? '–'}</td></tr>`)}
        ${a && html`<tr class="sum"><th scope="row">${span(a.upTo) || 'Total'}</th><td class="r num" data-label=${y - 1}>${money(a.before.sales)}</td><td class="r num" data-label=${y}>${money(a.now.sales)}</td><td class="r num" data-label="Change"><${Diff} now=${a.now.sales} before=${a.before.sales} /></td><td class="empty"></td></tr>`}
        ${(!a || a.upTo < 12) && html`<tr class="sum"><th scope="row">${a ? 'So far' : 'Total'}</th>${had && html`<td class="empty"></td>`}<td class="r num" data-label=${y}>${money(s.sales)}</td>${had && html`<td class="empty"></td>`}<td class="empty"></td></tr>`}</tbody></table></div>
  </main>`;
};
