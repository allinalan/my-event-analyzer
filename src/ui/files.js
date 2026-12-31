// Adding files: how to get one, a place for each year, and what each file did.
import { FileProblem, WRONG, readExport } from '../export.js';
import { closed, finished } from '../numbers.js';
import { worked, showList } from '../shows.js';
import { addFile, removeSeason, takeOut } from '../state.js';
import { html, useState, Backup, Button, FilePick, Title, count, day, today as todayHere } from './parts.js';

const LONG = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const range = (y) => `Enter Dates: ${y}-01-01 to ${y}-12-31`;

/** The years to ask for, and what to pick in VectorConnect for each. In January "Year-to-Date" has just started over, so last year leads. */
export function yearSlots(today, has = []) {
  const y = Number(today.slice(0, 4)), january = today.slice(5, 7) === '01';
  const slots = january
    ? [{ year: y - 1, period: 'Last Year', note: 'Last year' }, { year: y - 2, period: range(y - 2), note: 'The year before' }, { year: y, period: 'Year-to-Date', note: 'Just started. Add it later.' }]
    : [{ year: y, period: 'Year-to-Date', note: 'This year' }, { year: y - 1, period: 'Last Year', note: 'Last year' }, { year: y - 2, period: range(y - 2), note: 'If you have it' }];
  return [...slots, ...has.filter((h) => !slots.some((s) => s.year === h)).sort((a, b) => b - a).map((h) => ({ year: h, period: range(h), note: '' }))];
}

/** What is here for a year: how many events, which dates, and a warning when part of it looks missing. */
export function yearLine(state, year, today) {
  const list = Object.values(state.events).filter((e) => e.year === year);
  const from = list.map((e) => e.start).sort()[0], to = list.map((e) => e.end).sort().at(-1), first = Math.min(...list.filter(worked).map((e) => e.month)), last = Math.max(...list.map((e) => e.month));
  const asOf = state.seasons[year]?.asOf, over = closed(state, year);
  let warn = null;
  if (first >= 3 && first < 12) warn = `Starts in ${LONG[first]}. Did you pick the whole year?`;
  else if (year < Number(today.slice(0, 4)) && over < 12) warn = `Saved in ${LONG[Number(asOf.slice(5, 7)) - 1]} ${asOf.slice(0, 4)}, so the rest of that year is missing. Export it again.`;
  else if (over - last > 3 || finished(state, year) < over) warn = `Nothing after ${LONG[last]}. Did you pick the whole year?`;
  return { text: `${count(list.length, 'event')}, ${day(from < `${year}` ? `${year}-01-01` : from)} to ${day(to)}`, warn };
}

/** The rows of the first sheet. Anything that isn't a sheet is the wrong file. */
async function rowsOf(file) {
  try { return (await window.readXlsxFile(file))[0].data; } catch { throw new FileProblem(WRONG); }
}

