// The pieces every screen shares.
import { html, render, useState, useEffect, useRef } from '../../vendor/preact-htm.js';
import { closed, seasonYears } from '../numbers.js';
import { divOfKey } from '../shows.js';
import { countIndustry } from '../state.js';
import { industrySum } from '../review.js';

export { html, render, useState, useEffect, useRef };

export const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
export const money = (n) => (n < 0 ? '−$' : '$') + Math.abs(Math.round(n)).toLocaleString('en-US');
export const signed = (n) => (n < 0 ? '−$' : '+$') + Math.abs(Math.round(n)).toLocaleString('en-US');
/** "+5.6%", or null when there is nothing to compare with. */
export const pct = (now, before) => {
  if (!(before > 0)) return null;
  const p = (now / before - 1) * 100;
  return (p < 0 ? '−' : '+') + Math.abs(p).toFixed(1) + '%';
};
export const count = (n, one, many = one + 's') => n.toLocaleString('en-US') + ' ' + (n === 1 ? one : many);

const Logo = () => html`<svg width="36" height="36" viewBox="0 0 32 32" aria-hidden="true"><rect width="32" height="32" rx="8" fill="#101828" /><rect x="7" y="17" width="4" height="8" rx="1.3" fill="#E4620D" /><rect x="14" y="12" width="4" height="13" rx="1.3" fill="#E4620D" /><rect x="21" y="7" width="4" height="18" rx="1.3" fill="#E4620D" /></svg>`;
export const Tick = () => html`<svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="#067647" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12.5l4.5 4.5L19 7.5" /></svg>`;

export const Button = ({ kind = '', children, ...rest }) => html`<button type="button" class=${('btn ' + kind).trim()} ...${rest}>${children}</button>`;

