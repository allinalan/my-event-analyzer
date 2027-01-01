// Files & settings, the other half: the tiers themselves, which one every show is in, the rules by name, and which industry events count.
import { MOST_LEVELS, FEWEST_LEVELS, addLevel, addRule, emptyState, removeLevel, removeRule, renameLevel, setShow } from '../state.js';
import { GROUPS, everyShow, kindOf, levelOf, matches, namesOf, ruleFor } from '../shows.js';
import { fiveMore, keepQuiz, startQuiz } from '../quiz.js';
import { industrySum } from '../review.js';
import { html, useState, Button, Few, IndustryChoice, LevelPicker, NOT_SHOWS, OUT, Row, Settings, Typed, about, count, whose, yearAt } from './parts.js';

const has = (word) => `“${word}” in the name`;

export const Rules = ({ app }) => html`<main>
  <${Settings} app=${app} />
  <${Remembered} app=${app} />
  <div class="grid two"><div class="stack wide-gap"><${YourLevels} app=${app} /><${WhatCounts} app=${app} /></div><${ByName} app=${app} /></div>
</main>`;
/** The same choice as at the top of every review page, for someone who looks for it here. */
const WhatCounts = ({ app }) => industrySum(app.whole(), yearAt(app)) && html`<section class="card stack"><h2>Industry events</h2><${IndustryChoice} app=${app} /></section>`;

