// One season's review: the total, the months, what moved, what lost money, and each level.
import { campaigns, finished, lost, movers, overdue, season } from '../numbers.js';
import { setRate } from '../state.js';
import { html, useState, Change, Few, Keys, MONTHS, Title, Years, count, money, signed, span, today, yearAt } from './parts.js';

export const Overview = ({ app }) => {
  const st = app.state, y = yearAt(app), s = season(st, y), a = s.against, m = movers(st, y), whole = a && span(a.upTo);
  const lead = a ? `Compared with ${a.year}${whole && `, ${whole}`}` : st.seasons[y - 1] ? `No finished month to compare with ${y - 1} yet.` : 'Your first season here, so there is nothing to compare it with yet.';
  const Stat = ({ name, value, now, before }) => html`<div class="card"><div class="muted">${name}</div><div class="stat num">${value}</div>${a && html`<div class="small"><${Change} now=${now} before=${before} than=${a.year} /></div>`}</div>`;
  return html`<main>
    <${Title} lead=${lead} end=${html`<${Years} app=${app} year=${y} />`}>${y} season<//>
    ${overdue(st, y, today()) && html`<div class="card warn split mid"><p class="strong">Add a fresh ${y} file to finish it.</p><a class="btn" href="#add">Add new file</a></div>`}
    <div class="stats">
      <div class="card wide"><div class="muted">Sales</div><div class="total num">${money(s.sales)}</div>
        ${a && html`<div><${Change} now=${a.now.sales} before=${a.before.sales} /> <span class="muted">${whole ? `${whole}: ${money(a.now.sales)}, was` : 'from'} ${money(a.before.sales)}</span></div>`}</div>
      <${Stat} name="Orders" value=${s.orders.toLocaleString('en-US')} now=${a?.now.orders} before=${a?.before.orders} />
      <${Stat} name="Average order" value=${s.average === null ? '–' : money(s.average)} now=${a?.now.average} before=${a?.before.average} />
      <${Stat} name="Events worked" value=${s.worked} now=${a?.now.worked} before=${a?.before.worked} />
    </div>
    <${Months} state=${st} year=${y} against=${a} />
    <div class="grid">
      ${a && html`<section class="card"><h2>Biggest movers</h2>${[...m.up, ...m.down].map((r) => html`<div class="pair" key=${r.key}><span>${r.name}</span><span class=${r.change > 0 ? 'up' : 'down'}>${signed(r.change)}</span></div>`)}
        ${!m.up.length && !m.down.length && html`<div class="pair muted">Nothing moved</div>`}<a class="link" href=${`#shows/${y}`}>See every show</a></section>`}
      <${Lost} app=${app} year=${y} />
      <section class="card"><h2>Sales by level</h2>${s.byLevel.map((l) => html`<div class="pair" key=${l.id}><span>${l.label} <span class="muted small">${count(l.count, 'event')}</span></span><strong class="num">${money(l.sales)}</strong></div>`)}</section>
    </div>
  </main>`;
};

/** A round top for the scale, in four steps. */
function top(most) {
  const raw = Math.max(most, 4) / 4, ten = 10 ** Math.floor(Math.log10(raw));
  return 4 * ten * [1, 2, 2.5, 5, 10].find((n) => n * ten >= raw);
}
const short = (n) => (n >= 1000 ? `$${+(n / 1000).toFixed(1)}K` : `$${+n.toFixed(1)}`);

const Months = ({ state, year, against }) => {
  const [on, setOn] = useState(null), { months } = campaigns(state, year), over = finished(state, year), max = top(Math.max(...months.flatMap((m) => [m.now, m.before ?? 0])));
  const say = (m) => `${MONTHS[m.month]}: ${money(m.now)}${m.before !== null ? `, was ${money(m.before)}` : m.month >= over ? ' so far' : ''}`;
  const bar = (v, kind) => html`<i class=${kind} style=${{ height: `${(Math.max(0, v) / max) * 100}%` }}></i>`;
  return html`<section class="card stack">
    <div class="split mid"><h2>Sales by month</h2><div class="readout" aria-live="polite">${on === null ? 'Tap a month to see it' : say(months[on])}</div><${Keys} now=${year} before=${against?.year} /></div>
    <div class="plot"><div class="scale" aria-hidden="true">${[4, 3, 2, 1, 0].map((i) => html`<span key=${i}>${short((max / 4) * i)}</span>`)}</div>
      <div class="months">${months.map((m, i) => html`<button type="button" key=${i} class=${on === i ? 'month on' : 'month'} aria-label=${say(m)} onMouseEnter=${() => setOn(i)} onFocus=${() => setOn(i)} onClick=${() => setOn(i)}>
        <span class="bars">${m.before !== null && bar(m.before, 'was')}${bar(m.now, 'now')}</span><span class="letter"><span>${MONTHS[i][0]}</span><span>${MONTHS[i].slice(1)}</span></span></button>`)}</div></div>
    <a class="link" href=${`#campaigns/${year}`}>See the months as a list</a>
  </section>`;
};

const Lost = ({ app, year }) => {
  const l = lost(app.state, year), costs = html`<a class="link" href=${`#shows/${year}`}>${l.shows.length || app.state.costs[year] ? 'Edit booth costs' : 'Type in booth costs'}</a>`, any = Object.keys(app.state.costs[year] || {}).length > 0;
  const keep = (e) => { const n = Number(e.target.value.replace('%', '').trim()); if (e.target.value.trim() !== '' && Number.isFinite(n) && n !== app.state.rate) app.change((s) => setRate(s, n)); e.target.value = app.state.rate; };
  return html`<section class=${l.shows.length ? 'card warn' : 'card'}>
    <h2>${!any ? 'Which shows lost money?' : l.shows.length ? `${count(l.shows.length, 'show')} lost money` : 'No show lost money'}</h2>
    ${any && html`<label class="pair rate"><span>What reps keep of each sale, before booth cost</span><span class="mark"><input type="text" inputmode="decimal" class="field" value=${app.state.rate} onChange=${keep} onKeyDown=${(e) => { if (e.key === 'Enter') e.target.blur(); }} />%</span></label>
      <${Few} all=${l.shows} first=${6} draw=${(r) => html`<div class="pair" key=${r.key}><span>${r.name}</span><span class="down">${money(r.amount)}</span></div>`} />`}
    <p class="muted small">${!any ? 'Type in what each booth cost, and the ones that didn\'t pay for it show up here.' : l.noCost ? `${count(l.noCost, 'show')} ${l.noCost === 1 ? 'has' : 'have'} no booth cost yet.` : 'Every show has a booth cost.'}</p>${costs}
  </section>`;
};
