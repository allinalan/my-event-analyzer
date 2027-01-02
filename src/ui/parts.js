// The pieces every screen shares.
import { useLayoutEffect } from '../../vendor/preact-htm.js';
import { html, render, useState, useEffect, useRef } from '../../vendor/preact-htm.js';
import { closed, season, seasonYears } from '../numbers.js';
import { divOfKey, levelOf, ruleFor } from '../shows.js';
import { countIndustry, putBack, setShow } from '../state.js';
import { likeIt } from '../quiz.js';
import { industrySum } from '../review.js';

export { html, render, useState, useEffect, useLayoutEffect, useRef };

/** What they are holding. A phone is never called a computer. */
export const HERE = globalThis.matchMedia?.('(pointer: coarse)').matches && Math.min(screen.width, screen.height) < 600 ? 'this phone' : 'this computer';

export const LONG = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
export const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
export const money = (n) => (n < 0 ? '−$' : '$') + Math.abs(Math.round(n)).toLocaleString('en-US');
export const signed = (n) => (n < 0 ? '−$' : '+$') + Math.abs(Math.round(n)).toLocaleString('en-US');
/** "+5.6%", or null when there is nothing to compare with. */
export const pct = (now, before) => {
  if (!(before > 0) || now === null) return null;
  const p = (now / before - 1) * 100;
  return (p < 0 ? '−' : '+') + Math.abs(p).toFixed(1) + '%';
};
export const count = (n, one, many = one + 's') => n.toLocaleString('en-US') + ' ' + (n === 1 ? one : many);

export const Tick = () => html`<svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="#067647" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12.5l4.5 4.5L19 7.5" /></svg>`;

export const Button = ({ kind = '', children, ...rest }) => html`<button type="button" class=${('btn ' + kind).trim()} ...${rest}>${children}</button>`;

/** All In Automation's name and mark, with this tool's name beside it. */
export const Brand = () => html`<span class="tile" aria-hidden="true">AI</span><span class="lockup"><strong>All In Automation</strong> <span class="product">Event Analyzer</span></span>`;
export const Header = ({ app, end }) => html`<header class="top">
  <a class="brand" href=${app.state ? '#season' : '#'}><${Brand} /></a>
  <div class="end">${end}</div>
</header>`;

/** This computer's day, YYYY-MM-DD. */
export const today = () => { const d = new Date(), two = (n) => String(n).padStart(2, '0'); return `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}`; };
/** The seasons here, newest first. */
export const yearsOf = (state) => seasonYears(state).filter((y) => Object.values(state.events).some((e) => e.year === y)).sort((a, b) => b - a);
/** The season to open first: the newest with a month behind it. In January that is last year, not the one that just began. */
export const leadOf = (state) => { const all = yearsOf(state); return all.find((y) => closed(state, y) > 0) ?? all[0]; };
/** The season the address asks for, or the one to open first. state: what is being looked at, which can be one division. */
export const yearAt = (app, state = yearsOf(app.look()).length ? app.look() : app.whole()) => { const asked = Number(app.at[1]); return yearsOf(state).includes(asked) ? asked : leadOf(state); };
/** One tap to another season, on the same screen. */
export const Years = ({ app, year }) => (yearsOf(app.look()).length < 2 ? html`<strong class="only-year">${year}</strong>` : html`<nav class="seg" aria-label="Season">${yearsOf(app.look()).map((y) => html`<a key=${y} href=${`#${app.at[0]}/${y}`} aria-current=${y === year ? 'page' : null}>${y}</a>`)}</nav>`);
/** What a division is called, or its number until it has a name. */
export const divName = (state, id) => { const i = state.divisions.findIndex((d) => d.id === id); return i < 0 ? '' : state.divisions[i].name || `Division ${i + 1}`; };
/** Which division a show is in, said only when more than one is on screen. */
export const whose = (state, key) => (state.divisions.length > 1 ? divName(state, divOfKey(key)) : '');
/** "A", "A and B", "A, B and C". */
export const listed = (names) => (names.length < 2 ? names.join('') : `${names.slice(0, -1).join(', ')} and ${names.at(-1)}`);
/** One division or all of them, the same pick on every screen. Nothing here with only one. */
export const DivisionRow = ({ app }) => app.state.divisions.length > 1 && html`<div class="divs" role="group" aria-label="Division"><div class="chips">
  ${[{ id: null, name: `All ${app.state.divisions.length}` }, ...app.state.divisions].map((d) => html`<button type="button" class="chip" key=${d.id} aria-pressed=${(app.div ?? null) === d.id ? 'true' : 'false'} onClick=${() => app.pick(d.id)}>${d.id ? divName(app.state, d.id) : d.name}</button>`)}</div></div>`;

