// One season on one sheet of paper, for the browser's own print.
import { byEvent, campaigns, season, tiers } from '../numbers.js';
import { eachDivision, ended, guess, lookAt, topShows, whatChanged } from '../review.js';
import { html, useLayoutEffect, useRef, Brand, Button, Change, Keys, NUMBERS, Scope, Title, day, divName, industrySay, listed, money, today, whose, written, yearAt } from './parts.js';
import { Headline, Months, Why, about, headline } from './overview.js';
import { partOf } from './campaigns.js';

const BY = ['worked', 'sales', 'each', 'orders', 'average'];
const MOST = 7; // more divisions than this go on the page as one line, so it stays one page
/** The sheet is as wide as real paper. On a smaller screen it is shown smaller, whole; print puts it back. */
const useFit = () => {
  const desk = useRef();
  useLayoutEffect(() => {
    const fit = () => { const d = desk.current, pad = getComputedStyle(d); d.firstElementChild.style.zoom = Math.min(1, (d.clientWidth - parseFloat(pad.paddingLeft) - parseFloat(pad.paddingRight)) / 816); };
    fit(); addEventListener('resize', fit); return () => removeEventListener('resize', fit);
  }, []);
  return desk;
};
export const Report = ({ app }) => {
  const desk = useFit();
  const st = app.look(), y = yearAt(app), on = today(), s = season(st, y), a = s.against, h = headline(st, y, on), g = guess(st, y, on), three = campaigns(st, y).campaigns, changed = whatChanged(st, y), l = lookAt(st, y);
  const many = st.divisions.length > 1, divs = many ? eachDivision(st, y) : [], rest = divs.slice(MOST), only = app.state.divisions.length > 1 && !many ? divName(app.state, app.div) : '';
  const name = (r) => [r.name, whose(st, r.key)].filter(Boolean).join(', '), firsts = (list) => (list.length > 2 || many ? name(list[0]) + (list.length > 1 ? ` and ${list.length - 1} more` : '') : listed(list.map(name)));
  const look = [['Shrank two years in a row', l.shrank], ['Didn\'t come back', l.gone], ['Best new show', l.fresh.slice(0, 1)], ['Didn\'t pay for the booth', l.lost]].filter(([, list]) => list.length);
  const Stat = ({ name: n, value, now, before }) => html`<div><span class="muted">${n}</span><strong class="num">${value}</strong>${a && html`<${Change} now=${now} before=${before} than=${a.year} />`}</div>`;
  const best = (topShows(st, y)?.shows ?? byEvent(st, y).filter((r) => r.dates)).slice(0, many ? 4 : 5), own = tiers(st, y).filter((r) => r.kind === 'tier' && r.all.worked);
  return html`<main class="printing">
    <div class="no-print stack"><${Scope} app=${app} /><${Title} lead="One page, ready for paper or a PDF." end=${html`<${Button} kind="primary" onClick=${() => window.print()}>Print it<//>`}>Season report<//></div>
    <div class="desk" ref=${desk}><article class=${many ? 'paper tight' : 'paper'}>
      <div class="split mid"><span class="brand"><${Brand} /></span>${only && html`<strong>${only}</strong>`}<span class="muted">Season report, ${day(on)}, ${on.slice(0, 4)}</span></div>
      <div><p class="paper-head"><${Headline} h=${h} /></p><p class="muted">${h.lead}${g && ` On pace for about ${about(g.mid)}, which is a guess.`}${` ${industrySay(app, y)}`.trimEnd()}</p></div>
      <div class="st"><${Stat} name=${ended(st, y, on) ? 'Sales' : 'Sales so far'} value=${money(s.sales)} now=${a?.now.sales} before=${a?.before.sales} />${['worked', 'each', 'orders', 'average'].map((id) => html`<${Stat} key=${id} name=${NUMBERS[id][0]} value=${written(id, s)} now=${a?.now[id]} before=${a?.before[id]} />`)}</div>
      ${own.length > 0 && html`<div><h2>By tier</h2><table class="by"><thead><tr><th scope="col"><span class="sr">Tier</span></th>${BY.map((id) => html`<th scope="col" key=${id}>${NUMBERS[id][0]}</th>`)}</tr></thead>
        <tbody>${own.map((r) => html`<tr key=${r.id}><th scope="row">${r.label}</th>${BY.map((id) => html`<td key=${id} class="num">${written(id, r.all)}${id === 'sales' && r.before && html` <${Change} now=${r.now.sales} before=${r.before.sales} />`}</td>`)}</tr>`)}</tbody></table></div>`}
      <div><div class="split mid"><h2>Sales by month</h2><${Keys} now=${y} before=${a?.year} /></div><${Months} state=${st} year=${y} against=${a} still /></div>
      <div class="flow">
        ${many && html`<div><h2>Divisions</h2>${divs.slice(0, MOST).map((d) => html`<div class="pair" key=${d.id}><span>${divName(st, d.id)}</span><span class="r"><strong class="num">${money(d.sales)}</strong> <${Change} now=${d.against?.now.sales} before=${d.against?.before.sales} /></span></div>`)}${rest.length > 0 && html`<div class="pair"><span>${rest.length} more</span><strong class="num">${money(rest.reduce((t, d) => t + d.sales, 0))}</strong></div>`}</div>`}
        ${changed.length > 0 && html`<div><h2>What changed</h2><${Why} parts=${changed} /></div>`}
        <div><h2>Campaigns</h2>${three.map((c) => html`<div class="pair" key=${c.name}><span>${c.name}${partOf(c) && html` <span class="muted">${c.now === c.sales ? '' : 'compared '}${partOf(c)}</span>`}</span><span class="r"><strong class="num">${money(c.sales)}</strong> <${Change} now=${c.now} before=${c.before} /></span></div>`)}</div>
        ${best.length > 0 && html`<div><h2>Top shows</h2>${best.map((r, i) => html`<div class="pair" key=${r.key}><span>${i + 1}. ${name(r)}</span><strong class="num">${money(r.now)}</strong></div>`)}</div>`}
        ${look.length > 0 && html`<div><h2>What to look at</h2>${look.map(([what, list]) => html`<div class="pair" key=${what}><span class="muted">${what}</span><span class="r">${firsts(list)}</span></div>`)}</div>`}
      </div>
      <p class="muted last">A free gift from Alan Hernandez. Not made by Vector Marketing or CUTCO.</p>
    </article></div>
  </main>`;
};
