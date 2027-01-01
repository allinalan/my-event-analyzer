// Files & settings, the files half: every season they've added, newest first, and where it is all kept.
import { divsIn, overdue, season } from '../numbers.js';
import { savedOn } from '../review.js';
import { toSheets } from '../excel-out.js';
import { undoLast } from '../state.js';
import { html, Backup, Bars, Button, Change, DivisionRow, Settings, count, day, divName, money, span, today, yearsOf } from './parts.js';

const dated = (d) => `${day(d)}, ${d.slice(0, 4)}`;
export const Seasons = ({ app }) => { const st = app.look(); return html`<main>
  <${Settings} app=${app} end=${html`<a class="btn primary" href="#add">Add new file</a>`} />
  <div class="part"><div class="head split mid"><div><h2>My seasons</h2><p class="muted small">Every file you've added. A new one never erases a year.</p></div>${app.state.divisions.length > 1 && html`<a class="link" href="#add">Edit divisions</a>`}</div><${DivisionRow} app=${app} /></div>
  <div class="grid">${yearsOf(st).map((y) => {
    const s = season(st, y), a = s.against, saved = savedOn(st, y), n = divsIn(st, y).length;
    return html`<section class="card stack" key=${y}>
      <div class="split mid"><h2 class="year">${y}</h2>${a ? html`<span><${Change} now=${a.now.sales} before=${a.before.sales} />${a.upTo < 12 && html` <span class="muted small">${span(a.upTo)}</span>`}</span>` : html`<span class="muted small">${divsIn(st, y - 1).length ? 'Too early to compare' : 'First season'}</span>`}</div>
      <div><div class="big-number num">${money(s.sales)}</div><div class="muted">${count(s.worked, 'event')}, ${count(s.orders, 'order')}${n > 1 && `, ${n} divisions`}</div>
        <div class="muted small">${overdue(st, y, today()) ? html`<strong>Add a fresh ${y} file to finish it.</strong>` : saved.length > 1 ? `Files from ${dated(saved[0])} to ${dated(saved.at(-1))}` : `File${n > 1 ? 's' : ''} from ${dated(saved[0])}`}</div></div>
      <${Bars} months=${s.months} />
      <a class="btn" href=${`#season/${y}`}>Open ${y} review</a></section>`;
  })}</div>
  <${Kept} app=${app} />
</main>`; };

const at = (t) => t.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });
/** Where the seasons live, and the ways to take a copy away. */
const Kept = ({ app }) => {
  const excel = async () => { try { await window.writeXlsxFile(toSheets(app.state)).toFile('My Event Analyzer.xlsx'); } catch (e) { app.tell(e); } };
  const undo = async () => {
    const { years, div } = app.state.undo, y = `${app.state.divisions.length > 1 && div ? `${divName(app.state, div)} ` : ''}${years.join(' and ')}`;
    if (!await app.confirm({ title: 'Undo your last upload?', text: `${y} goes back to how it was before your last file. Your tiers, rules and booth costs stay.`, yes: 'Undo it', no: 'Keep it' })) return;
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