const COUNT = [['all', 'All', 'Every one is in your numbers.'], ['some', 'Some', 'Only the ones you check are in your numbers.'], ['none', 'None', 'They are left out of every number.']];
/** "3 of 19 industry events are counted.", or nothing when all of them are. For the paper report too. */
export function industrySay(app, year) {
  const which = app.state.industry, sum = which !== 'all' && industrySum(app.whole(), year);
  return !sum || !sum.all ? '' : !sum.on ? 'No industry events are counted.' : `${sum.on} of ${count(sum.all, 'industry event')} ${sum.on === 1 ? 'is' : 'are'} counted.`;
}
/** All of them count, some, or none, and the way to pick which. */
export const IndustryChoice = ({ app, done }) => {
  const st = app.state, y = yearAt(app), sum = industrySum(app.whole(), y); if (!sum) return null;
  return html`<div class="seg fill" role="group" aria-label="Industry events">${COUNT.map(([id, name]) => html`<button type="button" key=${id} aria-pressed=${st.industry === id ? 'true' : 'false'} onClick=${() => app.change((s) => countIndustry(s, id))}>${name}</button>`)}</div>
    <p class="muted small">${COUNT.find(([id]) => id === st.industry)[2]}</p>
    ${st.industry === 'some' && html`<${Button} kind="slim" onClick=${() => { done?.(); app.toIndustry = true; app.go(`shows/${y}`); }}>${sum.fresh ? `Pick which ones (${sum.fresh} new)` : 'Pick which ones'}<//>`}`;
};
/** One line that says what counts, and opens the choice under it. Only there for someone who has any. */
const IndustryPick = ({ app }) => {
  const st = app.state, sum = industrySum(app.whole(), yearAt(app)), [open, setOpen] = useState(false), box = useRef(null), had = !!sum;
  useLayoutEffect(() => {
    if (!open) return undefined;
    const out = (e) => { if (!box.current?.contains(e.target)) setOpen(false); }, esc = (e) => { if (e.key === 'Escape') { setOpen(false); box.current?.querySelector('button').focus(); } };
    addEventListener('pointerdown', out); addEventListener('keydown', esc);
    return () => { removeEventListener('pointerdown', out); removeEventListener('keydown', esc); };
  }, [open]);
  if (!had) return null;
  const say = st.industry === 'all' ? 'all counted' : !sum.on ? 'none counted' : `${sum.on} of ${sum.all} counted`;
  return html`<div class="counting" ref=${box}><button type="button" class="ask-line" aria-expanded=${open ? 'true' : 'false'} onClick=${() => setOpen(!open)}><span>Industry events<span class="wide">:</span> <strong>${say}</strong></span> <span class="change">Change</span></button>
    ${open && html`<div class="pop stack"><h2>Which industry events count?</h2><${IndustryChoice} app=${app} done=${() => setOpen(false)} /></div>`}</div>`;
};
/** The one line under the tabs: which season, what it is compared with, what counts, and which division. The same on every review screen. */
export const Scope = ({ app }) => {
  const st = app.look(), here = yearsOf(st).length > 0, y = yearAt(app), a = here && season(st, y).against;
  return html`<section class="scope" aria-label="What you are looking at">
    <div class="scope-line">${here && html`<${Years} app=${app} year=${y} />`}${a && html`<span class="muted small">Compared with ${a.year}${a.upTo < 12 && `, ${a.upTo === 1 ? 'January' : `January to ${LONG[a.upTo - 1]}`}`}</span>`}<${IndustryPick} app=${app} /></div>
    <${DivisionRow} app=${app} />
  </section>`;
};

/** "Jan to Nov", or "" for a whole year. */
export const span = (upTo) => (upTo === 12 ? '' : upTo === 1 ? 'Jan' : `Jan to ${MONTHS[upTo - 1]}`);