const ByName = ({ app }) => {
  const st = app.state, [word, setWord] = useState(''), [to, setTo] = useState(st.levels[0].id), [empty, setEmpty] = useState(false);
  const all = [...st.levels, ...NOT_SHOWS], name = (id) => all.find((l) => l.id === id)?.name, hits = word.trim() ? everyShow(st, null, true).filter((s) => namesOf(st, s.key).some((k) => matches(word, k))) : [];
  // your own, newest first, then the ones everyone starts with
  const start = emptyState().rules, mine = (r) => !start.some((b) => b.word === r.word && b.to === r.to), list = [...st.rules.filter(mine).reverse(), ...st.rules.filter((r) => !mine(r))];
  const add = () => { if (!word.trim()) return setEmpty(true); app.change((s) => addRule(s, word, all.some((l) => l.id === to) ? to : st.levels[0].id)); setWord(''); };
  return html`<section class="card list names"><h2>Rules by name</h2>
    <div class="row add"><label><span>If the name has</span><input type="text" class="field" placeholder="A word, like expo" maxlength="40" value=${word} onInput=${(e) => { setWord(e.target.value); setEmpty(false); }} onKeyDown=${(e) => { if (e.key === 'Enter') add(); }} /></label>
      <label><span>it is</span><select class="field" value=${to} onChange=${(e) => setTo(e.target.value)}>${all.map((l) => html`<option key=${l.id} value=${l.id}>${l.name}</option>`)}</select></label><${Button} onClick=${add}>Add rule<//></div>
    <p class="small muted" aria-live="polite">${empty ? 'Type a word first.' : !word.trim() ? 'A show you picked yourself keeps your pick.' : hits.length ? `Matches ${count(hits.length, 'show')}: ${hits.slice(0, 3).map((h) => h.name).join(', ')}${hits.length > 3 ? '…' : ''}` : 'No show here has that yet. It will wait for one.'}</p>
    <${Few} all=${list} first=${6} draw=${(r) => html`<${Row} key=${r.word} name=${has(r.word)} sub=${name(r.to)}><${Button} kind="slim" aria-label=${`Remove the rule for ${r.word}`} onClick=${() => app.change((s) => removeRule(s, r.word))}>Remove<//><//>`} />
  </section>`;
};

const YourLevels = ({ app }) => {
  const st = app.state, [adding, setAdding] = useState(null), [problem, setProblem] = useState(null), shows = everyShow(st), n = st.levels.length;
  const holds = (id) => shows.filter((s) => levelOf(st, s.key)?.level === id).length, bare = shows.length > 0 ? st.levels.filter((l) => !holds(l.id)) : [];
  const taken = (name, id) => { const is = st.levels.some((l) => l.id !== id && l.name.toLowerCase() === name.trim().toLowerCase()); setProblem(is ? `You already have a tier called ${name.trim()}.` : null); return is; };
  const rename = (l) => (to) => { if (to.trim() && to.trim() !== l.name && !taken(to, l.id)) app.change((s) => renameLevel(s, l.id, to)); };
  const remove = async (l, i) => {
    const has = holds(l.id), below = (st.levels[i + 1] ?? st.levels[i - 1]).name;
    if (await app.confirm({ title: `Remove ${l.name}?`, text: has ? `Its ${count(has, 'show')} become${has === 1 ? 's' : ''} ${below}.` : 'Nothing is in it.', yes: 'Remove it', no: 'Keep it' })) app.change((s) => removeLevel(s, l.id));
  };
  const add = () => { if (!adding.trim() || taken(adding)) return; app.change((s) => addLevel(s, adding)); setAdding(null); };
  const few = () => { app.change((s) => ({ ...s, quiz: keepQuiz(fiveMore(startQuiz(s))) })); app.go('quiz'); };
  return html`<section class="card stack"><div><h2>Your tiers</h2><p class="muted">Rename one and every season follows.</p></div>
    ${st.levels.map((l, i) => html`<div class="name-row" key=${l.id}><div><${Typed} aria-label=${`Name for tier ${i + 1}`} maxlength="24" value=${l.name} onKeep=${rename(l)} />
      ${n > FEWEST_LEVELS && html`<${Button} aria-label=${`Remove ${l.name}`} onClick=${() => remove(l, i)}>Remove<//>`}</div></div>`)}
    ${adding !== null ? html`<div class="name-row"><div><input type="text" class="field" aria-label="Name for the new tier" placeholder="Type a name" maxlength="24" value=${adding} onInput=${(e) => { setAdding(e.target.value); setProblem(null); }} onKeyDown=${(e) => { if (e.key === 'Enter') add(); }} /><${Button} kind="primary" onClick=${add}>Add it<//></div></div>`
      : n < MOST_LEVELS && html`<div><${Button} onClick=${() => setAdding('')}>Add a tier<//></div>`}
    ${problem && html`<p class="small down wrap" role="alert">${problem}</p>`}
    ${bare.length > 0 && html`<div class="note split mid"><span>Nothing is in ${bare.map((l) => l.name).join(' or ')} yet.</span><${Button} kind="slim" onClick=${few}>Ask me a few<//></div>`}
  </section>`;
};

const Remembered = ({ app }) => {
  const st = app.state, [find, setFind] = useState(''), [touched, setTouched] = useState([]), q = find.trim().toLowerCase();
  // with nothing typed: the shows, then whatever they took out by hand; the finder looks through everything. A row just changed stays where it is.
  const stays = (s) => kindOf(st, s.key) === 'show' || touched.includes(s.key);
  const all = everyShow(st), list = q ? everyShow(st, null, true).filter((s) => s.name.toLowerCase().includes(q)) : [...all.filter(stays), ...all.filter((s) => !stays(s) && levelOf(st, s.key).by === 'you')];
  const why = (key, at) => (at?.by === 'you' ? 'You picked it' : at?.by === 'rule' ? `Rule: ${has(ruleFor(st, key).word)}` : 'Our guess');
  const line = (s) => {
    const at = levelOf(st, s.key), more = GROUPS.includes(at?.level) && at.level !== 'industry' ? [OUT[0], NOT_SHOWS.find((g) => g.id === at.level)] : OUT;
    return html`<${Row} key=${s.key} name=${s.name} sub=${[whose(st, s.key), about(s), why(s.key, at)].filter(Boolean).join(' · ')}><${LevelPicker} levels=${st.levels} more=${more} value=${at?.level} label=${`Tier for ${s.name}`} onPick=${(id) => { setTouched([...touched, s.key]); app.change((x) => setShow(x, s.key, id, 'you')); }} /><//>`;
  };
  return html`<section class="card list"><div class="split mid finder"><div><h2>Which tier is each show in?</h2><p class="muted small">Tap the right one. Every season follows, and we remember it.</p></div><input type="search" class="field find" aria-label="Find a show" placeholder="Find a show" value=${find} onInput=${(e) => setFind(e.target.value)} /></div>
    <${Few} key=${q} all=${list} first=${12} draw=${line} />${!list.length && html`<p class="muted none">No show matches that.</p>`}</section>`;
};