export const Add = ({ app }) => {
  const [notes, setNotes] = useState([]), [over, setOver] = useState(false), [reading, setReading] = useState(false);
  const today = todayHere(), years = Object.keys(app.state.seasons).map(Number);
  const here = years.filter((y) => Object.values(app.state.events).some((e) => e.year === y));

  async function read(files) {
    setReading(true); setNotes([]);
    const said = [], tell = (n) => { said.push(n); setNotes([...said]); };
    for (const file of files) {
      try {
        const got = readExport(await rowsOf(file)), { doubt } = addFile(app.state, got).summary;
        if (doubt && !await app.confirm(doubt === 'division'
          ? { title: 'Is this the same division?', text: 'Most of the events already here for those dates aren\'t in this file.', yes: 'Yes, add it', no: 'No, leave it out' }
          : { title: 'This file is older', text: `It was exported ${day(got.exported)}, before the one you already added. It would put older numbers back.`, yes: 'Use it anyway', no: 'Keep what\'s here' })) { tell({ name: file.name, text: 'Left out. Nothing here changed.' }); continue; }
        // worked out after the answer: something else can have changed while the question was up
        const { state, summary } = addFile(app.state, got);
        app.change(state); app.added = Math.max(app.added ?? 0, ...got.years);
        tell({ name: file.name, text: `Added ${got.years.join(' and ')}: ${count(summary.added, 'new event')}${summary.updated ? `, ${summary.updated} brought up to date` : ''}.` });
        if (summary.missing.length) tell({ warn: true, missing: summary.missing, name: '', text: `${count(summary.missing.length, 'event')} from your last file ${summary.missing.length === 1 ? 'isn\'t' : 'aren\'t'} in this one. We kept ${summary.missing.length === 1 ? 'it' : 'them'}.` });
      } catch (e) {
        if (!e.say) console.error(e);
        tell({ warn: true, name: file.name, text: e.say || 'Something in this file couldn\'t be read. Export it again and drop it in untouched.' });
      }
    }
    setReading(false);
  }
  const drop = (e) => { e.preventDefault(); setOver(false); const files = [...e.dataTransfer.files]; if (files.length) read(files); };
  const remove = async (y) => {
    if (!await app.confirm({ title: `Take ${y} out?`, text: `Its ${count(Object.values(app.state.events).filter((e) => e.year === y).length, 'event')} and booth costs go. Your levels stay, and you can drop the file in again.`, yes: 'Take it out', no: 'Keep it' })) return;
    app.change((s) => removeSeason(s, y)); setNotes([]);
  };
  // the first time every show gets sorted; after that only what's new
  const next = () => app.go(app.state.quiz ? 'quiz' : !Object.keys(app.state.shows).length ? (showList(app.state).length ? 'levels' : 'sorted') : app.added || !app.sorted() ? `new/${here.includes(app.added) ? app.added : Math.max(...here)}` : 'seasons');

  return html`<main class=${over ? 'over' : ''} onDrop=${drop} onDragOver=${(e) => { e.preventDefault(); if (!over) setOver(true); }} onDragLeave=${(e) => { if (!e.currentTarget.contains(e.relatedTarget)) setOver(false); }}>
    <${Title} lead="One file for each year. ${yearSlots(today)[0].note === 'Last year' ? 'Start with last year, since this one just began.' : 'Start with this year, then do last year.'}">Add your events<//>
    <div class=${here.length ? 'cols has' : 'cols'}>
      <div class="card main stack"><${HowTo} slots=${yearSlots(today)} /></div>
      <div class="card side stack">
        <div><h2>Drop each year here</h2><p class="muted">Any order. It reads the year from the file.</p></div>
        ${yearSlots(today, here).map(({ year, note, period }) => {
          const has = here.includes(year), line = has && yearLine(app.state, year, today);
          return html`<div class=${has ? 'slot has' : 'slot'} key=${year}><div><div class="year">${year}</div>
            <div class=${has ? 'small up wrap' : 'small muted'}>${has ? line.text : note}</div>${has && line.warn && html`<div class="small">${line.warn}</div>`}${!has && html`<div class="small muted">Pick <strong>${period}</strong></div>`}</div>
            ${has && html`<${Button} kind="slim" aria-label=${`Remove ${year}`} onClick=${() => remove(year)}>Remove<//>`}</div>`;
        })}
        <${FilePick} label=${reading ? 'Reading…' : 'Choose files'} say="Choose files" accept=".xlsx" multiple onFiles=${read} kind=${here.length ? '' : 'primary'} />
        <div aria-live="polite" class="stack tight">${notes.map((n, i) => html`<div class=${n.warn ? 'note warn' : 'note'} key=${i}>${n.name && html`<strong>${n.name}</strong>${' '}`}${n.text}
          ${n.missing && html`<div class="muted">${names(app.state, n.missing)}</div><${Button} kind="slim" onClick=${() => { app.change((s) => takeOut(s, n.missing)); setNotes(notes.filter((x) => x !== n)); }}>Take ${n.missing.length === 1 ? 'it' : 'them'} out<//>`}</div>`)}</div>
        ${here.length > 0 && html`<${Button} kind="primary" disabled=${reading} onClick=${next}>Sort my shows<//>`}
        <p class="muted small">New files add to what's here. They never erase a year.</p>
        ${!here.length && html`<${Backup} app=${app} kind="plain" />`}
      </div>
    </div>
  </main>`;
};

const names = (state, ids) => { const n = ids.map((id) => state.events[id]?.name).filter(Boolean); return n.slice(0, 4).join(', ') + (n.length > 4 ? ` and ${n.length - 4} more` : ''); };

const Dot = ({ n }) => html`<span class="dot">${n}</span>`;
const Down = () => html`<svg width="12" height="8" viewBox="0 0 12 8" aria-hidden="true"><path d="M1 1l5 5 5-5" fill="none" stroke="#66666B" stroke-width="2" /></svg>`;

const HowTo = ({ slots }) => html`
  <div><h2>Get the file from VectorConnect</h2><p class="muted">Open Events, then Eventalytics, then Event Sales.</p></div>
  <div class="vc" role="img" aria-label="The Event Sales box in VectorConnect with the five places to click, numbered in order">
    <div class="vc-top">Event Sales</div>
    <div class="vc-fields">${[['Select period', slots[0].period], ['Event Type(s)', 'Traditional, Mall Display, Service'], ['Division', 'Your division']].map(([label, value], i) => html`<div key=${i}><span class="mark"><${Dot} n=${i + 1} />${label}</span><span class="vc-box"><span>${value}</span><${Down} /></span></div>`)}</div>
    <div class="vc-do"><span class="mark"><${Dot} n=4 /><span class="vc-go">Get Data</span></span><span class="mark"><${Dot} n=5 /><span class="vc-go">Export</span></span></div>
  </div>
  <ol class="steps">${[
    ['Pick the year', html`<strong>${slots[0].period}</strong> for ${slots[0].year}. <strong>${slots[1].period}</strong> for ${slots[1].year}.`],
    ['Check every event type', 'Tick them all, so nothing is missing.'],
    ['Pick your division', 'Leave Region, Coordinator and Rep empty.'],
    ['Get Data', 'Wait for the list to fill in.'],
    ['Export', 'Then drop the file on this page.'],
  ].map(([head, text], i) => html`<li key=${i}><${Dot} n=${i + 1} /><span><span class="strong">${head}</span><span class="small">${text}</span></span></li>`)}</ol>`;