const ICON = {
  season: 'M4 20V11M10 20V5M16 20v-7M21 20H3', tiers: 'M12 3l9 4.8-9 4.8-9-4.8L12 3zM3.6 12.4L12 17l8.4-4.6M3.6 16.6L12 21l8.4-4.4',
  shows: 'M8.5 6H21M8.5 12H21M8.5 18H21M3.5 6h.01M3.5 12h.01M3.5 18h.01', campaigns: 'M4 9.5h16M8 3v4M16 3v4M5.5 5h13A1.5 1.5 0 0120 6.5v12a1.5 1.5 0 01-1.5 1.5h-13A1.5 1.5 0 014 18.5v-12A1.5 1.5 0 015.5 5z',
  seasons: 'M4 7h9M19 7h1M4 17h1M11 17h9M16 9.5a2.5 2.5 0 100-5 2.5 2.5 0 000 5zM8 19.5a2.5 2.5 0 100-5 2.5 2.5 0 000 5z',
};
const Icon = ({ of }) => html`<svg class="icon" width="26" height="26" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d=${ICON[of]} /></svg>`;
/** Which tab a screen that has none of its own is under. */
const UNDER = { report: 'season', rules: 'seasons', add: 'seasons', levels: 'seasons', quiz: 'seasons', review: 'seasons', sorted: 'seasons', new: 'seasons' };
/** The first few tier names, whole ones only, so the line never ends in the middle of a word. */
const tierHint = (levels) => { let fit = 0, long = 0; for (const l of levels) { long += l.name.length + 2; if (long > 30) break; fit += 1; } const rest = levels.length - fit; return !fit ? 'Your tiers, one by one' : levels.slice(0, fit).map((l) => l.name).join(', ') + (rest ? ` + ${rest}` : ''); };
/** The five places, each with what's in it. Across the top, and at the bottom of a phone. */
export const Nav = ({ app }) => {
  if (!yearsOf(app.state).length || !app.begun()) return null; // first things first
  const y = yearAt(app), tabs = [['season', 'Overview', 'How the year is going', `season/${y}`], ['tiers', 'Tiers', tierHint(app.state.levels), `tiers/${y}`], ['shows', 'Events', 'Every show in one list', `shows/${y}`], ['campaigns', 'Campaigns', 'I, II, III and months', `campaigns/${y}`], ['seasons', 'Files & settings', 'Add a file, change a tier', 'seasons']];
  const at = app.at[0], on = tabs.findIndex(([id]) => id === (UNDER[at] ?? at)), here = Math.max(on, 0);
  return html`<nav class="main-nav" aria-label="Main"><div class="tabs">${tabs.map(([id, name, hint, to], i) => html`<a key=${id} href=${'#' + to} aria-label=${name} aria-current=${here === i ? 'page' : null}><${Icon} of=${id} /><strong>${id === 'seasons' ? html`<span class="wide">${name}</span><span class="slim">Settings</span>` : name}</strong><span class="hint">${hint}</span></a>`)}
    <i class="thumb" aria-hidden="true" style=${{ transform: `translateX(${here * 100}%)` }}></i></div></nav>`;
};

/** A question or a warning at the top of the page. */
/** Looking for a show by name. On a phone the box goes to the top as they type, so the keyboard doesn't cover what it found; return puts the keyboard away. */
export const Find = ({ value, set, kind = '' }) => html`<input type="search" class=${`field find ${kind}`.trim()} aria-label="Find a show" placeholder="Find a show" enterkeyhint="search" autocomplete="off" autocorrect="off" spellcheck="false" value=${value}
  onInput=${(e) => { set(e.target.value); if (HERE === 'this phone') { const box = e.target; requestAnimationFrame(() => box.scrollIntoView({ block: 'start' })); } }} onKeyDown=${(e) => { if (e.key === 'Enter') e.target.blur(); }} />`;
export const Notice = ({ title, text, children }) => html`<section class="ask" role="alert"><div class="card warn split mid"><div><h2>${title}</h2><p class="muted">${text}</p></div>${children && html`<div class="line">${children}</div>`}</div></section>`;

/** A text box that keeps its answer on Enter or on leaving it. What is being typed is its own until then, so a save landing meanwhile can't wipe it.
 * onKeep(text): what it doesn't take goes back to value. */
