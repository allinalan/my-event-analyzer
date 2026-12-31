// One season's review: how it went, why, where it will land, what to look at, and its shape.
import { campaigns, closed, divsIn, fair, season } from '../numbers.js';
import { best, boothSplit, eachDivision, ended, gaps, guess, lookAt, phase, savedOn, stops, topShows, whatChanged } from '../review.js';
import { html, useState, Button, Change, Divisions, Keys, MONTHS, Pair, Split, Title, Years, count, day, divName, listed, money, pct, shaded, signed, span, today, whose, yearAt } from './parts.js';

export const LONG = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
export const about = (n) => money(Math.round(n / 1000) * 1000);
const percent = (n) => `${Math.round(n * 100)}%`;

/** The season in a sentence: { start, word, up, end, lead }. word is the part in color, null when there is nothing to compare. */
export function headline(state, year, on) {
  const s = season(state, year), a = s.against, is = phase(state, year, on), n = divsIn(state, year).length, together = n > 1 ? `All ${n} divisions together: ${money(s.sales)}.` : '';
  const p = a && pct(a.now.sales, a.before.sales), over = ended(state, year, on), saved = savedOn(state, year);
  if (!p) {
    const from = `from ${saved.length > 1 ? 'files' : 'a file'} saved ${day(saved.at(-1))}`, shape = is === 'done' ? 'The whole year, start to finish.' : over ? `That's ${from}, before the year was over.` : `So far, ${from}.`;
    const why = !divsIn(state, year - 1).length ? '' : a ? `Nothing sold in the same months of ${year - 1} to compare with.` : !closed(state, year) || !closed(state, year - 1) ? `No finished month to compare with ${year - 1} yet.` : `There are no months to compare with ${year - 1}.`;
    return { start: s.sales === 0 ? `Nothing sold in ${year}${over ? '' : ' yet'}` : over ? `You sold ${money(s.sales)} in ${year}` : `You've sold ${money(s.sales)} in ${year}`, word: null, up: true, end: '', lead: [together, shape, why].filter(Boolean).join(' ') };
  }
  const even = /^[+−]0\.0%$/.test(p), up = a.now.sales >= a.before.sales, done = is === 'done' && a.upTo === 12, months = span(a.upTo);
  const lead = together ? `${together} ${a.now.sales === s.sales && !months ? `${year - 1} was ${money(a.before.sales)}.` : `Compared${months ? `, ${months}` : ''}: ${money(a.now.sales)} against ${money(a.before.sales)}.`}`
    : done ? `${money(s.sales)} for the whole year. ${year - 1} was ${money(a.before.sales)}.` : `${money(a.now.sales)}${months ? ` ${a.upTo === 1 ? 'in' : 'from'} ${months}` : ''}, against ${money(a.before.sales)} in the same months.`;
  return { start: `${year} ${done ? 'finished' : 'is'} `, word: even ? 'even' : `${up ? 'up' : 'down'} ${p.slice(1)}`, up: even || up, end: ` ${even ? 'with' : 'on'} ${year - 1}`, lead };
}
export const Headline = ({ h }) => html`${h.start}${h.word && html`<span class=${h.up ? 'goes-up' : 'goes-down'}>${h.word}</span>`}${h.end}`;

