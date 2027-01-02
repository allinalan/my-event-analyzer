// Every event in one list, next to the same show last year. Tap one for its story: every season, its booth cost, its tier, and joining one that was renamed.
import { useLayoutEffect } from '../../vendor/preact-htm.js';
import { divsIn, eventRows, groups } from '../numbers.js';
import { alike } from '../names.js';
import { ended, industry, industryElsewhere, story } from '../review.js';
import { alsoCalled, monthOf, namesOf, partOf, partsOf } from '../shows.js';
import { joinShows, setCost, setCounted, setRate, unjoin } from '../state.js';
import { EventList, finds } from './eventlist.js';
import { html, Find, useEffect, useRef, useState, Button, Change, Few, MONTHS, Scope, Split, TierFix, TierTag, Title, Typed, count, day, listed, money, span, today, whose, yearAt } from './parts.js';

const TABS = [['grew', 'Grew'], ['shrank', 'Shrank'], ['new', 'New'], ['back', 'Back'], ['gone', 'Didn\'t return']];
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
  const [wantTab, setTab] = useState('all'), [wantOnly, setOnly] = useState('all'), [find, setFind] = useState('');
  const st = app.look(), y = yearAt(app), rows = eventRows(st, y), shows = rows.filter((r) => r.kind === 'show'), compared = divsIn(st, y - 1).length > 0, q = find.trim().toLowerCase(), all = app.whole(), trade = industry(all, y), others = industryElsewhere(all, y), hasTrade = trade.length > 0 || (st.industry === 'some' && others.length > 0), sums = groups(st, y);
  // each tier, then whatever else is here
  const kinds = [{ id: 'all', name: 'Everything' }, ...st.levels, ...(shows.some((r) => r.level === null) ? [{ id: null, name: 'Not sorted yet' }] : []), ...sums.filter((g) => g.id !== 'industry' && g.count).map((g) => ({ id: g.id, name: g.label })), ...(hasTrade ? [{ id: 'industry', name: 'Industry events' }] : [])];
  // a pick that isn't on offer here, after a tap on another division or season, doesn't count
  const only = kinds.some((k) => k.id === wantOnly) ? wantOnly : 'all', tabs = compared && (only === 'all' || only === null || st.levels.some((l) => l.id === only)), tab = tabs ? wantTab : 'all';
  const mine = rows.filter((r) => only === 'all' || r.level === only), found = mine.filter((r) => (tab === 'all' || r.status === tab) && finds(st, r, q)), asked = keyIn(app.at[2]), picked = rows.find((r) => r.key === asked) ?? null;
  // on a phone the story takes the list's place, so remember where the list was
  const was = useRef(0), had = useRef(!!picked);
  useLayoutEffect(() => {
    if (!!picked === had.current) return; had.current = !!picked;
    if (matchMedia('(max-width: 820px)').matches) scrollTo(0, picked ? 0 : was.current);
  }, [!!picked]);
  useEffect(() => {
    if (!picked) return undefined;
    const esc = (e) => { if (e.key === 'Escape' && !e.target.closest('input, select')) app.go(`shows/${y}`); };
    addEventListener('keydown', esc); return () => removeEventListener('keydown', esc);
  }, [picked?.key, y]);
  // from "Pick which ones": straight to the industry events
  useEffect(() => { if (app.toIndustry) { app.toIndustry = false; setOnly('industry'); } });
  const pick = (id, label) => html`<button type="button" key=${id} aria-pressed=${tab === id ? 'true' : 'false'} onClick=${() => setTab(id)}>${label} <span class="n">${mine.filter((r) => id === 'all' || r.status === id).length}</span></button>`;
  const ask = (r) => { const { maybe, fresh } = renamed(shows, r); return maybe && (fresh ? `Was it ${maybe.name} in ${y - 1}?` : `Is it ${maybe.name} now?`); };
  return html`<main class=${picked ? 'shows picked' : 'shows'}>
    <${Scope} app=${app} />
    <${Title} lead=${html`Every show in one list. Tap a show for its story. Wrong tier? Tap the tier to change it.`} end=${html`<${Find} kind="of-list" value=${find} set=${setFind} />`}>Events<//>
    <div class="chips of-list" role="group" aria-label="Which events">${kinds.map((k) => html`<button type="button" class="chip" key=${k.id} aria-pressed=${only === k.id ? 'true' : 'false'} onClick=${() => setOnly(k.id)}>${k.name}</button>`)}</div>
    <div class="lists"><div class="of-list">${only === 'industry' ? html`<${Trade} app=${app} list=${trade} others=${others} year=${y} q=${q} sum=${sums.find((g) => g.id === 'industry')} />` : html`<section class="card list-card">
      ${tabs && html`<div class="seg" role="group" aria-label="Against last year">${[['all', 'All'], ...TABS].map(([id, label]) => pick(id, label))}</div>`}
      <${EventList} which=${`${only} ${tab} ${q}`} app=${app} state=${st} rows=${found} year=${y} over=${ended(st, y, today())} compared=${tabs} picked=${picked?.key} ask=${ask} onOpen=${() => { was.current = scrollY; }} none=${q ? 'No show matches that.' : 'None this season.'} /></section>`}</div>
      ${picked && html`<aside class="pane" key=${picked.key}><${Story} app=${app} state=${st} r=${picked} year=${y} rows=${shows} /></aside>`}</div>
  </main>`;
};