export const Typed = ({ value, onKeep, ...rest }) => {
  const [typing, setTyping] = useState(null);
  return html`<input type="text" class="field" ...${rest} value=${typing ?? value} onInput=${(e) => setTyping(e.target.value)} onChange=${(e) => { const text = e.target.value; setTyping(null); onKeep(text); }} onBlur=${() => setTyping(null)} onKeyDown=${(e) => { if (e.key === 'Enter') e.target.blur(); }} />`;
};

/** A button that picks a file. */
export const FilePick = ({ label, say = label, accept, multiple, onFiles, kind = '' }) => html`<label class=${('btn pick ' + kind).trim()}><span>${label}</span>
  <input type="file" accept=${accept} multiple=${multiple} aria-label=${say} onChange=${(e) => { const files = [...e.target.files]; e.target.value = ''; if (files.length) onFiles(files); }} /></label>`;
export const Backup = ({ app, kind }) => html`<${FilePick} label="Open a backup file" accept=".json,application/json" kind=${kind} onFiles=${([f]) => app.openBackup(f)} />`;

export const Title = ({ children, lead, end }) => html`<div class="split title"><div><h1 tabindex="-1">${children}</h1>${lead && html`<p class="lead">${lead}</p>`}</div>${end}</div>`;

/** The top of both halves of Files & settings. */
export const Settings = ({ app, end }) => html`<${Title} lead="Your files, your tiers and your rules." end=${end}>Files & settings<//>
  <nav class="seg" aria-label="Settings">${[['seasons', 'My files'], ['rules', 'Tiers and rules']].map(([to, name]) => html`<a key=${to} href=${'#' + to} aria-current=${(app.at[0] === 'rules' ? 'rules' : 'seasons') === to ? 'page' : null}>${name}</a>`)}</nav>`;

export const Footer = () => html`<footer>A free gift from Alan Hernandez. Not made by Vector Marketing or CUTCO. <a href="privacy.html">Privacy</a></footer>`;
/** The front page's footer: the same line, and the fine print once. */
export const Fine = () => html`<footer><p>A free gift from Alan Hernandez. Not made by Vector Marketing or CUTCO. <a href="privacy.html">Privacy</a></p>
  <p>This is a free tool made by All In Automation for events coordinators. It comes as is, so check your numbers in VectorConnect before you use them for pay, budgets or other big decisions. Your files and your numbers are yours to look after. All In Automation never receives or holds them, and isn't responsible for them. This is not an official CUTCO or Vector page.</p></footer>`;

/** ▲ +5.6% in green, ▼ −3.1% in red, "Same" when nothing moved, nothing when there is nothing to compare. */
export const Change = ({ now, before, than }) => {
  const p = pct(now, before);
  if (p && now === before) return html`<span class="muted">Same${than && ` as ${than}`}</span>`;
  return p && html`<span class=${now > before ? 'up' : 'down'}>${now > before ? '▲' : '▼'} ${p}</span>`;
};

/** What an event can be when it isn't a show. */
export const NOT_SHOWS = [{ id: 'service', name: 'Service event' }, { id: 'industry', name: 'Industry event' }, { id: 'realtor', name: 'Realtor' }, { id: 'mall', name: 'Mall' }, { id: 'other', name: 'Something else' }];