export const Overview = ({ app }) => {
  const st = app.look(), y = yearAt(app), on = today(), s = season(st, y), a = s.against, whole = a && !span(a.upTo), is = phase(st, y, on), over = ended(st, y, on), h = headline(st, y, on), g = guess(st, y, on), changed = whatChanged(st, y);
  const Stat = ({ name, value, now, before }) => html`<div class="card"><div class="muted">${name}</div><div class="stat num">${value}</div>${a && html`<div class="small"><${Change} now=${now} before=${before} than=${a.year} /></div>`}</div>`;
  const cards = [a && changed.length > 0 && html`<${Changed} key="changed" parts=${changed} against=${a} />`, g ? html`<${Guess} key="guess" g=${g} year=${y} />` : is === 'done' && html`<${Finished} key="done" state=${st} year=${y} on=${on} />`, !divsIn(st, y - 1).length && html`<${Before} key="before" year=${y - 1} />`].filter(Boolean);
  return html`<main class="review">
    <${Divisions} app=${app} />
    <${Title} lead=${h.lead} end=${html`<div class="line"><a class="btn" href=${`#report/${y}`}>Print a season report</a><${Years} app=${app} year=${y} /></div>`}><${Headline} h=${h} /><//>
    <${Fresh} state=${st} year=${y} is=${is} /><${Fair} state=${st} year=${y} />
    ${st.divisions.length > 1 && html`<${Each} app=${app} state=${st} year=${y} total=${s} />`}
    <div class="stats">
      <div class="card wide"><div class="muted">${over ? 'Sales' : 'Sales so far'}</div><div class="total num">${money(s.sales)}</div>
        ${a && html`<div><${Change} now=${a.now.sales} before=${a.before.sales} /> <span class="muted">${!whole || a.now.sales !== s.sales ? `${span(a.upTo) || 'Compared'}: ${money(a.now.sales)}, was` : 'was'} ${money(a.before.sales)}</span></div>`}</div>
      <${Stat} name="Orders" value=${s.orders.toLocaleString('en-US')} now=${a?.now.orders} before=${a?.before.orders} />
      <${Stat} name="Average order" value=${s.average === null ? '–' : money(s.average)} now=${a?.now.average} before=${a?.before.average} />
      <${Stat} name="Events worked" value=${s.worked} now=${a?.now.worked} before=${a?.before.worked} />
    </div>
    ${cards.length > 0 && html`<div class="half">${cards}</div>`}
    <${Look} state=${st} year=${y} />
    <${Months} state=${st} year=${y} against=${a} />
    <div class="grid even"><${Booth} state=${st} year=${y} /><${Top} state=${st} year=${y} /><${Levels} season=${s} state=${st} year=${y} /></div>
  </main>`;
};

/** The year is over and a file isn't. */
const Fresh = ({ state, year, is }) => {
  if (is !== 'stale') return null;
  const at = stops(state, year), many = state.divisions.length > 1;
  return html`<div class="card warn split mid"><p class="strong">${at.length === 1 ? `Your ${many ? `${divName(state, at[0].id)} ` : ''}${year} file was saved ${day(at[0].saved)}, before the year was over. Add a fresh one to finish it.`
    : `These ${year} files were saved before the year was over: ${listed(at.map((d) => divName(state, d.id)))}. Add fresh ones to finish it.`}</p><a class="btn" href="#add">Add new file</a></div>`;
};

