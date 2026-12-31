// Every show next to the same show last year. Tap one for its story: every season, its booth cost, and joining one that was renamed.
import { useLayoutEffect } from '../../vendor/preact-htm.js';
import { byEvent, divsIn, groups } from '../numbers.js';
import { alike } from '../names.js';
import { ended, industry, industryElsewhere, story } from '../review.js';
import { alsoCalled } from '../shows.js';
import { joinShows, setCost, setCounted, setRate, unjoin } from '../state.js';
import { html, useEffect, useRef, useState, Badge, Button, Change, Divisions, Few, MONTHS, Split, Title, Typed, Years, count, day, listed, money, signed, span, today, whose, yearAt } from './parts.js';

const TABS = [['grew', 'Grew'], ['shrank', 'Shrank'], ['new', 'New'], ['back', 'Back'], ['gone', 'Didn\'t return']];
const SAY = { new: 'New', back: 'Back after a year off', gone: 'Didn\'t return', early: 'Can\'t compare yet' };
const SORTS = [['most', 'Most sales', (a, b) => b.now - a.now || b.before - a.before], ['up', 'Biggest gain', (a, b) => (b.change ?? -Infinity) - (a.change ?? -Infinity)], ['down', 'Biggest drop', (a, b) => (a.change ?? Infinity) - (b.change ?? Infinity)],
  ['month', 'Month', (a, b) => a.month - b.month], ['name', 'Name', (a, b) => a.name.localeCompare(b.name)]];
const FIRST = 15;
/** The show in the address, or null when that part isn't one. */
const keyIn = (part) => { try { return part ? decodeURIComponent(part) : null; } catch { return null; } };

/** A new name this year and an old one that didn't return can be the same show, renamed. Only inside one division. */
function renamed(rows, r) {
  const fresh = r.status === 'new' || r.status === 'back', want = fresh ? ['gone', 'later'] : r.status === 'gone' ? ['new', 'back'] : [];
  const pairs = rows.filter((x) => x.div === r.div && want.includes(x.status)).sort((a, b) => Math.abs(a.month - r.month) - Math.abs(b.month - r.month) || (a.name < b.name ? -1 : 1));
  const maybe = pairs.map((x) => ({ ...x, a: alike(x.name, r.name) })).filter((x) => x.a >= 0.6 && Math.abs(x.month - r.month) < 2).sort((a, b) => b.a - a.a)[0];
  return { fresh, pairs, maybe };
}