const shade = (i, n) => (i === n - 1 ? 'last' : i);
/** How strong a level looks: the best is the darkest, the last is plain. */
export const levelClass = (i, n) => `level l${shade(i, n)}`;
/** The two kinds worth a button of their own next to the levels. */
export const OUT = [{ id: 'industry', name: 'Industry event' }, { id: 'other', name: 'Not a show' }];
/** One tap picks a level. levels: [{ id, name }], best first; more: other choices, such as "Not a show". */
export const LevelPicker = ({ levels, value, onPick, label, more = [] }) => html`<div class="seg levels" role="group" aria-label=${label}>
  ${levels.map((l, i) => html`<button type="button" key=${l.id} class=${levelClass(i, levels.length)} aria-pressed=${value === l.id ? 'true' : 'false'} onClick=${() => onPick(l.id)}>${l.name}</button>`)}
  ${more.map((l) => html`<button type="button" key=${l.id} class="level other" aria-pressed=${value === l.id ? 'true' : 'false'} onClick=${() => onPick(l.id)}>${l.name}</button>`)}
</div>`;
/** "Mar · about $18,900", or "10 times a year · about $900 each". */
export const about = (show) => { if (show.x === 0) return `${MONTHS[show.month]} · no sales`; const x = money(show.x >= 1000 ? Math.round(show.x / 100) * 100 : show.x); const each = show.days > 1 && show.perDay !== null ? `, ${money(show.perDay)} a day` : ''; return show.n > 1 ? `${show.n} times a year · about ${x} each${each}` : `${MONTHS[show.month]} · ${each ? `${count(Math.round(show.days), 'day')} · ` : ''}about ${x}${each}`; };
/** A show and its level, one line of a list. */
export const Row = ({ name, sub, children }) => html`<div class="row"><div class="who"><div class="strong">${name}</div>${sub && html`<div class="muted small">${sub}</div>`}</div>${children}</div>`;
/** The first few of a long list, and a button for the rest. */
export const Few = ({ all, first = 8, draw }) => {
  const [open, setOpen] = useState(false), hidden = all.length - first;
  return html`${(open ? all : all.slice(0, first)).map(draw)}${!open && hidden > 0 && html`<div class="row"><${Button} onClick=${() => setOpen(true)}>Show ${hidden} more<//></div>`}`;
};
export const day = (d) => `${MONTHS[Number(d.slice(5, 7)) - 1]} ${Number(d.slice(8))}`;

/** Twelve months, this season beside the last. Drawn as SVG so the page needs no inline styles. */
export const Bars = ({ months, before, height = 180 }) => {
  const most = Math.max(1, ...months, ...(before || [])), w = 480, step = w / 12, bar = before ? 12 : 16;
  const col = (v, x, fill) => { const h = Math.max(0, (v / most) * height); return h > 0 && html`<rect x=${x} y=${height - h} width=${bar} height=${h} rx="3" fill=${fill} />`; };
  return html`<div class="chart" aria-hidden="true"><svg viewBox=${`0 0 ${w} ${height}`} width="100%">
    ${months.map((v, i) => { const mid = step * i + step / 2; return html`<g key=${i}>${before && col(before[i], mid - bar - 1, '#94A0B2')}${col(v, before ? mid + 1 : mid - bar / 2, '#C2410C')}</g>`; })}
  </svg><div class="letters">${MONTHS.map((m) => html`<span key=${m}>${m[0]}</span>`)}</div></div>`;
};

const wide = (v, most) => ({ width: `${most > 0 ? Math.max(0, Math.min(1, v / most)) * 100 : 0}%` });
/** A bar whose end is lighter: the part that has nothing to be compared with. */
export const shaded = (now, same, way) => (same === null || same === undefined || same >= now || now <= 0 ? {} : { background: `linear-gradient(${way}, #C2410C ${(same / now) * 100}%, #E9A27F ${(same / now) * 100}%)` });
/** This season's bar with last season's under it, when there is one. same: how much of now can be compared. */
export const Pair = ({ now, same = null, before = null, most }) => html`<div class="mb" aria-hidden="true"><div class="hbar"><i style=${{ ...wide(now, most), ...shaded(now, same, 'to right') }}></i></div>${before !== null && html`<div class="hbar"><i class="was" style=${wide(before, most)}></i></div>`}</div>`;
export const OneBar = ({ value, most, was }) => html`<div class="hbar" aria-hidden="true"><i class=${was ? 'was' : ''} style=${wide(value, most)}></i></div>`;
/** A whole cut in two. */
export const Split = ({ share, kind = '' }) => html`<div class=${('stackbar ' + kind).trim()} aria-hidden="true"><i style=${{ flex: `${share} 1 0` }}></i>${share < 1 && html`<i style=${{ flex: `${1 - share} 1 0` }}></i>`}</div>`;
export const Badge = ({ state, level, children }) => { const i = state.levels.findIndex((l) => l.id === level); return i >= 0 && html`<span class=${'badge ' + levelClass(i, state.levels.length).replace('level', 'solid')}>${state.levels[i].name}${children}</span>`; };

const KIND = { service: 'Service', industry: 'Industry', realtor: 'Realtor', mall: 'Mall', other: 'Other' };
/** The same in plain words. */
export const nameOf = (state, level) => KIND[level] ?? state.levels.find((l) => l.id === level)?.name ?? 'Not sorted yet';
/** A show's tier, or what it is when it isn't a show. */
export const Kind = ({ state, level, children }) => (KIND[level] ? html`<span class="badge kind">${KIND[level]}${children}</span>` : html`<${Badge} state=${state} level=${level}>${children}<//>`);

