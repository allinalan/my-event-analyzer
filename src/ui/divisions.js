// More than one division: which one a file is, and a table of what is here for each.
import { divOf } from '../shows.js';
import { nameDivision, removeDivision } from '../state.js';
import { html, useEffect, useRef, useState, Button, Typed, count, divName, yearsOf } from './parts.js';
import { yearLine } from './files.js';

/** The names someone can't use again. */
const taken = (state, name, but) => state.divisions.some((d) => d.id !== but && divName(state, d.id).toLowerCase() === name.trim().toLowerCase());

/** The file doesn't say its division, so they do, once. The first time there are two, both get a name. */
export const WhichDivision = ({ app, ask }) => {
  const st = app.state, { name, got, ids, more } = ask.file, unnamed = st.divisions.length === 1 && !st.divisions[0].name;
  const [adding, setAdding] = useState(false), [first, setFirst] = useState(''), [fresh, setFresh] = useState(''), [problem, setProblem] = useState(null);
  const big = [...got.events].sort((a, b) => b.sales.total - a.sales.total)[0]?.name;
  const add = () => {
    if (!fresh.trim() || (unnamed && !first.trim())) return setProblem(unnamed ? 'Give both of them a name.' : 'Give it a name.');
    if (unnamed ? first.trim().toLowerCase() === fresh.trim().toLowerCase() : taken(st, fresh)) return setProblem(unnamed ? 'Give them two different names.' : `You already have a division called ${fresh.trim()}.`);
    ask.done({ name: fresh, first: unnamed ? first : null });
  };
  const at = useRef(null); useEffect(() => { if (adding) at.current?.querySelector('input').focus(); }, [adding]);
  const field = (label, value, set) => html`<label class="ask-name"><span>${label}</span><input type="text" class="field" maxlength="30" value=${value} onInput=${(e) => { set(e.target.value); setProblem(null); }} onKeyDown=${(e) => { if (e.key === 'Enter') add(); }} /></label>`;
  return html`<section class="ask" role="alert"><div class="card warn stack">
    <div><h2>Which division is this file?</h2><p class="muted wrap-any">${name} has ${count(got.events.length, 'event')} from ${got.years.join(' and ')}${big ? `, like ${big}` : ''}. The file doesn't say its division. When you add it again, we'll know it by its event numbers.</p>
      ${more && html`<p class="wrap-any"><strong>It has ${more.known} of ${unnamed ? 'the events already here' : `${divName(st, more.div)}'s events`}, and ${count(more.extra, 'other')}.</strong> If you left Division empty in VectorConnect, leave this file out. Then pick one division there and export it again.</p>`}</div>
    ${!adding ? html`<div class="chips">${ids.map((id) => html`<button type="button" class="chip" key=${id} onClick=${() => ask.done({ div: id })}>${unnamed ? 'The same one as before' : divName(st, id)}</button>`)}<button type="button" class="chip dashed" onClick=${() => setAdding(true)}>+ A new division</button></div>`
      : html`<div class="line ends" ref=${at}>${unnamed && field('The one already here is called', first, setFirst)}${field(unnamed ? 'This new one is called' : 'What is it called?', fresh, setFresh)}<${Button} kind="primary" onClick=${add}>Add it<//></div>`}
    ${problem && html`<p class="small down wrap" role="alert">${problem}</p>`}
    <div class="line">${adding && html`<${Button} kind="link" onClick=${() => { setAdding(false); setProblem(null); }}>Back<//>`}<${Button} kind="link" onClick=${() => ask.done(false)}>Leave this file out<//></div>
  </div></section>`;
};

/** Every division and what it has for each year. Edit opens the ways to rename it, or take something out. */
export const ByDivision = ({ app, today, remove }) => {
  const st = app.state, [open, setOpen] = useState(null), [problem, setProblem] = useState(null), years = yearsOf(st);
  const has = (id, y) => Object.values(st.events).some((e) => e.year === y && divOf(e) === id);
  const rename = (id) => (text) => {
    const to = text.trim(); if (!to || to === divName(st, id)) return setProblem(null);
    if (taken(st, to, id)) return setProblem(`You already have a division called ${to}.`);
    setProblem(null); app.change((s) => nameDivision(s, id, to));
  };
  const drop = async (id) => {
    const n = Object.values(st.events).filter((e) => divOf(e) === id).length;
    if (await app.confirm({ title: `Remove ${divName(st, id)}?`, text: `All ${count(n, 'event')} in it go, every year, with its levels and booth costs. Your other divisions stay.`, yes: 'Remove it', no: 'Keep it' })) { setOpen(null); app.change((s) => removeDivision(s, id)); }
  };
  return html`<div class="card table"><table class="t files"><thead><tr><th scope="col">Division</th>${years.map((y) => html`<th scope="col" key=${y}>${y}</th>`)}<th></th></tr></thead>
    <tbody>${st.divisions.flatMap(({ id }) => [html`<tr key=${id}><th scope="row" class="strong">${divName(st, id)}</th>
      ${years.map((y) => { const line = has(id, y) && yearLine(st, y, today, id); return html`<td key=${y} data-label=${y}>${line ? html`<div><span class="up">✓ ${count(line.count, 'event')}</span>${line.warn && html`<div class="small muted">${line.warn}</div>`}</div>` : html`<span class="muted">Not added yet</span>`}</td>`; })}
      <td class="r"><${Button} kind="slim" aria-expanded=${open === id ? 'true' : 'false'} aria-label=${`Edit ${divName(st, id)}`} onClick=${() => { setProblem(null); setOpen(open === id ? null : id); }}>${open === id ? 'Close' : 'Edit'}<//></td></tr>`,
    open === id && html`<tr key=${`${id} edit`} class="edit"><td colspan=${years.length + 2}><div class="line ends">
      <label class="ask-name"><span>Name</span><${Typed} maxlength="30" value=${divName(st, id)} onKeep=${rename(id)} /></label>
      ${years.filter((y) => has(id, y)).map((y) => html`<${Button} key=${y} onClick=${() => remove(y, id)}>Take ${y} out<//>`)}<${Button} onClick=${() => drop(id)}>Remove ${divName(st, id)}<//></div>
      ${problem && html`<p class="small down wrap" role="alert">${problem}</p>`}</td></tr>`])}</tbody></table></div>`;
};
