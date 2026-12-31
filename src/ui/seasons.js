// Every season they've added, newest first, and where it is all kept.
import { overdue, season } from '../numbers.js';
import { toSheets } from '../excel-out.js';
import { undoLast } from '../state.js';
import { html, Backup, Bars, Button, Change, Title, count, day, money, span, today, yearsOf } from './parts.js';

export const Seasons = ({ app }) => html`<main>
  <${Title} lead="Everything you've added, still here." end=${html`<a class="btn primary" href="#add">Add new file</a>`}>My seasons<//>
  <div class="grid">${yearsOf(app.state).map((y) => {
    const s = season(app.state, y), a = s.against;
    return html`<section class="card stack" key=${y}>
      <div class="split mid"><h2 class="year">${y}</h2>${a ? html`<span><${Change} now=${a.now.sales} before=${a.before.sales} />${a.upTo < 12 && html` <span class="muted small">${span(a.upTo)}</span>`}</span>` : html`<span class="muted small">${app.state.seasons[y - 1] ? 'Too early to compare' : 'First season'}</span>`}</div>
      <div><div class="big-number num">${money(s.sales)}</div><div class="muted">${count(s.worked, 'event')}, ${count(s.orders, 'order')}</div>
        <div class="muted small">${overdue(app.state, y, today()) ? html`<strong>Add a fresh ${y} file to finish it.</strong>` : `File from ${day(app.state.seasons[y].asOf)}, ${app.state.seasons[y].asOf.slice(0, 4)}`}</div></div>
      <${Bars} months=${s.months} />
      <a class="btn" href=${`#season/${y}`}>Open ${y} review</a></section>`;
  })}</div>
  <${Kept} app=${app} />
</main>`;

const at = (t) => t.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });
/** Where the seasons live, and the ways to take a copy away. */
const Kept = ({ app }) => {
  const excel = async () => { try { await window.writeXlsxFile(toSheets(app.state)).toFile('My Event Analyzer.xlsx'); } catch (e) { app.tell(e); } };
  const undo = async () => {
    const y = app.state.undo.years.join(' and ');
    if (!await app.confirm({ title: 'Undo your last upload?', text: `${y} goes back to how it was before your last file. Your levels, rules and booth costs stay.`, yes: 'Undo it', no: 'Keep it' })) return;
    app.change(undoLast); if (!yearsOf(app.state).length) app.go('add');
  };
  return html`<div class="card split mid">
    <div class="where">${app.store.kind === 'drive' ? html`<h2>My Event Analyzer, in your Google Drive</h2><p class="muted">${app.savedAt && `Last saved today at ${at(app.savedAt)}. `}Open it from any computer or phone.</p>`
      : html`<h2>Kept on this computer</h2><p class="muted">This lives on this computer only. Browsers can clear it, so keep the backup file.</p>`}</div>
    <div class="line"><${Button} onClick=${excel}>Download to Excel<//>
      ${app.state.undo && html`<${Button} onClick=${undo}>Undo last upload<//>`}
      <${Button} kind=${app.backupDue ? 'primary' : ''} onClick=${app.saveBackup}>Save my backup file<//><${Backup} app=${app} />
      ${app.google && app.store.kind === 'device' && html`<${Button} onClick=${app.toDrive}>Keep it in Google Drive instead<//>`}</div>
  </div>`;
};
