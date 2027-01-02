// Holds what is open and moves between screens. The screen is in the address after #, so Back works.
import { GOOGLE_CLIENT_ID } from '../config.js';
import { makeSaver, openSaved } from '../save.js';
import { seasonYears } from '../numbers.js';
import { industrySum } from '../review.js';
import { emptyState, only, view, parseState } from '../state.js';
import { levelOf, showList } from '../shows.js';
import { deviceStore, heldCopy } from '../store-device.js';
import { driveStore } from '../store-drive.js';
import { html, render, Button, Footer, HERE, Asks, Header, Nav, Notice, Said, Scope, Tick, Title, count, leadOf, today, yearAt, yearsOf } from './parts.js';
import { Start } from './start.js';
import { Add } from './files.js';
import { WhichDivision } from './divisions.js';
import { Levels } from './levels.js';
import { Quiz, Review } from './quiz.js';
import { Sorted } from './sorted.js';
import { Seasons } from './seasons.js';
import { Overview } from './overview.js';
import { ByEvent } from './byevent.js';
import { Tiers } from './tiers.js';
import { Campaigns } from './campaigns.js';
import { Rules } from './rules.js';
import { NewYear } from './newyear.js';
import { Report } from './report.js';

const SCREENS = { add: Add, levels: Levels, quiz: Quiz, review: Review, sorted: Sorted, seasons: Seasons, season: Overview, tiers: Tiers, shows: ByEvent, campaigns: Campaigns, rules: Rules, new: NewYear, report: Report };
const remember = { get: () => { try { return localStorage.getItem('where'); } catch { return null; } }, set: (v) => { try { localStorage.setItem('where', v); } catch { /* it will ask again next time */ } } };
const holds = (s) => { const y = seasonYears(s).length; return `${s.divisions.length > 1 ? `${count(s.divisions.length, 'division')}, ` : ''}${count(y, 'season')}, ${count(Object.keys(s.events).length, 'event')}`; };

export function save(name, text, type) {
  const url = URL.createObjectURL(new Blob([text], { type })), a = Object.assign(document.createElement('a'), { href: url, download: name });
  a.click(); setTimeout(() => URL.revokeObjectURL(url), 10000);
}