// ---- a show in the wrong tier: its tier is a button wherever the show is, and the right one is the next tap ----
const IS_NOW = { service: 'a service event', industry: 'an industry event', realtor: 'a realtor event', mall: 'a mall event', other: 'not a show' };
/** Moves a show for good, says so, and offers to undo it. Then it looks for others like it, to ask about. r: { key, name, level }. */
export function move(app, r, to) {
  const was = app.state; app.asks = null; app.change((s) => setShow(s, r.key, to, 'you')); if (to === r.level) return;
  const said = { text: `${r.name} is now ${IS_NOW[to] ?? nameOf(was, to)}, in every season.`, undo: () => app.change((s) => putBack(s, r.key, was)) }, at = app.state; app.say(said);
  // after the change is on screen: it takes a moment
  setTimeout(() => { if (app.said !== said || app.state !== at) return; const asks = likeIt(at, r.key).filter((a) => !app.leftAlone.has(a.key)); if (asks.length) app.say({ ...said, asks }); }, 30);
}
/** A show's tier as a button. onTap(button): the button gets the keyboard back when the choices close. */
export const TierTag = ({ state, r, open, onTap, children }) => {
  const arrow = html`<svg width="10" height="7" viewBox="0 0 12 8" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M1.5 1.5L6 6l4.5-4.5" /></svg>`;
  return html`<button type="button" class="tag" aria-expanded=${open ? 'true' : 'false'} aria-label=${`${r.name} is ${nameOf(state, r.level)}. Change its tier`} onClick=${(e) => onTap(e.currentTarget)} onKeyDown=${(e) => { if (open && e.key === 'Escape') { e.stopPropagation(); onTap(e.currentTarget); } }}>${r.level === null ? html`<span class="badge kind">Not sorted yet${arrow}</span>` : html`<${Kind} state=${state} level=${r.level}>${arrow}<//>`}${children}</button>`;
};
/** The choices under it. from: the button that opened them. */
export const TierFix = ({ app, state, r, from, done }) => {
  const box = useRef(null), at = levelOf(app.state, r.key), rule = at?.by === 'rule' && ruleFor(app.state, r.key);
  const close = () => { done(); requestAnimationFrame(() => from?.isConnected && from.focus({ preventScroll: true })); };
  useLayoutEffect(() => { box.current.querySelector('[aria-pressed="true"], button').focus({ preventScroll: true }); box.current.scrollIntoView({ block: 'nearest' }); }, []);
  useEffect(() => { if (app.said) app.say(null); }, []); // the last message would cover the choices on a phone
  // what it is now is always one of the choices, so it can be seen and kept
  const more = OUT.some((o) => o.id === r.level) || !KIND[r.level] ? OUT : [...OUT, NOT_SHOWS.find((k) => k.id === r.level)];
  return html`<div class="fix" ref=${box} onKeyDown=${(e) => { if (e.key === 'Escape') { e.stopPropagation(); close(); } }}><p class="small"><strong>Tap the right one.</strong> <span class="muted">${at?.by === 'you' ? 'You picked this one.' : rule ? `Now it goes by your rule: “${rule.word}” in the name.` : at ? 'This one is our guess.' : ''}</span>${r.days > 1 && r.perDay > 0 && html`<span class="muted of">It sold ${money(r.perDay)} a day${r.dates === 1 ? ` over ${r.days} days` : ''}.</span>`}</p>
    <${LevelPicker} levels=${state.levels} more=${more} value=${r.level} label=${`Tier for ${r.name}`} onPick=${(id) => { move(app, r, id); close(); }} /></div>`;
};
/** What just happened, with a way to undo it, for a few seconds. */
export const Said = ({ app }) => html`<div role="status">${app.said && html`<div class="said-so" key=${app.said.text}><span>${app.said.text}</span><button type="button" onClick=${() => { const { undo } = app.said; app.say(null); undo(); }}>Undo</button>${app.said.asks && html`<button type="button" class="more" onClick=${() => { app.asks = app.said.asks; app.say(null); }}>${app.said.asks.length === 1 ? 'Check 1 like it' : `Check ${app.said.asks.length} like it`}</button>`}</div>`}</div>`;
/** The shows a change put in doubt, one tap each. Every answer is theirs for good, and teaches the next guess. */
export const Asks = ({ app }) => {
  const asks = app.asks, st = app.state, box = useRef(null), [said, setSaid] = useState({});
  const close = () => { for (const a of asks) if (!said[a.key]) app.leftAlone.add(a.key); app.asks = null; app.redraw(); };
  useLayoutEffect(() => { box.current.focus({ preventScroll: true }); const esc = (e) => { if (e.key === 'Escape') { e.stopPropagation(); close(); } }; addEventListener('keydown', esc, true); return () => removeEventListener('keydown', esc, true); });
  const title = `${asks.length === 1 ? 'Is this one' : 'Are these'} ${nameOf(st, asks[0].to)} too?`, left = asks.filter((a) => !said[a.key]).length;
  const button = (a, { id, name }, i) => html`<button type="button" key=${id} class=${levelClass(i, st.levels.length)} aria-pressed=${said[a.key] === id ? 'true' : 'false'} onClick=${() => { setSaid({ ...said, [a.key]: id }); app.change((s) => setShow(s, a.key, id, 'you')); }}>${name}</button>`;
  return html`<section class="asks" role="dialog" aria-label=${title} tabindex="-1" ref=${box}><div><h2>${title}</h2><p class="muted small">Going by what you picked. Nothing changes unless you tap it.</p></div>
    <div class="list">${asks.map((a) => html`<${Row} key=${a.key} name=${a.show.name} sub=${[whose(st, a.key), about(a.show), a.like === 'name' ? `A name like ${a.as}` : `Sells like your ${nameOf(st, a.to)} shows`].filter(Boolean).join(' · ')}><div class="seg levels" role="group" aria-label=${`Tier for ${a.show.name}`}>${st.levels.map((l, i) => button(a, l, i))}</div><//>`)}</div>
    <div class="split mid"><span class="muted small">${left === asks.length ? '' : left ? `${left} left` : 'Thanks. We\'ll remember.'}</span><${Button} kind=${left ? '' : 'primary'} onClick=${close}>${left === asks.length ? 'Not now' : 'Done'}<//></div></section>`;
};
/** One decimal, for orders per event. */
export const tenth = (n) => n.toLocaleString('en-US', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
/** The six numbers every tier and every season has: [name, where it is, how it is written]. */
export const NUMBERS = { worked: ['Events', (n) => n.toLocaleString('en-US')], sales: ['Sales', money], each: ['Event average', money], orders: ['Orders', (n) => n.toLocaleString('en-US')], per: ['Orders per event', tenth], average: ['Average order', money] };
export const written = (id, t) => (t[id] === null ? '–' : NUMBERS[id][1](t[id]));
/** The five numbers that say how it went, sales the biggest. all: the whole season. now and before: what can be compared. */
export const Figures = ({ all, now, before, year, upTo = 12, first = 'Sales' }) => {
  const whole = !now || now.sales === all.sales, one = (id, name) => html`<div key=${id} class=${id === 'sales' ? 'figure lead-figure' : 'figure'}><div class="muted">${name}</div><div class=${id === 'sales' ? 'total num' : 'stat num'}>${written(id, all)}</div>
    ${before && html`<div class="small">${id === 'sales' && !whole ? html`<${Change} now=${now.sales} before=${before.sales} /> <span class="muted">${span(upTo) || 'Compared'}: ${money(now.sales)}, was ${money(before.sales)}</span>`
      : html`<${Change} now=${now[id]} before=${before[id]} than=${year - 1} />${whole && before[id] !== null && now[id] !== before[id] && html` <span class="muted">was ${written(id, before)}</span>`}`}</div>`}</div>`;
  return html`<div class="figures">${one('sales', first)}${['worked', 'each', 'orders', 'average'].map((id) => one(id, NUMBERS[id][0]))}</div>`;
};

const Swatch = ({ fill }) => html`<svg width="12" height="12" aria-hidden="true"><rect width="12" height="12" rx="3" fill=${fill} /></svg>`;
export const Keys = ({ now, before }) => html`<div class="keys"><span><${Swatch} fill="#C2410C" />${now}</span>${before && html`<span><${Swatch} fill="#94A0B2" />${before}</span>`}</div>`;
