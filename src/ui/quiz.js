// The taps: one show at a time, then every guess to look over.
import { answer, back, current, fiveMore, finish, keepQuiz, notAShow, resumeQuiz, review } from '../quiz.js';
import { html, useEffect, useRef, useState, Button, Few, LevelPicker, NOT_SHOWS, Row, about, count, levelClass, whose } from './parts.js';

// the quiz in hand, kept while nothing it depends on has changed, since setting one up is slow
let hand = null;
export function quizOf(app) {
  const s = app.state, from = [s.events, s.levels, s.rules, s.same, s.shows, s.quiz];
  if (!hand || from.some((v, i) => v !== hand.from[i])) hand = { from, quiz: resumeQuiz(s) };
  return hand.quiz;
}
function keep(app, quiz) {
  app.change((s) => { const next = { ...s, quiz: keepQuiz(quiz) }; hand = { from: [next.events, next.levels, next.rules, next.same, next.shows, next.quiz], quiz }; return next; });
}

export const Quiz = ({ app }) => {
  const quiz = quizOf(app), c = current(quiz), head = useRef(null), [kinds, setKinds] = useState(false), n = quiz.levels.length;
  const move = (q) => { setKinds(false); app.changedAt = Date.now(); keep(app, q); if (!current(q)) app.go('review', { replace: true }); };
  // every new show starts at the top, with the keyboard on its name
  useEffect(() => { if (!c) return app.go(quiz.shows.length ? 'review' : 'sorted', { replace: true }); scrollTo(0, 0); head.current?.focus({ preventScroll: true }); }, [c?.show.key]);
  if (!c) return html`<main />`;
  return html`<main class="narrow">
    <div class="stack tight"><div class="step" aria-live="polite">Show ${c.number} of ${c.goal}</div>
      <div class="dots" aria-hidden="true">${Array.from({ length: c.goal }, (_, i) => html`<i key=${i} class=${i < c.number - 1 ? 'done' : i === c.number - 1 ? 'now' : ''}></i>`)}</div></div>
    <div class="card question">
      <div><h1 tabindex="-1" ref=${head}>${c.show.name}</h1><p class="sub">${[whose(app.state, c.show.key), about(c.show)].filter(Boolean).join(' · ')}</p></div>
      ${kinds ? html`<div class="picks" role="group" aria-label="What is it?">${NOT_SHOWS.map((k) => html`<button type="button" key=${k.id} class="solid llast" onClick=${() => move(notAShow(quiz, k.id))}>${k.name}</button>`)}</div>
          <div><${Button} onClick=${() => setKinds(false)}>It is a show<//></div>`
        : html`<div class="picks" role="group" aria-label=${`What is ${c.show.name}?`}>${quiz.levels.map((l, i) => html`<button type="button" key=${l.id} class=${levelClass(i, n).replace('level', 'solid')} onClick=${() => move(answer(quiz, i))}>${l.name}</button>`)}</div>
          <p class="muted">${c.why}</p>`}
    </div>
    <div class="split mid"><${Button} kind="big quiet" onClick=${() => (quiz.steps.length ? move(back(quiz)) : app.go('levels'))}>Back<//>
      <div class="line">${!kinds && html`<${Button} kind="big quiet" onClick=${() => setKinds(true)}>Not a show<//>`}<${Button} kind="big quiet" onClick=${() => move(answer(quiz, null))}>Not sure, skip it<//></div></div>
  </main>`;
};

export const Review = ({ app }) => {
  const quiz = quizOf(app), r = review(quiz), open = r.rest.filter((x) => !x.you), others = open.length + r.check.length, more = [{ id: 'other', name: 'Not a show' }];
  useEffect(() => { if (!quiz.shows.length) app.go('sorted', { replace: true }); }, []);
  const ask = (q) => { keep(app, q); app.go('quiz', { replace: true }); };
  const line = (x) => html`<${Row} key=${x.key} name=${x.show.name} sub=${[whose(app.state, x.key), about(x.show)].filter(Boolean).join(' · ')}>
    <${LevelPicker} levels=${quiz.levels} more=${more} value=${quiz.fixes[x.key] ?? x.level} label=${`Level for ${x.show.name}`} onPick=${(id) => keep(app, { ...quiz, fixes: { ...quiz.fixes, [x.key]: id } })} /><//>`;
  return html`<main>
    <div class="split big-head"><div><h1 tabindex="-1">${others ? `We sorted the other ${count(others, 'show')}` : 'You sorted every show'}</h1>
      ${others > 0 && html`<p class="lead">${r.answered ? `Learned from your ${count(r.answered, 'answer')}.` : 'Guessed by size, since you skipped them all.'} Tap any level to change it.</p>`}</div>
      <div class="line">${quiz.steps.length > 0 && html`<${Button} kind="big quiet" onClick=${() => ask(back(quiz))}>Back<//>`}
        ${r.canMore && html`<${Button} kind="big quiet" onClick=${() => ask(fiveMore(quiz))}>Ask me 5 more<//>`}
        <${Button} kind="primary big" onClick=${() => { app.change((s) => finish(s, quiz)); app.go('sorted', { replace: true }); }}>Looks right<//></div></div>
    ${r.check.length > 0 && html`<div class="card warn list"><h2>Check these first</h2>${r.check.map(line)}</div>`}
    ${open.length > 0 && html`<div class="card list"><div class="split"><h2>Our best guess</h2><span class="muted small">Biggest first</span></div><${Few} all=${open} draw=${line} /></div>`}
  </main>`;
};