function makeApp(draw) {
  const held = heldCopy(), stores = { device: deviceStore(), drive: GOOGLE_CLIENT_ID ? driveStore({ clientId: GOOGLE_CLIENT_ID }) : null };
  let saver = null, seen = {}, hush = null;

  const app = {
    state: null, store: null, google: !!GOOGLE_CLIENT_ID, status: null, statusSay: null, savedAt: null, busy: false, problem: null,
    left: null, // a change from last time that never got saved
    ask: null, // { title, text, yes, no, done }: one question that has to be answered first
    fromBackup: null, backupDue: false,
    added: null, // the newest season a file was added to since the page was opened
    at: [], where: remember.get(),
    changedAt: 0, // when the screen, or the question on it, last changed

    div: null, // the division being looked at, null for all of them
    /** What the review screens show: everything, or only the division they picked. */
    look() { return looked().state; },
    /** The same, with the industry events that don't count still in it. */
    whole() { return looked().whole; },
    pick(id) { app.div = id; draw(); },

    /** Every change goes through here: it is on screen at once and on its way to being saved. */
    change(next) { app.state = typeof next === 'function' ? next(app.state) : next; if (!app.state.divisions.some((d) => d.id === app.div)) app.div = null; app.problem = null; saver.save(app.state); draw(); },
    said: null, // { text, undo }: what was just done, and how to take it back
    say(it) { clearTimeout(hush); app.said = it; draw(); if (it) hush = setTimeout(() => app.say(null), it.asks ? 20000 : 9000); },
    asks: null, leftAlone: new Set(), // shows a change put in doubt, and the ones they'd rather not be asked about this time
    /** replace: the screen being left isn't one to come back to, so the browser's Back skips it. */
    go(to, { replace = false } = {}) { if (location.hash === '#' + to) app.moved(); else if (replace) location.replace('#' + to); else location.hash = to; },
    moved() {
      app.ask?.done(false); app.changedAt = Date.now();
      const was = app.at; app.at = location.hash.slice(1).split('/'); app.problem = null;
      // a tap on a division in the Overview's table is a step Back can undo
      if (app.at[0] === 'season') { if (app.at[2]) app.div = app.at[2]; else if (was[0] === 'season' && was[2] && was[1] === app.at[1]) app.div = null; }
      draw();
      // one show after another on Events, or one tier after another: the page stays where it is
      if (['shows', 'tiers'].includes(app.at[0]) && was[0] === app.at[0] && was[1] === app.at[1]) return;
      scrollTo(0, 0);
      document.querySelector('main h1')?.focus({ preventScroll: true });
    },
    tell(e) { app.problem = e?.say || 'That didn\'t work this time. Try it again.'; if (!e?.say) console.error(e); draw(); },

    /** Google's sign-in is fetched ahead of the tap that needs it. */
    preload: () => stores.drive.ready().catch(() => {}),
    async open(kind) {
      const store = stores[kind], wanted = app.at[0];
      app.busy = true; app.problem = null; draw();
      try {
        if (kind === 'drive') await store.signIn();
        const { state, mark, left } = await openSaved({ store, held });
        app.store = store; app.where = kind; remember.set(kind); app.left = left; app.savedAt = null;
        startSaver(mark); app.state = state ?? emptyState(); app.status = state ? 'saved' : null;
        if (kind === 'device') app.backupDue = await store.backupDue();
        app.busy = false;
        if (app.fromBackup) return useBackup();
        app.go(SCREENS[wanted] && app.sorted() && Object.keys(app.state.events).length ? app.at.join('/') : app.firstScreen());
      } catch (e) { app.busy = false; app.tell(e.say ? e : e.message === 'offline' ? { say: 'Google Drive can\'t be reached. Check your internet, then try again.' } : e); }
    },
    /** Where to land: wherever they left off. */
    firstScreen() {
      if (app.left) return 'seasons';
      if (!Object.keys(app.state.events).length) return 'add';
      if (app.state.quiz) return 'quiz';
      if (app.sorted()) return `season/${leadOf(app.state)}`;
      return app.begun() ? `new/${Math.max(...seasonYears(app.state))}` : 'levels';
    },
    /** Has every show a tier? */
    sorted: () => showList(app.state).every((s) => levelOf(app.state, s.key)),
    /** Has the first quiz been finished, or was there nothing to ask? */
    begun: () => Object.keys(app.state.shows).length > 0 || app.sorted(),
    /** "Which division is this file?" Gives back { div }, { name, first } for a new one, or false to leave the file out. */
    whichFile: (file) => app.confirm({ file }),
    /** One question at the top of the page. Gives back true for yes. A new question answers the one still open with no. */
    confirm: (question) => new Promise((answer) => { app.ask?.done(false); app.ask = { ...question, done: (yes) => { app.ask = null; draw(); answer(yes); } }; draw(); scrollTo(0, 0); }),

    // ---- the four moments something needs an answer ----
    async tapToSave() { app.problem = null; try { if (app.store.kind === 'drive') await app.store.signIn({ same: true }); await saver.retry(); } catch (e) { app.tell(e); } },
    tryAgain: () => saver.retry(),
    async resolve(which) { app.said = app.asks = null; const s = await saver.resolve(which); if (s) app.state = s; draw(); },
    saveLeft() { const { left } = app; app.left = null; startSaver(left.mark); app.change(left.state); held.drop(left); app.go(app.firstScreen()); },
    dropLeft() { held.drop(app.left); app.left = null; app.go(app.firstScreen()); },

    /** From "this computer only" to their Drive. If something is there already, they are asked which to keep. */
    async toDrive() { app.fromBackup = app.state; await app.open('drive'); if (app.store.kind !== 'drive') app.fromBackup = null; },

    // ---- backup files ----
    async openBackup(file) {
      try {
        app.fromBackup = parseState(await file.text()); app.problem = null;
        if (app.state) useBackup(); else if (!app.google) await app.open('device'); else draw();
      } catch (e) { app.fromBackup = null; app.tell(e); }
    },
    async saveBackup() {
      save(`My Event Analyzer backup ${today()}.json`, JSON.stringify(app.state), 'application/json');
      if (app.store.kind === 'device') { await app.store.backedUp(); app.backupDue = false; draw(); }
    },
  };

  function looked() {
    const s = app.state, id = s.divisions.length > 1 && s.divisions.some((d) => d.id === app.div) ? app.div : null;
    if (seen.of !== s || seen.id !== id) seen = { of: s, id, state: view(s, id), whole: id ? only(s, id) : s };
    return seen;
  }
  function startSaver(mark) {
    saver = makeSaver({ store: app.store, held, mark, onStatus: async (status, say) => {
      app.status = status; app.statusSay = say; if (status === 'saved') app.savedAt = new Date();
      draw();
      if (status === 'saved' && app.store.kind === 'device') { app.backupDue = await app.store.backupDue(); draw(); }
    } });
  }
  async function useBackup() {
    const next = app.fromBackup; app.fromBackup = null; app.said = app.asks = null;
    if (Object.keys(app.state.events).length && !await app.confirm({ title: 'Replace what\'s here?', text: `The backup has ${holds(next)}. What's here now has ${holds(app.state)}.`, yes: 'Use the backup', no: 'Keep what\'s here' })) return;
    app.change({ ...next, undo: null }); app.go(app.firstScreen());
  }
  return app;
}

