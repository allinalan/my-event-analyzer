// One season on one sheet of paper, for the browser's own print.
import { byEvent, campaigns, industryIn, season } from '../numbers.js';
import { eachDivision, ended, guess, lookAt, topShows, whatChanged } from '../review.js';
import { html, Button, Change, Divisions, Keys, Title, Years, day, divName, listed, money, today, whose, yearAt } from './parts.js';
import { Headline, Months, Why, about, headline } from './overview.js';
import { partOf } from './campaigns.js';

const MOST = 7; // more divisions than this go on the page as one line, so it stays one page
export const Report = ({ app }) => {
  const st = app.look(), y = yearAt(app), on = today(), s = season(st, y), a = s.against, h = headline(st, y, on), g = guess(st, y, on), three = campaigns(st, y).campaigns, changed = whatChanged(st, y), l = lookAt(st, y);
  const many = st.divisions.length > 1, divs = many ? eachDivision(st, y) : [], rest = divs.slice(MOST), only = app.state.divisions.length > 1 && !many ? divName(app.state, app.div) : '';
  const name = (r) => [r.name, whose(st, r.key)].filter(Boolean).join(', '), firsts = (list) => (list.length > 2 || many ? name(list[0]) + (list.length > 1 ? ` and ${list.length - 1} more` : '') : listed(list.map(name)));
  const look = [['Shrank two years in a row', l.shrank], ['Didn\'t come back', l.gone], ['Best new show', l.fresh.slice(0, 1)], ['Didn\'t pay for the booth', l.lost]].filter(([, list]) => list.length);
  const Stat = ({ name: n, value, now, before }) => html`<div><span class="muted">${n}</span><strong class="num">${value}</strong>${a && html`<${Change} now=${now} before=${before} than=${a.year} />`}</div>`;
  const best = (topShows(st, y)?.shows ?? byEvent(st, y).filter((r) => r.dates)).slice(0, many ? 4 : 6);
  return html`<main class="printing">
    <div class="no-print stack"><${Divisions} app=${app} /><${Title} lead="One page, ready for paper or a PDF." end=${html`<div class="line"><${Years} app=${app} year=${y} /><${Button} kind="primary" onClick=${() => window.print()}>Print it<//></div>`}>Season report<//></div>
    <div class="desk"><article class=${many ? 'paper tight' : 'paper'}>
      <div class="split mid"><strong>Event Analyzer${only && `, ${only}`}</strong><span class="muted">Season report, ${day(on)}, ${on.slice(0, 4)}</span></div>
      <div><p class="paper-head"><${Headline} h=${h} /></p><p class="muted">${h.lead}${g && ` On pace for about ${about(g.mid)}, which is a guess.`}${!app.state.industry && industryIn(app.state) && ' Industry events are left out.'}</p></div>
      <div class="st"><${Stat} name=${ended(st, y, on) ? 'Sales' : 'Sales so far'} value=${money(s.sales)} now=${a?.now.sales} before=${a?.before.sales} /><${Stat} name="Orders" value=${s.orders.toLocaleString('en-US')} now=${a?.now.orders} before=${a?.before.orders} />
        <${Stat} name="Average order" value=${s.average === null ? '–' : money(s.average)} now=${a?.now.average} before=${a?.before.average} /><${Stat} name="Events worked" value=${s.worked} now=${a?.now.worked} before=${a?.before.worked} /></div>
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
