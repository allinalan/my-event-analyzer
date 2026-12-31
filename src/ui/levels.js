// What they call their shows: two to five names, best at the top.
import { FEWEST_LEVELS, MOST_LEVELS, setLevels } from '../state.js';
import { html, useState, Button, levelClass } from './parts.js';

const SETS = [['Elite', 'Key', 'Traditional'], ['Top Crown', 'Crown', 'Key', 'Local'], ['A', 'B', 'C']];
const Cross = () => html`<svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true"><path d="M3 3l10 10M13 3L3 13" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" /></svg>`;

export const Levels = ({ app }) => {
  const [rows, setRows] = useState(app.state.levels), [problem, setProblem] = useState(null), n = rows.length;
  const change = (next) => { setRows(next); setProblem(null); };
  const next = () => {
    const names = rows.map((r) => r.name.trim().toLowerCase());
    if (names.includes('')) return setProblem('Give every level a name, or remove it.');
    if (new Set(names).size < n) return setProblem('Two levels have the same name.');
    app.change((s) => setLevels(s, rows)); app.go('quiz');
  };
  const hint = (i) => (i === 0 ? 'Best shows' : i === n - 1 ? 'Everything else' : i === 1 ? 'Next best' : 'After that');
  return html`<main>
    <div class="big-head"><div class="step">First, your words</div><h1 tabindex="-1">What do you call your shows?</h1><p class="lead">Best at the top. Two to five levels, whatever you use.</p></div>
    <div class="cols">
      <div class="card main stack">
        ${rows.map((r, i) => html`<div class="name-row" key=${i}><span>${hint(i)}</span><div>
          <input type="text" class="field" aria-label=${`Name for level ${i + 1}`} placeholder="Type a name" maxlength="24" value=${r.name} onInput=${(e) => change(rows.map((x, j) => (j === i ? { ...x, name: e.target.value } : x)))} onKeyDown=${(e) => { if (e.key === 'Enter') next(); }} />
          ${n > FEWEST_LEVELS && html`<${Button} kind="cross" aria-label=${`Remove ${r.name || 'level ' + (i + 1)}`} onClick=${() => change(rows.filter((_, j) => j !== i))}><${Cross} /><//>`}</div></div>`)}
        ${n < MOST_LEVELS && html`<div><${Button} onClick=${() => change([...rows.slice(0, -1), { name: '' }, rows.at(-1)])}>Add a level<//></div>`}
        <div class="row"><span class="muted">Or use one of these</span>${SETS.map((set) => html`<${Button} kind="slim" key=${set[0]} onClick=${() => change(set.map((name, i) => ({ id: app.state.levels[i]?.id, name })))}>${set.join(', ')}<//>`)}</div>
      </div>
      <div class="card side stairs" aria-hidden="true">${rows.map((r, i) => html`<div key=${i} class=${levelClass(i, n).replace('level', 'solid')} style=${{ width: Math.round(44 + (56 * i) / (n - 1)) + '%' }}>${r.name || `Level ${i + 1}`}</div>`)}</div>
    </div>
    ${problem && html`<p class="card warn" role="alert">${problem}</p>`}
    <div class="split"><${Button} kind="big quiet" onClick=${() => app.go('add')}>Back<//><${Button} kind="primary big" onClick=${next}>Next<//></div>
  </main>`;
};