export const Header = ({ app, end }) => html`<header class="top">
  <a class="brand" href="#seasons"><${Logo} /><span>Event Analyzer</span></a>
  <${Nav} app=${app} />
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
export const Years = ({ app, year }) => html`<nav class="seg" aria-label="Season">${yearsOf(app.look()).map((y) => html`<a key=${y} href=${`#${app.at[0]}/${y}`} aria-current=${y === year ? 'page' : null}>${y}</a>`)}</nav>`;
/** What a division is called, or its number until it has a name. */
export const divName = (state, id) => { const i = state.divisions.findIndex((d) => d.id === id); return i < 0 ? '' : state.divisions[i].name || `Division ${i + 1}`; };
/** Which division a show is in, said only when more than one is on screen. */
export const whose = (state, key) => (state.divisions.length > 1 ? divName(state, divOfKey(key)) : '');
/** "A", "A and B", "A, B and C". */
export const listed = (names) => (names.length < 2 ? names.join('') : `${names.slice(0, -1).join(', ')} and ${names.at(-1)}`);
/** One division or all of them, the same pick on every screen. Nothing here with only one. */
const DivisionRow = ({ app }) => app.state.divisions.length > 1 && html`<div class="line divs" role="group" aria-label="Division"><span class="muted" aria-hidden="true">Division</span><div class="chips">
  ${[{ id: null, name: `All ${app.state.divisions.length}` }, ...app.state.divisions].map((d) => html`<button type="button" class="chip" key=${d.id} aria-pressed=${(app.div ?? null) === d.id ? 'true' : 'false'} onClick=${() => app.pick(d.id)}>${d.id ? divName(app.state, d.id) : d.name}</button>`)}</div></div>`;

const COUNT = [['all', 'All'], ['some', 'Some'], ['none', 'None']];
/** "3 of 19 industry events count in 2026.", or nothing when all of them do. For the paper report too. */
export function industrySay(app, year) {
  const which = app.state.industry, sum = which !== 'all' && industrySum(app.whole(), year);
  return !sum || !sum.all ? '' : !sum.on ? 'No industry events are counted.' : `${sum.on} of ${count(sum.all, 'industry event')} ${sum.on === 1 ? 'is' : 'are'} counted.`;
}
/** Industry events: all of them count, some, or none. Only there for someone who has any. */
const IndustryPick = ({ app }) => {
  const st = app.state, y = yearAt(app), sum = industrySum(app.whole(), y); if (!sum) return null;
  const some = st.industry === 'some', set = (which) => { app.change((s) => countIndustry(s, which)); };
  return html`<div class="line divs"><span class="muted" id="count-industry">Industry events</span><div class="seg" role="group" aria-labelledby="count-industry">${COUNT.map(([id, name]) => html`<button type="button" key=${id} aria-pressed=${st.industry === id ? 'true' : 'false'} onClick=${() => set(id)}>${name}</button>`)}</div>
    ${st.industry !== 'all' && html`<span class="muted small">${sum.on ? `${sum.on} of ${sum.all} counted` : 'None counted'}</span>`}
    ${some && html`<${Button} kind="link" onClick=${() => { app.toIndustry = true; app.go(`shows/${y}`); }}>${sum.fresh ? `Pick which ones (${sum.fresh} new)` : 'Pick which ones'}<//>`}</div>`;
};
/** What every screen counts: which divisions, and industry events or not. */
export const Divisions = ({ app }) => html`<${DivisionRow} app=${app} /><${IndustryPick} app=${app} />`;

/** "Jan to Nov", or "" for a whole year. */
export const span = (upTo) => (upTo === 12 ? '' : upTo === 1 ? 'Jan' : `Jan to ${MONTHS[upTo - 1]}`);

const Nav = ({ app }) => {
  const years = app.state ? yearsOf(app.state) : [];
  if (!years.length || !app.begun()) return null; // first things first
  const here = app.at[0] === 'report' ? 'season' : app.at[0] || 'seasons', y = yearAt(app);
  return html`<nav class="seg main-nav" aria-label="Main">${[['seasons', 'My seasons'], [`season/${y}`, 'Overview'], [`shows/${y}`, 'By event'], [`campaigns/${y}`, 'Campaigns'], ['rules', 'Rules']].map(([to, name]) => html`<a key=${name} href=${'#' + to} aria-current=${here === to.split('/')[0] ? 'page' : null}>${name}</a>`)}</nav>`;
};

/** A question or a warning at the top of the page. */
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

export const Title = ({ children, lead, end }) => html`<div class="split"><div><h1 tabindex="-1">${children}</h1>${lead && html`<p class="lead">${lead}</p>`}</div>${end}</div>`;

export const Footer = () => html`<footer>A free gift from Alan Hernandez. Not made by Vector Marketing or CUTCO. <a href="privacy.html">Privacy</a></footer>`;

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
export const about = (show) => { if (show.x === 0) return `${MONTHS[show.month]} · no sales`; const x = money(show.x >= 1000 ? Math.round(show.x / 100) * 100 : show.x); return show.n > 1 ? `${show.n} times a year · about ${x} each` : `${MONTHS[show.month]} · about ${x}`; };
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
export const Split = ({ share, kind = '' }) => html`<div class=${('stackbar ' + kind).trim()} aria-hidden="true"><i style=${{ flex: `${share} 1 0` }}></i><i style=${{ flex: `${1 - share} 1 0` }}></i></div>`;
export const Badge = ({ state, level }) => { const i = state.levels.findIndex((l) => l.id === level); return i >= 0 && html`<span class=${'badge ' + levelClass(i, state.levels.length).replace('level', 'solid')}>${state.levels[i].name}</span>`; };

const Swatch = ({ fill }) => html`<svg width="12" height="12" aria-hidden="true"><rect width="12" height="12" rx="3" fill=${fill} /></svg>`;
export const Keys = ({ now, before }) => html`<div class="keys"><span><${Swatch} fill="#C2410C" />${now}</span>${before && html`<span><${Swatch} fill="#94A0B2" />${before}</span>`}</div>`;