const CAMPAIGN = { 0: 'Jan to Apr', 4: 'May to Aug', 8: 'Sep to Dec' };
/** What the comparison leaves out, and why: divisions with only one of the years, files that go less far, and campaigns that look left out of a file. */
export const Fair = ({ state, year }) => {
  const f = fair(state, year), empty = divsIn(state, year - 1).length ? [...gaps(state, year), ...gaps(state, year - 1)].filter((g) => f.upTo.has(g.id)) : [], many = state.divisions.length > 1;
  const left = f.most ? f.left : [], short = f.short.filter((d) => !empty.some((g) => g.id === d.id)), name = (d) => divName(state, d.id), now = left.filter((d) => d.year === year - 1), old = left.filter((d) => d.year === year);
  if (!left.length && !short.length && !empty.length) return null;
  const its = (l) => (l.length === 1 ? 'Its' : 'Their'), none = (l, y) => `${listed(l.map(name))} ${l.length === 1 ? 'has' : 'have'} no ${y} file yet.`;
  return html`<div class="card soft">
    ${empty.map((g) => html`<p key=${`${g.id} ${g.year}`}><strong>Your ${many ? `${name(g)} ` : ''}${g.year} file has nothing from ${CAMPAIGN[g.from]}.</strong> ${f.upTo.get(g.id) ? `So the two years are compared for ${span(f.upTo.get(g.id))} only.` : 'So the two years can\'t be compared.'} If you did sell then, export the whole year and <a href="#add">add it again</a>.</p>`)}
    ${now.length > 0 && html`<p><strong>${none(now, year - 1)}</strong> ${its(now)} sales are in the total, but not in the comparison, so it stays fair. <a href="#add">Add ${now.length === 1 ? 'it' : 'them'}</a></p>`}
    ${old.length > 0 && html`<p><strong>${none(old, year)}</strong> ${its(old)} ${year - 1} sales are left out, so the comparison stays fair. <a href="#add">Add ${old.length === 1 ? 'it' : 'them'}</a></p>`}
    ${short.length > 0 && html`<p>${listed(short.map((d) => `${name(d)} is compared ${d.upTo ? `for ${span(d.upTo)} only` : 'from its first finished month on'}`))}. That's how far ${short.length === 1 ? 'its files go' : 'their files go'}.</p>`}
  </div>`;
};

const Each = ({ app, state, year, total }) => {
  const rows = eachDivision(state, year), most = Math.max(...rows.flatMap((r) => [r.sales, r.against?.before.sales ?? 0])), a = total.against;
  return html`<section class="card"><div class="split mid"><h2>Your divisions</h2><${Keys} now=${year} before=${a?.year} /></div>
    <div class="dvs">${rows.map((r) => html`<button type="button" class="dv" key=${r.id} onClick=${() => app.go(`season/${year}/${r.id}`)}><span><strong>${divName(state, r.id)}</strong><span class="muted small">${count(r.worked, 'event')}</span></span>
      <${Pair} now=${r.sales} before=${r.against?.before.sales ?? null} most=${most} /><strong class="num r">${money(r.sales)}</strong>
      <span class="r small">${r.against ? html`<${Change} now=${r.against.now.sales} before=${r.against.before.sales} />` : html`<span class="muted">${r.had ? 'Too early' : 'First season'}</span>`}</span><span class="chev" aria-hidden="true">›</span></button>`)}
      <div class="dv sum"><strong>All ${rows.length}</strong><span></span><strong class="num r">${money(total.sales)}</strong><span class="r small">${a && html`<${Change} now=${a.now.sales} before=${a.before.sales} />`}</span><span></span></div></div>
    <p class="muted small">Tap a division to see only that one, on every tab.</p></section>`;
};

const PARTS = {
  same: ['Same shows', (n) => `${n} worked both years`], fresh: ['New or back', (n) => count(n, 'show')], gone: ['Didn\'t come back', (n) => count(n, 'show')],
  moved: ['Moved to other dates', (n) => count(n, 'show')], other: [null, (n) => count(n, 'event')],
};
const KIND = { service: 'Service', realtor: 'realtor', mall: 'malls', other: 'other' }, kindsOf = (k) => { const s = listed(['service', 'realtor', 'mall', 'other'].filter((x) => k.includes(x)).map((x) => KIND[x])); return s[0].toUpperCase() + s.slice(1); };
export const Why = ({ parts }) => {
  const most = Math.max(...parts.map((p) => Math.abs(p.change)));
  return parts.map((p) => html`<div class="why" key=${p.id}><span><strong>${PARTS[p.id][0] ?? kindsOf(p.kinds)}</strong> <span class="muted small">${PARTS[p.id][1](p.count)}</span></span>
    <div class="div" aria-hidden="true"><i class=${p.change >= 0 ? 'p' : 'm'} style=${{ width: `${most ? (Math.abs(p.change) / most) * 48 : 0}%` }}></i></div><span class=${`amt num ${p.change >= 0 ? 'up' : 'down'}`}>${signed(p.change)}</span></div>`);
};
const Changed = ({ parts, against: a }) => html`<section class="card"><h2>What changed</h2><p class="muted small">Where the ${signed(a.now.sales - a.before.sales)} came from${span(a.upTo) && `, ${span(a.upTo)}`}</p><${Why} parts=${parts} /></section>`;

const Guess = ({ g, year }) => html`<section class="card guess"><span class="pill">A guess, not real sales yet</span><div class="big-number num">${about(g.mid)}</div><p>is where ${year} should finish.</p>
  <div class="range" aria-hidden="true"><i style=${{ width: `${Math.min(1, g.sold / g.mid) * 100}%` }}></i></div><div class="split small"><span>${money(g.sold)} so far</span><span>${percent(g.sold / g.mid)} of the way</span></div>
  <p class="muted small">${about(g.low) !== about(g.high) && `Could land from ${about(g.low)} to ${about(g.high)}. `}It goes by how much of the year was done by ${g.upTo ? `the end of ${LONG[g.upTo - 1]}` : 'now'} in ${listed(g.seasons.map(String))}.</p></section>`;

const Finished = ({ state, year, on }) => {
  const b = best(state, year), next = divsIn(state, year + 1).length > 0, saved = savedOn(state, year)[0], late = saved < `${year + 1}-01-10` && on < `${year + 1}-02-01`;
  const Line = ({ name, what, sales }) => html`<div class="pair"><span class="muted">${name}</span><span class="r">${what} <strong class="num">${money(sales)}</strong></span></div>`;
  return html`<section class="card"><h2>${year} is finished</h2><p class="muted small">${next ? 'The whole year' : `Your number to beat in ${year + 1}`}</p><div class="big-number num">${money(season(state, year).sales)}</div>
    <div class="gap-top"><${Line} name="Best month" what=${LONG[b.month.month]} sales=${b.month.sales} /><${Line} name="Best campaign" what=${b.campaign.name} sales=${b.campaign.sales} />${b.show && html`<${Line} name="Best show" what=${[b.show.name, whose(state, b.show.key)].filter(Boolean).join(', ')} sales=${b.show.now} />`}</div>
    ${late && html`<p class="muted small">Late orders can still come in. Add a fresh file in January.</p>`}</section>`;
};

const Before = ({ year }) => html`<section class="card dashed"><h2>Want to see what changed?</h2><p>Add your ${year} file. Then this page shows which shows grew, which shrank, and which didn't come back.</p><a class="btn" href="#add">Add my ${year} file</a></section>`;

/** Four things worth a second look. A part with nothing in it isn't there. */
const Look = ({ state, year }) => {
  const l = lookAt(state, year), said = (r) => (r.than ? `${span(r.than.upTo)}: ${money(r.than.now)}, was ${money(r.than.before)}` : r.series.map(money).join(' → '));
  const parts = [
    ['bad', 'Shrank two years in a row', l.shrank, said], ['bad', 'Biggest one that didn\'t come back', l.gone, (r) => `${money(r.than ? r.than.before : r.before)} in ${year - 1}`],
    ['good', 'Best new show', l.fresh, (r) => `${money(r.now)} in ${year}`], ['bad', 'Didn\'t pay for the booth', l.lost, (r) => `${money(r.amount)} after booth cost`],
  ].filter(([, , list]) => list.length);
  return parts.length > 0 && html`<section class="card"><h2>What to look at</h2><div class="look">${parts.map(([kind, name, list, say]) => html`<${Worth} key=${name} ...${{ kind, name, list, say, state, year }} />`)}</div></section>`;
};
const Worth = ({ kind, name, list, say, state, year }) => {
  const [open, setOpen] = useState(false), at = (r) => `#shows/${year}/${encodeURIComponent(r.key)}`;
  return html`<div class=${kind}><div class="muted small">${name}</div><a class="name" href=${at(list[0])}>${list[0].name}</a>${whose(state, list[0].key) && html`<div class="muted small">${whose(state, list[0].key)}</div>`}<div class="small num">${say(list[0])}</div>
    ${open && list.slice(1).map((r) => html`<div class="more" key=${r.key}><a class="name" href=${at(r)}>${r.name}</a><div class="small num">${say(r)}</div></div>`)}
    ${list.length > 1 && !open && html`<${Button} kind="link" aria-label=${`See all ${list.length}: ${name}`} onClick=${() => setOpen(true)}>See all ${list.length}<//>`}</div>`;
};

/** A round top for the scale, in four steps. */
function top(most) {
  const raw = Math.max(most, 4) / 4, ten = 10 ** Math.floor(Math.log10(raw));
  return 4 * ten * [1, 2, 2.5, 5, 10].find((n) => n * ten >= raw);
}
const short = (n) => (n >= 1000 ? `$${+(n / 1000).toFixed(1)}K` : `$${+n.toFixed(1)}`);

export const Lighter = ({ year }) => html`<p class="muted small">The lighter part has no ${year} to compare with.</p>`;
/** Last season's bar is only the divisions and months that can be compared; the readout says both sides of that. */
export const Months = ({ state, year, against, still }) => {
  const [on, setOn] = useState(null), { months } = campaigns(state, year), over = ended(state, year, today()) ? 12 : closed(state, year), max = top(Math.max(...months.flatMap((m) => [m.now, m.before ?? 0])));
  const say = (m) => `${MONTHS[m.month]}: ${money(m.now)}${m.before !== null ? (m.same === m.now ? `, was ${money(m.before)}` : `. Compared: ${money(m.same)}, was ${money(m.before)}`) : m.month >= over ? ' so far' : ''}`;
  const bar = (v, kind, more) => html`<i class=${kind} style=${{ height: `${(Math.max(0, v) / max) * 100}%`, ...more }}></i>`, part = months.some((m) => m.same !== null && m.same < m.now), letter = (i) => html`<span class="letter"><span>${MONTHS[i][0]}</span><span>${MONTHS[i].slice(1)}</span></span>`;
  const bars = (m) => html`<span class="bars">${m.before !== null && bar(m.before, 'was')}${bar(m.now, 'now', shaded(m.now, m.same, 'to top'))}</span>`;
  const plot = html`<div class="plot"><div class="scale" aria-hidden="true">${[4, 3, 2, 1, 0].map((i) => html`<span key=${i}>${short((max / 4) * i)}</span>`)}</div>
    <div class="months">${months.map((m, i) => (still ? html`<div class="month" key=${i}>${bars(m)}${letter(i)}</div>` : html`<button type="button" key=${i} class=${on === i ? 'month on' : 'month'} aria-label=${say(m)} onMouseEnter=${() => setOn(i)} onFocus=${() => setOn(i)} onClick=${() => setOn(i)}>${bars(m)}${letter(i)}</button>`))}</div></div>`;
  if (still) return html`${plot}${part && html`<${Lighter} year=${year - 1} />`}`;
  return html`<section class="card stack">
    <div class="split mid"><h2>Sales by month</h2><div class="readout" aria-live="polite">${on === null ? 'Tap a month to see it' : say(months[on])}</div><${Keys} now=${year} before=${against?.year} /></div>
    ${plot}${part && html`<${Lighter} year=${year - 1} />`}<a class="link" href=${`#campaigns/${year}`}>See the shows in each month</a>
  </section>`;
};

const Booth = ({ state, year }) => {
  const b = boothSplit(state, year); if (!b) return null;
  return html`<section class="card"><h2>At the booth or after?</h2><div class="big2">${percent(b.share)}</div><p class="muted">sold at the booth</p><${Split} share=${b.share} />
    <div class="keyline"><span><i></i>Booth ${money(b.booth)}</span><span><i class="lt"></i>After ${money(b.after)}</span></div>
    ${b.was && html`<p class="muted small gap-top">After the booth${span(b.was.upTo) && `, ${span(b.was.upTo)}`}: ${percent(1 - b.was.now)}. In ${year - 1} it was ${percent(1 - b.was.before)}.</p>`}</section>`;
};
const Top = ({ state, year }) => {
  const t = topShows(state, year), [open, setOpen] = useState(false); if (!t) return null;
  return html`<section class="card"><h2>Your top 10 shows</h2><div class="big2">${percent(t.share)}</div><p class="muted">of all your sales</p><${Split} share=${t.share} kind="rest" />
    ${t.shows.slice(0, open ? 10 : 3).map((r, i) => html`<div class="pair small" key=${r.key}><span>${i + 1}. ${r.name}${whose(state, r.key) && html` <span class="muted">${whose(state, r.key)}</span>`}</span><strong class="num">${money(r.now)}</strong></div>`)}
    ${!open && html`<${Button} kind="link" onClick=${() => setOpen(true)}>See all 10<//>`}</section>`;
};
const Levels = ({ season: s, state, year }) => {
  const a = s.against, part = a && (span(a.upTo) || (a.now.sales !== s.sales && 'the divisions with both years'));
  return html`<section class="card"><div class="split mid"><h2>Sales by level</h2><${Keys} now=${year} before=${a?.year} /></div><${LevelBars} lines=${s.byLevel} />${part && html`<p class="muted small">Bars and changes are for ${part}.</p>`}</section>`;
};
/** Each level's sales, with a bar for the part that can be compared. */
export const LevelBars = ({ lines }) => {
  const most = Math.max(...lines.flatMap((l) => [l.now ?? l.sales, l.before ?? 0]));
  return lines.map((l) => html`<div class="lv" key=${l.id}><div class="split"><span>${l.label} <span class="muted small">${count(l.count, 'event')}</span></span><span><strong class="num">${money(l.sales)}</strong> <span class="small"><${Change} now=${l.now} before=${l.before} /></span></span></div><${Pair} now=${l.now ?? l.sales} before=${l.before} most=${most} /></div>`);
};
