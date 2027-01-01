// A new file after the first time: what sorted itself, and the few worth a tap.
import { newYear, settle } from '../quiz.js';
import { html, useState, Button, LevelPicker, OUT, Row, whose, yearAt } from './parts.js';

const NUMBER = ['', 'One quick one', 'Two quick ones', 'Three quick ones', 'Four quick ones', 'Five quick ones'];

export const NewYear = ({ app }) => {
  const y = yearAt(app, app.state), [n] = useState(() => newYear(app.state, y)), [picks, setPicks] = useState({});
  const total = n.known + n.byName + n.guessed + n.ask.filter((a) => !app.state.shows[a.key]).length;
  const done = (to) => {
    app.change((s) => settle({ ...s, shows: { ...n.state.shows, ...s.shows } }, y, n.ask.map((a) => a.key), picks));
    app.added = null; app.go(to);
  };
  return html`<main>
    <div class="split big-head"><div><h1 tabindex="-1">${y} is in</h1><p class="lead">It sorted ${total - n.ask.length} of ${total} for you. ${n.ask.length ? `${NUMBER[n.ask.length]} left.` : 'Nothing to ask.'}</p></div>
      <${Button} kind="primary big" onClick=${() => done(`season/${y}`)}>See my ${y} season<//></div>
    ${n.ask.length > 0 && html`<div class="card warn list"><h2>${n.ask.length === 1 ? 'Is this right?' : 'Are these right?'}</h2>${n.ask.map((a) => html`<div class="ask-row" key=${a.key}><${Row} name=${a.show.name} sub=${[whose(app.state, a.key), a.why].filter(Boolean).join('. ')}><${LevelPicker} levels=${app.state.levels} more=${OUT} value=${picks[a.key] ?? a.level} label=${`Tier for ${a.show.name}`} onPick=${(id) => setPicks({ ...picks, [a.key]: id })} /><//></div>`)}</div>`}
    <div class="grid">${[['Remembered', n.known, 'Same shows, same tiers as before'], ['Sorted by name', n.byName, 'Service events, realtors and your own rules'], ['New, and guessed', n.guessed, 'From the answers you already gave']].map(([name, num, say]) => html`<div class="card" key=${name}><div class="muted">${name}</div><div class="stat num">${num}</div><div class="muted small">${say}</div></div>`)}</div>
    <div><${Button} onClick=${() => done('rules')}>See my tiers and rules<//></div>
  </main>`;
};