/** What the header says about saving, with a button when something needs a tap. */
const Status = ({ app }) => {
  const place = app.store.kind === 'drive' ? 'to your Google Drive' : `on ${HERE}`;
  if (app.status === 'saving') return html`<span class="status" role="status">Saving…</span>`;
  // kept in this browser only: a quiet way to the backup button, until the backup is as new as what's here
  const due = app.store.kind === 'device' && app.backupDue && app.at[0] !== 'seasons' && yearsOf(app.state).length > 0;
  if (app.status === 'saved') return html`<span class=${due ? 'status due' : 'status'} role="status"><${Tick} /><span class="said">Saved<span class="place"> ${place}</span></span></span>${due && html`<a class="keep" href="#seasons">Keep a backup</a>`}`;
  if (app.status === 'tap') return html`<${Button} kind="primary slim" onClick=${app.tapToSave}>Save to Google Drive<//>`;
  if (app.status === 'offline') return html`<span class="status" role="status"><span>Not saved yet</span><${Button} kind="slim" onClick=${app.tryAgain}>Try again<//></span>`;
  return null;
};

/** The one thing that has to be answered before anything else, at the top of whatever is open. */
const Asking = ({ app }) => {
  if (app.status === 'asks') return html`<${Notice} title="This was changed on another device" text="You changed it here too. Which one do you want to keep?">
    <${Button} kind="primary" onClick=${() => app.resolve('mine')}>Keep this one<//><${Button} onClick=${() => app.resolve('theirs')}>Open that one<//><//>`;
  if (app.left) return html`<${Notice} title="You have changes from last time" text=${`They were kept on ${HERE} but never saved.`}>
    <${Button} kind="primary" onClick=${app.saveLeft}>Save them<//><${Button} onClick=${app.dropLeft}>Leave them out<//><//>`;
  if (app.ask?.file) return html`<${WhichDivision} app=${app} ask=${app.ask} key=${app.ask.file.name} />`;
  if (app.ask) return html`<${Notice} title=${app.ask.title} text=${app.ask.text}>
    <${Button} kind="primary" onClick=${() => app.ask.done(true)}>${app.ask.yes}<//><${Button} onClick=${() => app.ask.done(false)}>${app.ask.no}<//><//>`;
  return app.statusSay && app.status === 'offline' ? html`<${Notice} title="Not saved yet" text=${app.statusSay} />` : null;
};

