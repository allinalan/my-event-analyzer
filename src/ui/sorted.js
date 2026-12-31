// Everything has a level: what went where.
import { season, seasonYears } from '../numbers.js';
import { GROUPS, levelOf, showList, worked } from '../shows.js';
import { startQuiz, keepQuiz, fiveMore } from '../quiz.js';
import { html, Button, count, leadOf, whose } from './parts.js';

export const Sorted = ({ app }) => {
  const s = app.state, shows = showList(s), years = seasonYears(s), latest = leadOf(s), all = Object.values(s.events).filter(worked).length;
  const at = (id) => shows.filter((x) => levelOf(s, x.key)?.level === id), last = s.levels.at(-1);
  const groups = GROUPS.map((g) => { const lines = years.flatMap((y) => season(s, y).byLevel.filter((l) => l.id === g)); return lines.length && { label: lines[0].label, n: lines.reduce((t, l) => t + l.count, 0) }; }).filter(Boolean);
  return html`<main>
    <div class="split big-head"><div><h1 tabindex="-1">All ${count(all, 'event')} are sorted</h1><p class="lead">We'll remember this. Next year you're only asked about what changed.</p></div>
      <${Button} kind="primary big" onClick=${() => app.go(`season/${latest}`)}>See my ${latest} season<//></div>
    <div class="grid">
      ${s.levels.slice(0, -1).map((l) => { const list = at(l.id); return html`<div class="card" key=${l.id}><h2>${l.name}</h2>${list.slice(0, 12).map((x) => html`<div class="pair" key=${x.key}><span>${x.name}${whose(s, x.key) && html` <span class="muted small">${whose(s, x.key)}</span>`}</span></div>`)}${list.length > 12 && html`<div class="pair muted">and ${list.length - 12} more</div>`}${!list.length && html`<div class="pair muted">None yet</div>`}</div>`; })}
      <div class="card"><h2>Everything else</h2><div class="pair"><span>${last.name}</span><strong>${count(at(last.id).length, 'show')}</strong></div>${groups.map((g) => html`<div class="pair" key=${g.label}><span>${g.label}</span><strong>${count(g.n, 'event')}</strong></div>`)}</div>
    </div>
    ${shows.length > 0 && html`<div class="line"><${Button} onClick=${() => { app.change((x) => ({ ...x, quiz: keepQuiz(fiveMore(startQuiz(x))) })); app.go('quiz'); }}>Ask me 5 more<//><${Button} onClick=${() => app.go('rules')}>See or change a level<//></div>`}
  </main>`;
};
