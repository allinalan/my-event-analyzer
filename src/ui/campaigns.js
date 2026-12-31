// The three campaigns and the twelve months, next to last year. Tap one to see what was in it.
import { campaigns, closed, divsIn, season } from '../numbers.js';
import { campaignSeasons, ended, within } from '../review.js';
import { html, useState, Badge, Change, Divisions, Few, Keys, MONTHS, OneBar, Pair, Title, Years, money, signed, span, today, whose, yearAt } from './parts.js';
import { Fair, LevelBars, Lighter } from './overview.js';

/** "Sep to Nov" while the campaign's last months aren't over, "" when they are. */
export const partOf = (c) => { if (!c.upTo || c.upTo % 4 === 0) return ''; const first = c.span.slice(0, 3), last = MONTHS[c.upTo - 1]; return first === last ? first : `${first} to ${last}`; };
const Diff = ({ now, before }) => { const d = Math.round(now - before); return d === 0 ? html`<span class="muted">Same</span>` : html`<span class=${d >= 0 ? 'up' : 'down'}>${d >= 0 ? '▲' : '▼'} ${signed(d)}</span>`; };

export const Campaigns = ({ app }) => {
  const st = app.look(), y = yearAt(app), { campaigns: three, months } = campaigns(st, y), s = season(st, y), a = s.against, over = closed(st, y), end = ended(st, y, today()), had = divsIn(st, y - 1).length > 0, bars = campaignSeasons(st, y);
  // opens on the newest campaign with anything in it
  const [open, setOpen] = useState(() => Math.max(0, three.findLastIndex((c) => c.sales !== 0))), [month, setMonth] = useState(null), most = Math.max(...months.flatMap((m) => [m.now, m.before ?? 0]));
  return html`<main>
    <${Divisions} app=${app} />
    <${Title} lead="Tap a campaign or a month to open it." end=${html`<div class="line"><a class="btn" href=${`#report/${y}`}>Print a season report</a><${Years} app=${app} year=${y} /></div>`}>Campaigns and months<//>
    <${Fair} state=${st} year=${y} />
    <div class="three camps">${three.flatMap((c, i) => {
      const top = Math.max(...bars[i].map((b) => b.sales)), running = !end && over < i * 4 + 4;
      return [html`<button type="button" key=${c.name} class=${open === i ? 'card camp on' : 'card camp'} aria-expanded=${open === i ? 'true' : 'false'} onClick=${() => setOpen(i)}>
        <span class="split mid"><strong class="h2">${c.name}</strong>${running && c.sales ? html`<span class="live">In progress</span>` : html`<span class="muted small">${c.span}</span>`}</span><span class="stat num">${c.sales || !running ? money(c.sales) : 'Not yet'}</span>
        ${c.before !== null && html`<span><${Change} now=${c.now} before=${c.before} /> <span class="muted small">${partOf(c) ? `${partOf(c)}, both years` : `on ${y - 1}`}${c.now !== c.sales && !partOf(c) ? ', divisions with both years' : ''}</span></span>`}
        ${bars[i].length > 1 && html`<span class="yrs">${bars[i].map((b) => html`<span class="yr" key=${b.year}><span class="muted">${b.year}</span><${OneBar} value=${b.sales} most=${top} was=${b.year !== y} /><span class="r num">${money(b.sales)}</span></span>`)}</span>`}</button>`,
      open === i && html`<${Inside} key="inside" state=${st} year=${y} c=${c} from=${i * 4} against=${a} />`];
    })}</div>
    <section class="card flush"><div class="split mid pad"><h2>Month by month</h2><${Keys} now=${y} before=${a?.year} /></div>
      ${months.map((m) => html`<div key=${m.month}><button type="button" class=${month === m.month ? 'mrow on' : 'mrow'} aria-expanded=${month === m.month ? 'true' : 'false'} onClick=${() => setMonth(month === m.month ? null : m.month)}><strong>${MONTHS[m.month]}</strong><${Pair} now=${m.now} same=${m.same} before=${m.before} most=${most} />
        <strong class="num r">${m.now || m.month < over ? money(m.now) : '–'}</strong><span class="r chg small">${m.before !== null ? html`<${Diff} now=${m.same} before=${m.before} />` : had && html`<span class="muted">${m.month >= over ? (end ? 'File stops early' : 'Not over yet') : 'Can\'t compare'}</span>`}</span><span class="chev" aria-hidden="true">${month === m.month ? '▾' : '›'}</span></button>
        ${month === m.month && html`<div class="mopen"><${Shows} state=${st} year=${y} w=${within(st, y, m.month, m.month + 1)} /></div>`}</div>`)}
      ${a && html`<div class="mrow sum"><strong>${span(a.upTo) || (a.now.sales === s.sales ? 'Total' : 'With both years')}</strong><span></span><strong class="num r">${money(a.now.sales)}</strong><span class="r chg small"><${Diff} now=${a.now.sales} before=${a.before.sales} /></span><span></span></div>`}
      ${(!a || a.now.sales !== s.sales) && html`<div class="mrow sum"><strong>${over === 12 ? 'Total' : end ? 'In your file' : 'So far'}</strong><span></span><strong class="num r">${money(s.sales)}</strong><span></span><span></span></div>`}${months.some((m) => m.same !== null && m.same < m.now) && html`<div class="pad"><${Lighter} year=${y - 1} /></div>`}</section>
  </main>`;
};

const Inside = ({ state, year, c, from, against }) => {
  const w = within(state, year, from, from + 4);
  return html`<section class="card inside"><div class="split mid"><h2>Inside ${c.name}</h2><${Keys} now=${year} before=${c.before !== null ? against?.year : null} /></div>
    ${!w.shows.length && !w.groups.length ? html`<p class="muted none">Nothing sold in it${ended(state, year, today()) ? '' : ' yet'}.</p>` : html`<div class="two"><div><h3 class="muted">By level</h3><${LevelBars} lines=${w.byLevel} />${c.now !== null && c.now !== c.sales || partOf(c) ? html`<p class="muted small">Bars and changes are for ${partOf(c) || 'the divisions with both years'}.</p>` : null}</div><div><h3 class="muted">Top shows</h3><${Shows} state=${state} year=${year} w=${w} first=${5} months /></div></div>`}</section>`;
};

const NEW = { new: 'New', back: 'Back' };
const Shows = ({ state, year, w, first = 12, months }) => html`<${Few} all=${w.shows} first=${first} draw=${(r) => html`<div class="pair" key=${r.key}><span><a href=${`#shows/${year}/${encodeURIComponent(r.key)}`}>${r.name}</a> ${months ? html`<span class="muted small">${MONTHS[r.month]}</span>` : html`<${Badge} state=${state} level=${r.level} />`}${whose(state, r.key) && html` <span class="muted small">${whose(state, r.key)}</span>`}</span>
    <span class="r"><strong class="num">${money(r.sales)}</strong> <span class="small">${r.before && r.can ? html`<${Change} now=${r.now} before=${r.before} />` : NEW[r.status] && html`<span class="muted">${NEW[r.status]}</span>`}</span></span></div>`} />
  ${w.groups.map((g) => html`<div class="pair muted" key=${g.id}><span>${g.label}</span><span class="num">${money(g.sales)}</span></div>`)}${!w.shows.length && !w.groups.length && html`<p class="muted none">Nothing sold this month.</p>`}`;