export const ByEvent = ({ app }) => {
  const [wantTab, setTab] = useState('all'), [wantLevel, setLevel] = useState('all'), [wantSort, setSort] = useState('most'), [find, setFind] = useState(''), [open, setOpen] = useState(false);
  const st = app.look(), y = yearAt(app), rows = byEvent(st, y), compared = divsIn(st, y - 1).length > 0, q = find.trim().toLowerCase(), all = app.whole(), trade = industry(all, y), others = industryElsewhere(all, y), hasTrade = trade.length > 0 || (st.industry === 'some' && others.length > 0), sums = groups(st, y), other = sums.filter((g) => g.id !== 'industry' || !hasTrade), card = useRef(null);
  const levels = [...st.levels, ...(rows.some((r) => r.level === null) ? [{ id: null, name: 'Not sorted yet' }] : [])];
  // a pick that isn't on offer here, after a tap on another division or season, doesn't count
  const sorts = SORTS.filter(([id]) => compared || (id !== 'up' && id !== 'down')), tab = compared ? wantTab : 'all', level = levels.some((l) => l.id === wantLevel) ? wantLevel : 'all', sort = sorts.some(([id]) => id === wantSort) ? wantSort : 'most';
  const say = (status) => (status === 'later' ? (ended(st, y, today()) ? 'Not in your file' : 'Not yet this year') : SAY[status]);
  const found = rows.filter((r) => (tab === 'all' || r.status === tab) && (level === 'all' || r.level === level) && (!q || [r.name, ...alsoCalled(st, r.key, r.name).map((a) => a.name)].some((n) => n.toLowerCase().includes(q)))).sort(SORTS.find(([id]) => id === sort)[2]);
  const shown = open ? found : found.slice(0, FIRST), asked = keyIn(app.at[2]), picked = rows.find((r) => r.key === asked) ?? null, on = picked ?? shown[0] ?? null;
  const less = (set) => (v) => { set(v); setOpen(false); }, at = (r) => `#shows/${y}/${encodeURIComponent(r.key)}`;
  // on a phone the story takes the list's place, so remember where the list was
  const was = useRef(0), had = useRef(!!picked);
  useLayoutEffect(() => {
    if (!!picked === had.current) return; had.current = !!picked;
    if (matchMedia('(max-width: 820px)').matches) scrollTo(0, picked ? 0 : was.current);
  }, [!!picked]);
  // from "Pick which ones": straight to the list, after the screen has gone to its top
  useEffect(() => { if (app.toIndustry) { app.toIndustry = false; setTimeout(() => card.current?.scrollIntoView({ block: 'start' }), 0); } });
  const pick = (id, label, n) => html`<button type="button" key=${id} aria-pressed=${tab === id ? 'true' : 'false'} onClick=${() => less(setTab)(id)}>${label} <span class="n">${n}</span></button>`;
  return html`<main class=${picked ? 'shows picked' : 'shows'}>
    <${Divisions} app=${app} />
    <${Title} lead="Tap a show to see its story." end=${html`<${Years} app=${app} year=${y} />`}>By event<//>
    <div class="line of-list">${compared && html`<div class="seg" role="group" aria-label="Which shows">${[['all', 'All'], ...TABS].map(([id, label]) => pick(id, label, rows.filter((r) => id === 'all' || r.status === id).length))}</div>`}
      <input type="search" class="field find" aria-label="Find a show" placeholder="Find a show" value=${find} onInput=${(e) => less(setFind)(e.target.value)} /></div>
    <div class="line of-list"><div class="chips" role="group" aria-label="Level">${[{ id: 'all', name: 'All levels' }, ...levels].map((l) => html`<button type="button" class="chip" key=${l.id} aria-pressed=${level === l.id ? 'true' : 'false'} onClick=${() => less(setLevel)(l.id)}>${l.name}</button>`)}${hasTrade && html`<button type="button" class="chip dashed" onClick=${() => card.current?.scrollIntoView({ block: 'start' })}>Industry events ↓</button>`}</div>
      <label class="sorts"><span class="muted">Sort</span><select class="same" aria-label="Sort" value=${sort} onChange=${(e) => setSort(e.target.value)}>${sorts.map(([id, name]) => html`<option key=${id} value=${id}>${name}</option>`)}</select></label></div>
    <div class="lists"><div class="card flush of-list">
      ${shown.map((r) => { const { maybe, fresh } = renamed(rows, r); return html`<a class=${on === r ? 'li on' : 'li'} key=${r.key} href=${at(r)} aria-current=${picked === r ? 'true' : null} onClick=${() => { was.current = scrollY; }}>
        <span class="who"><span class="strong">${r.name}</span>${r.dates > 1 && html`<span class="muted small"> ${r.dates} dates</span>`}<span class="muted small sub"><${Badge} state=${st} level=${r.level} />${MONTHS[r.month]}${whose(st, r.key) && html`<span>${whose(st, r.key)}</span>`}</span>
          ${maybe && html`<span class="small sub">${fresh ? `Was it ${maybe.name} in ${y - 1}?` : `Is it ${maybe.name} now?`}</span>`}</span>
        <strong class="num r">${r.dates ? money(r.now) : '–'}</strong><span class="r small num">${say(r.status) ? html`<span class="muted">${say(r.status)}</span>` : r.change !== null && html`<span class=${r.change >= 0 ? 'up' : 'down'}>${signed(r.change)}</span>`}</span><span class="chev" aria-hidden="true">›</span></a>`; })}
      ${!found.length && html`<p class="muted none">${q ? 'No show matches that.' : 'None this season.'}</p>`}
      ${shown.length < found.length && html`<div class="li-more"><${Button} onClick=${() => setOpen(true)}>Show ${found.length - shown.length} more<//></div>`}</div>
      ${on && html`<div class="stack pane"><a class="link back" href=${`#shows/${y}`}>‹ All shows</a><${Story} key=${on.key} app=${app} state=${st} r=${on} year=${y} rows=${rows} /></div>`}</div>
    ${hasTrade && html`<div ref=${card} class="of-list"><${Trade} app=${app} list=${trade} others=${others} year=${y} sum=${sums.find((g) => g.id === 'industry')} /></div>`}
    ${other.length > 0 && html`<section class="card of-list"><h2>Everything ${hasTrade ? 'else ' : ''}that isn't a show</h2>${other.map((g) => html`<div class="pair" key=${g.id}><span>${g.label} <span class="muted small">${count(g.count, 'event')}</span></span><span class="num"><strong>${money(g.sales)}</strong> <${Change} now=${g.now} before=${g.before} /></span></div>`)}
      <p class="muted small">Compared by total, because their names change every time.</p></section>`}
  </main>`;
};

const IS = { none: 'No sales', ahead: 'After your file' };
/** Every industry event, counted or not, the ones that sold nothing too. When only some count, a box to check for each. */
const Trade = ({ app, list, others, sum, year }) => {
  const st = app.state, some = st.industry === 'some', total = list.reduce((t, e) => t + e.sales, 0), on = list.filter((e) => e.on), rows = [...list, ...others], fresh = [...new Set(rows.filter((e) => e.fresh).map((e) => e.key))];
  const line = (e) => { const what = html`<span class="grow">${e.name}${e.fresh && html` <span class="badge new">New</span>`} <span class="muted small">${[e.year ?? day(e.start), whose(app.whole(), e.key)].filter(Boolean).join(' · ')}</span></span>${e.is === 'sold' ? html`<strong class="num">${money(e.sales)}</strong>` : html`<span class="muted small">${IS[e.is]}</span>`}`;
    return some ? html`<label class=${e.on ? 'pair tick' : 'pair tick off'} key=${e.id}><input type="checkbox" checked=${e.on} onChange=${(x) => app.change((s) => setCounted(s, [e.key], x.target.checked))} />${what}</label>` : html`<div class=${e.on ? 'pair' : 'pair off'} key=${e.id}>${what}</div>`; };
  return html`<section class="card"><div class="split mid"><h2>Industry events</h2>${on.length > 0 && html`<span class="num"><strong>${money(sum?.sales ?? 0)}</strong> ${sum && html`<${Change} now=${sum.now} before=${sum.before} />`}</span>`}</div>
    <p class="muted small under">${st.industry === 'all' ? `${count(list.length, 'event')}, ${list.filter((e) => e.is === 'sold').length} with sales.` : some ? `${on.length} of ${list.length} counted: ${money(on.reduce((t, e) => t + e.sales, 0))} of ${money(total)}. Check the ones that count. We'll remember them every year.` : `None of these ${list.length} are counted.`} One missing, or not an industry event? <a href="#rules">Find it in Rules</a> and tap what it is.</p>
    ${fresh.length > 0 && html`<div class="note split mid"><span>${fresh.length === 1 ? '1 is new and isn\'t' : `${fresh.length} are new and aren't`} counted yet.</span><${Button} kind="slim" onClick=${() => app.change((s) => setCounted(s, fresh, false))}>Leave ${fresh.length === 1 ? 'it' : 'them'} out<//></div>`}
    <${Few} all=${list} first=${fresh.length || some ? 20 : 10} draw=${line} />
    ${some && others.length > 0 && html`<h3 class="muted apart">Not in ${year}</h3><${Few} all=${others} first=${5} draw=${line} />`}</section>`;
};

const NUMBER = ['', '', 'two', 'three', 'four', 'five', 'six'];
/** The show's year in a sentence or two. */
function told(r, s, year, over) {
  const n = Math.abs(s.run), way = s.run > 0 ? 'Grew' : 'Shrank';
  const first = n > 1 ? `${way} ${NUMBER[n] ?? n} years in a row.` : n === 1 ? `${way} from ${year - 1}.` : { new: `New in ${year}.`, back: `Back in ${year} after a year off.`, gone: `Didn't return in ${year}.`, later: over ? `Not in your ${year} file.` : `Not yet in ${year}.`, early: 'Too early to compare.', grew: `The same as ${year - 1}.` }[r.status];
  return [first, s.rank && s.rank <= 10 && s.of > 1 && `Your #${s.rank} show in ${year}.`].filter(Boolean);
}

const Story = ({ app, state, r, year, rows }) => {
  const s = story(state, r.key, year), last = Math.max(...s.years.map((x) => x.year)), years = s.years.filter((x) => x.year > last - 4), most = Math.max(1, ...years.map((x) => x.sales)), over = ended(state, year, today()), [first, rank] = told(r, s, year, over);
  const here = s.years.find((x) => x.year === year), was = s.years.find((x) => x.year === year - 1), whole = r.dates && was?.dates && !r.than ? was : null, avg = (x) => (x?.orders > 0 ? x.sales / x.orders : null), kept = (r.now * state.rate) / 100, cost = s.cost;
  const also = alsoCalled(state, r.key, r.name), { fresh, pairs, maybe } = renamed(rows, r), booths = years.filter((x) => x.booth !== null);
  const go = (key) => app.go(`shows/${year}/${encodeURIComponent(key)}`, { replace: true });
  // the one that ran this year keeps its name
  const join = (to) => { const [from, into] = fresh ? [to, r.key] : [r.key, to]; app.change((x) => joinShows(x, from, into)); if (into !== r.key) go(into); };
  const Fact = ({ name, value, children }) => html`<div><span class="muted small">${name}</span><strong class="num">${value}</strong><span class="small">${children}</span></div>`;
  return html`<section class="card stack story" aria-label=${r.name}>
    <div><h2>${r.name}</h2><p class="muted sub"><${Badge} state=${state} level=${r.level} />${[whose(state, r.key), s.months.length > 6 ? `${s.months.length} months of the year` : listed(s.months.map((m) => MONTHS[m]))].filter(Boolean).join(' · ')}</p></div>
    ${(first || rank) && html`<p class="told">${first && html`<strong>${first}</strong>`} ${rank}</p>`}
    <div><div class="cols3">${years.map((x) => html`<div key=${x.year} class=${x.year === year ? 'now' : ''}><span class="num">${x.dates ? money(x.sales) : '–'}</span><i style=${{ height: `${Math.max(0, x.sales / most) * 78}%` }}></i></div>`)}</div><div class="cap3">${years.map((x) => html`<span key=${x.year}>${x.year}${!x.over && x.dates > 0 && !ended(state, x.year, today()) && ' so far'}</span>`)}</div>
      ${r.than && html`<p class="muted small than-line">${span(r.than.upTo)}: ${money(r.than.now)}, was ${money(r.than.before)} <${Change} now=${r.than.now} before=${r.than.before} /></p>`}</div>
    ${r.dates > 0 && html`<div class=${s.share === null ? 'trio two-of' : 'trio'}><${Fact} name="Orders" value=${here.orders.toLocaleString('en-US')}>${whole && html`<${Change} now=${here.orders} before=${whole.orders} />`}<//><${Fact} name="Average order" value=${avg(here) === null ? '–' : money(avg(here))}>${whole && avg(whole) !== null && html`<${Change} now=${avg(here)} before=${avg(whole)} />`}<//>
      ${s.share !== null && html`<${Fact} name="Share of season" value=${`${Math.round(s.share * 100)}%`}><span class="muted">of ${year}${here.over || over ? '' : ' so far'}</span><//>`}</div>`}
    ${booths.length > 0 && html`<div><div class="split mid"><strong>At the booth or after</strong><div class="keyline"><span><i></i>Booth</span><span><i class="lt"></i>After</span></div></div>${booths.map((x) => html`<div class="yr" key=${x.year}><span class="muted">${x.year}</span><${Split} share=${x.booth} kind="sm" /><span class="r">${Math.round((1 - x.booth) * 100)}% after</span></div>`)}</div>`}
    ${r.dates > 0 && html`<div><label class="pair rate"><span>What reps keep of each sale</span><span class="mark"><${Rate} app=${app} />%</span></label><div class="pair"><span>What reps kept</span><span class="num">${money(kept)}</span></div>
      <label class="pair rate"><span>Booth cost</span><${Cost} app=${app} r=${r} year=${year} cost=${cost} /></label>
      ${cost !== null && html`<div class="pair"><strong>${kept >= cost ? 'Left after the booth' : 'Didn\'t pay for the booth'}</strong><strong class=${kept >= cost ? 'num up' : 'num down'}>${money(kept - cost)}</strong></div>`}
      ${cost === null && html`<p class="muted small">Type in what the booth cost to see what was left. VectorConnect's file doesn't include it.</p>`}</div>`}
    ${(also.length > 0 || pairs.length > 0) && html`<div class="stack tight">
      ${also.map((a) => html`<div class="muted small" key=${a.key}>Also called ${a.name} <${Button} kind="link" aria-label=${`Split ${a.name} off again`} onClick=${() => app.change((x) => unjoin(x, a.key))}>Split<//></div>`)}
      ${maybe && html`<div class="maybe"><span>${fresh ? `Was it ${maybe.name} in ${year - 1}?` : `Is it ${maybe.name} now?`}</span> <${Button} kind="slim" aria-label=${`Yes, same show: ${maybe.name}`} onClick=${() => join(maybe.key)}>Yes, same show<//></div>`}
      ${pairs.length > 0 && html`<select class="same" aria-label=${`Same show as ${r.name}`} onChange=${(e) => { const to = e.target.value; e.target.value = ''; if (to) join(to); }}><option value="">Renamed? Same show as…</option>${pairs.map((p) => html`<option key=${p.key} value=${p.key}>${p.name}</option>`)}</select>`}</div>`}
  </section>`;
};

const Rate = ({ app }) => {
  const keep = (text) => { const typed = text.replace('%', '').trim(), n = Number(typed); if (typed !== '' && Number.isFinite(n) && n !== app.state.rate) app.change((s) => setRate(s, n)); };
  return html`<${Typed} inputmode="decimal" aria-label="What reps keep of each sale, before booth cost" value=${String(app.state.rate)} onKeep=${keep} />`;
};
const Cost = ({ app, r, year, cost }) => {
  const keep = (text) => { const typed = text.replace(/[$,\s]/g, ''), n = typed === '' ? null : Number(typed); if (n === null ? cost !== null : Number.isFinite(n) && n >= 0 && n !== cost) app.change((s) => setCost(s, year, r.key, n)); };
  return html`<${Typed} inputmode="decimal" class="field cost" placeholder="Add" aria-label=${`Booth cost for ${r.name} in ${year}`} value=${cost === null ? '' : money(cost)} onKeep=${keep} />`;
};