const IS = { none: 'No sales', ahead: 'After your file' };
/** Every industry event, counted or not, the ones that sold nothing too. When only some count, a box to check for each. */
const Trade = ({ app, list, others, sum, year, q }) => {
  const named = (l) => l.filter((e) => !q || e.name.toLowerCase().includes(q)), st = app.state, some = st.industry === 'some', total = list.reduce((t, e) => t + e.sales, 0), on = list.filter((e) => e.on), rows = [...list, ...others], fresh = [...new Set(rows.filter((e) => e.fresh).map((e) => e.key))];
  const line = (e) => { const what = html`<span class="grow">${e.name}${e.fresh && html` <span class="badge new">New</span>`} <span class="muted small">${[e.year ?? day(e.start), whose(app.whole(), e.key)].filter(Boolean).join(' · ')}</span></span>${e.is === 'sold' ? html`<strong class="num">${money(e.sales)}</strong>` : html`<span class="muted small">${IS[e.is]}</span>`}`;
    return some ? html`<label class=${e.on ? 'pair tick' : 'pair tick off'} key=${e.id}><input type="checkbox" checked=${e.on} onChange=${(x) => app.change((s) => setCounted(s, [e.key], x.target.checked))} />${what}</label>` : html`<div class=${e.on ? 'pair' : 'pair off'} key=${e.id}>${what}</div>`; };
  return html`<section class="card"><div class="split mid"><h2>Industry events</h2>${on.length > 0 && html`<span class="num"><strong>${money(sum?.sales ?? 0)}</strong> ${sum && html`<${Change} now=${sum.now} before=${sum.before} />`}</span>`}</div>
    <p class="muted small under">${st.industry === 'all' ? `${count(list.length, 'event')}, ${list.filter((e) => e.is === 'sold').length} with sales.` : some ? `${on.length} of ${list.length} counted: ${money(on.reduce((t, e) => t + e.sales, 0))} of ${money(total)}. Check the ones that count. We'll remember them every year.` : `None of these ${list.length} are counted.`} One missing, or not an industry event? <a href="#rules">Find it in Tiers and rules</a> and tap what it is.</p>
    ${fresh.length > 0 && html`<div class="note split mid"><span>${fresh.length === 1 ? '1 is new and isn\'t' : `${fresh.length} are new and aren't`} counted yet.</span><${Button} kind="slim" onClick=${() => app.change((s) => setCounted(s, fresh, false))}>Leave ${fresh.length === 1 ? 'it' : 'them'} out<//></div>`}
    <${Few} all=${named(list)} first=${20} draw=${line} />
    ${some && named(others).length > 0 && html`<h3 class="muted apart">Not in ${year}</h3><${Few} all=${named(others)} first=${5} draw=${line} />`}
    ${q && !named(list).length && !(some && named(others).length) && html`<p class="muted none">No event matches that.</p>`}</section>`;
};

const NUMBER = ['', '', 'two', 'three', 'four', 'five', 'six'];
/** The show's year in a sentence or two. */
function told(r, s, year, over) {
  const n = Math.abs(s.run), way = s.run > 0 ? 'Grew' : 'Shrank';
  const first = n > 1 ? `${way} ${NUMBER[n] ?? n} years in a row.` : n === 1 ? `${way} from ${year - 1}.` : { new: `New in ${year}.`, back: `Back in ${year} after a year off.`, gone: `Didn't return in ${year}.`, later: over ? `Not in your ${year} file.` : `Not yet in ${year}.`, early: 'Too early to compare.', grew: `The same as ${year - 1}.` }[r.status];
  return [first, s.rank && s.rank <= 10 && s.of > 1 && `Your #${s.rank} show in ${year}.`].filter(Boolean);
}

const Story = ({ app, state, r, year, rows }) => {
  const [fix, setFix] = useState(null);
  const s = story(state, r.key, year), last = Math.max(...s.years.map((x) => x.year)), years = s.years.filter((x) => x.year > last - 4), most = Math.max(1, ...years.map((x) => x.sales)), over = ended(state, year, today()), [first, rank] = told(r, s, year, over);
  const daily = r.days > 1 && r.perDay !== null, facts = 2 + (r.dates > 1) + daily + (s.share !== null), here = s.years.find((x) => x.year === year), was = s.years.find((x) => x.year === year - 1), whole = r.dates && was?.dates && !r.than ? was : null, avg = (x) => (x?.orders > 0 ? x.sales / x.orders : null), kept = (r.now * state.rate) / 100, cost = s.cost;
  const also = alsoCalled(state, r.key, r.name), { fresh, pairs, maybe } = renamed(rows, r), booths = years.filter((x) => x.booth !== null);
  const times = partsOf(state, r.key).filter((k) => k !== r.key), one = new Set(namesOf(state, r.key)), together = times.filter((k) => one.has(k)), apart = times.filter((k) => !one.has(k)), name = (k) => MONTHS[monthOf(state, k)];
  const go = (key) => app.go(`shows/${year}/${encodeURIComponent(key)}`, { replace: true });
  // the one that ran this year keeps its name
  const join = (to) => { const [from, into] = fresh ? [to, r.key] : [r.key, to]; app.change((x) => joinShows(x, from, into)); if (into !== r.key) go(into); };
  const Fact = ({ name, value, children }) => html`<div><span class="muted small">${name}</span><strong class="num">${value}</strong><span class="small">${children}</span></div>`;
  return html`<section class="card stack story" aria-label=${r.name}>
    <a class="close" href=${`#shows/${year}`}><span class="slim">‹ All events</span><span class="wide">Close</span></a>
    <div><h2>${r.name}</h2><p class="muted sub"><${TierTag} state=${state} r=${r} open=${!!fix} onTap=${(from) => setFix(fix ? null : from)}><span class="change">Change</span><//>${[whose(state, r.key), s.months.length > 6 ? `${s.months.length} months of the year` : listed(s.months.map((m) => MONTHS[m]))].filter(Boolean).join(' · ')}</p>${fix && html`<${TierFix} app=${app} state=${state} r=${r} from=${fix} done=${() => setFix(null)} />`}</div>
    ${(first || rank) && html`<p class="told">${first && html`<strong>${first}</strong>`} ${rank}</p>`}
    <div><div class="cols3">${years.map((x) => html`<div key=${x.year} class=${x.year === year ? 'now' : ''}><span class="num">${x.dates ? money(x.sales) : '–'}</span><i style=${{ height: `${Math.max(0, x.sales / most) * 78}%` }}></i></div>`)}</div><div class="cap3">${years.map((x) => html`<span key=${x.year}>${x.year}${!x.over && x.dates > 0 && !ended(state, x.year, today()) && ' so far'}</span>`)}</div>
      ${r.than && html`<p class="muted small than-line">${span(r.than.upTo)}: ${money(r.than.now)}, was ${money(r.than.before)} <${Change} now=${r.than.now} before=${r.than.before} /></p>`}</div>
    ${r.dates > 0 && html`<div class=${facts % 3 === 0 || facts === 5 ? 'trio' : 'trio two-of'}>${r.dates > 1 && html`<${Fact} name="Event average" value=${money(r.each)}><span class="muted">${r.dates} dates</span><//>`}${daily && html`<${Fact} name="Sales per day" value=${money(r.perDay)}><span class="muted">${r.dates === 1 ? `${r.days} days` : ''}</span><//>`}<${Fact} name="Orders" value=${here.orders.toLocaleString('en-US')}>${whole && html`<${Change} now=${here.orders} before=${whole.orders} />`}<//><${Fact} name="Average order" value=${avg(here) === null ? '–' : money(avg(here))}>${whole && avg(whole) !== null && html`<${Change} now=${avg(here)} before=${avg(whole)} />`}<//>
      ${s.share !== null && html`<${Fact} name="Share of season" value=${`${Math.round(s.share * 100)}%`}><span class="muted">of ${year}${here.over || over ? '' : ' so far'}</span><//>`}</div>`}
    ${booths.length > 0 && html`<div><div class="split mid"><strong>At the booth or after</strong><div class="keyline"><span><i></i>Booth</span><span><i class="lt"></i>After</span></div></div>${booths.map((x) => html`<div class="yr" key=${x.year}><span class="muted">${x.year}</span><${Split} share=${x.booth} kind="sm" /><span class="r">${Math.round((1 - x.booth) * 100)}% after</span></div>`)}</div>`}
    ${r.dates > 0 && r.kind === 'show' && html`<div><label class="pair rate"><span>What reps keep of each sale</span><span class="mark"><${Rate} app=${app} />%</span></label><div class="pair"><span>What reps kept</span><span class="num">${money(kept)}</span></div>
      <label class="pair rate"><span>Booth cost</span><${Cost} app=${app} r=${r} year=${year} cost=${cost} /></label>
      ${cost !== null && html`<div class="pair"><strong>${kept >= cost ? 'Left after the booth' : 'Didn\'t pay for the booth'}</strong><strong class=${kept >= cost ? 'num up' : 'num down'}>${money(kept - cost)}</strong></div>`}
      ${cost === null && html`<p class="muted small">Type in what the booth cost to see what was left. VectorConnect's file doesn't include it.</p>`}</div>`}
    ${apart.length > 0 && html`<div class="maybe"><span>The same show name also runs in ${listed(apart.map(name))}.</span> <${Button} kind="slim" onClick=${() => app.change((x) => apart.reduce((s, k) => joinShows(s, k, r.key), x))}>Combine them<//></div>`}
    ${together.length > 0 && html`<div class="maybe"><span>${listed([...together, ...(partOf(r.key) ? [r.key] : [])].sort((a, b) => partOf(a) - partOf(b)).map(name))} are combined here.</span> <${Button} kind="slim" onClick=${() => app.change((x) => together.reduce((s, k) => unjoin(s, k), x))}>Split them<//></div>`}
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
