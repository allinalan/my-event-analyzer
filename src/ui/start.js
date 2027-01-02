import { html, Backup, Header, Fine, HERE, Button, Keys, Tick, Bars, Change, money } from './parts.js';

// made-up numbers, only to show what a season looks like
const NOW = [33025, 28265, 83565, 29815, 18045, 26940, 13185, 23165, 82065, 62875, 63655, 13950];
const LAST = [22870, 26680, 75980, 36593, 22233, 24603, 19053, 18543, 85903, 52530, 56370, 11750];
const sum = (a) => a.reduce((x, y) => x + y, 0);

export const Start = ({ app }) => {
  // the way they chose before; Google when there is one
  const kind = app.where === 'device' || !app.google ? 'device' : 'drive', open = () => app.open(kind);
  return html`
  <${Header} app=${app} end=${html`<${Button} disabled=${app.busy} onClick=${open}>Open my seasons<//>`} />
  <main class="hero">
    <div class="say">
      <h1 tabindex="-1">See your whole show season in one place</h1>
      <p class="lead">Drop in your VectorConnect file, tap through about ten shows, and every season stays saved.</p>
      ${app.problem && html`<p class="card warn" role="alert">${app.problem}</p>`}
      ${app.fromBackup && html`<p class="card strong" role="status">Your backup is ready. Pick where to keep it.</p>`}
      <${Button} kind="primary big" disabled=${app.busy} onClick=${open}>${app.busy ? 'Opening…' : 'Start my copy'}<//>
      <p class="muted small">${kind === 'drive' ? 'You sign in with Google, and it makes one private file in your own Google Drive.' : `It stays in this browser, on ${HERE}.`}</p>
      <div class="line">
        ${kind === 'drive' && html`<${Button} kind="plain" disabled=${app.busy} onClick=${() => app.open('device')}>Keep it on ${HERE}<//>`}
        <${Backup} app=${app} kind="plain" />
      </div>
      <div class="ticks">
        <span><${Tick} />Free, with nothing to install</span>
        <span><${Tick} />Only you can see your numbers</span>
        <span><${Tick} />No AI reads your numbers</span>
      </div>
    </div>
    <div class="card show stack" role="img" aria-label="An example season: sales by month, this year beside last year">
      <div class="split"><div><div class="muted small">An example season</div><div class="big-number">${money(sum(NOW))}</div></div><${Change} now=${sum(NOW)} before=${sum(LAST)} /></div>
      <${Bars} months=${NOW} before=${LAST} />
      <${Keys} now="This year" before="Last year" />
    </div>
    <section class="know true" aria-labelledby="true-h">
      <h2 id="true-h">This is only as accurate as your file and your tiers</h2>
      <p>It shows what VectorConnect had <strong>the day you exported it</strong>. Late orders and returns won't be there until you add a fresh file.</p>
      <p>Tiers you don't pick are <strong>our best guess</strong>, so look them over. A wrong one takes two taps to fix. The year-end pace is a guess too.</p>
    </section>
    <section class="know" aria-labelledby="yours-h">
      <h2 id="yours-h">Your numbers stay with you</h2>
      <dl>
        <div><dt>${app.google ? 'You pick where they live' : 'They stay right here'}</dt><dd>${app.google ? `In your own Google Drive, or only on ${HERE}.` : `Only on ${HERE}.`} We have no server, so nothing is sent to us.</dd></div>
        <div><dt>No one else gets them</dt><dd>Alan and All In Automation made this page, and even they can't see your numbers. Nobody can, unless you share your file.</dd></div>
        <div><dt>You're in control</dt><dd>Delete them anytime. The Privacy page shows how. On a shared computer, save a backup, then clear this site's data in the browser before you leave.</dd></div>
      </dl>
    </section>
  </main>
  <${Fine} />`;
};