/** Shows without a tier, or a quiz left halfway: said on every other screen, with the way back to it. */
const SORTING = ['add', 'levels', 'quiz', 'review', 'sorted', 'new'];
const Unfinished = ({ app }) => {
  if (app.left || app.ask || app.status === 'asks' || SORTING.includes(app.at[0])) return null;
  const s = app.state, bare = showList(s).filter((x) => !levelOf(s, x.key)).length;
  if (s.quiz) return html`<${Notice} title="You stopped in the middle of sorting" text="Your answers so far are kept.">
    <${Button} kind="primary" onClick=${() => app.go('quiz')}>Keep going<//>${!bare && html`<${Button} onClick=${() => app.change((x) => ({ ...x, quiz: null }))}>Leave it<//>`}<//>`;
  return bare > 0 && html`<${Notice} title=${`${count(bare, 'show')} ${bare === 1 ? 'has' : 'have'} no tier yet`} text="Everything else is where you left it."><${Button} kind="primary" onClick=${() => app.go(app.firstScreen())}>Sort ${bare === 1 ? 'it' : 'them'}<//><//>`;
};

/** Files were added, but none of what's in them is counted here: a division with no file yet, or only industry events with those left out. */
const Nothing = ({ app }) => html`<main><${Scope} app=${app} /><${Title} lead=${industrySum(app.whole(), yearAt(app)) ? 'Everything here is an industry event, and those aren\'t counted right now.' : 'This division has no file yet.'} end=${html`<a class="btn primary" href="#add">Add new file</a>`}>Nothing to show here<//></main>`;

/** The screen in the address, unless there is nothing to put on it. */
function screenFor(app) {
  const at = app.at[0], Screen = SCREENS[at] || (yearsOf(app.look()).length ? Overview : Seasons);
  if (!['season', 'tiers', 'shows', 'campaigns', 'report', 'new'].includes(at)) return Screen;
  if (!yearsOf(app.state).length) return Add;
  // Events still lists the industry events, to pick from
  return at === 'new' || yearsOf(app.look()).length || (at === 'shows' && industrySum(app.whole(), yearAt(app))) ? Screen : Nothing;
}

const App = ({ app }) => {
  if (!app.state) return html`<${Start} app=${app} />`;
  const Screen = screenFor(app);
  return html`<${Header} app=${app} end=${html`<${Status} app=${app} />`} /><${Nav} app=${app} />
    <${Asking} app=${app} /><${Unfinished} app=${app} />
    ${app.problem && html`<div class="ask"><p class="card warn" role="alert">${app.problem}</p></div>`}
    <${Screen} app=${app} at=${app.at} key=${app.at.slice(0, 2).join('/')} />
    <${Footer} /><${Said} app=${app} />${app.asks && html`<${Asks} app=${app} key=${app.asks[0].key} />`}`;
};

export function mount(el) {
  el.textContent = '';
  const draw = () => render(html`<${App} app=${app} />`, el), app = makeApp(() => draw());
  app.redraw = draw;
  app.at = location.hash.slice(1).split('/');
  // a double-click is one tap: its second half never presses what has just appeared under it
  el.addEventListener('click', (e) => {
    const since = Date.now() - app.changedAt;
    if ((e.detail > 1 && since < 500) || (e.pointerType === 'touch' && since < 250)) { e.preventDefault(); e.stopPropagation(); }
  }, true);
  addEventListener('hashchange', app.moved);
  addEventListener('online', () => { if (app.status === 'offline') app.tryAgain(); });
  draw();
  if (app.google) app.preload();
  // nothing to sign in to, so it opens by itself
  if (app.where === 'device') app.open('device');
}
