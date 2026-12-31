// Keeping things in this browser: a whole copy for people without Google, and changes on their way to Drive.
import { ChangedElsewhere, Offline } from './save.js';
import { parseState } from './state.js';

const NO_ROOM = 'This browser won\'t let the page keep anything, which happens in a private window. Open it in a normal window.';

/** One small database with one table. work(table) gives back a request or nothing. */
let opening = null;
function database() {
  return (opening ??= new Promise((ok, no) => {
    const r = indexedDB.open('my-event-analyzer', 1);
    r.onupgradeneeded = () => r.result.createObjectStore('kept');
    r.onsuccess = () => { const db = r.result; db.onclose = () => { opening = null; }; db.onversionchange = () => { opening = null; db.close(); }; ok(db); };
    r.onerror = () => { opening = null; no(r.error); };
  }));
}
async function use(mode, work) {
  let t = null;
  for (let again = false; !t; again = true) {
    let db;
    try { db = await database(); } catch { throw new Offline(NO_ROOM); }
    // a browser can drop the connection while the page is in the background: open a new one, once
    try { t = db.transaction('kept', mode); } catch { opening = null; if (again) throw new Offline(NO_ROOM); }
  }
  return new Promise((ok, no) => {
    let out, problem;
    const fail = (e) => { problem = e; t.abort(); };
    work(t.objectStore('kept'), (v) => { out = v; }, fail);
    t.oncomplete = () => ok(out); t.onabort = () => { if (!problem) opening = null; no(problem || new Offline(NO_ROOM)); };
  });
}
const get = (key) => use('readonly', (k, give) => { k.get(key).onsuccess = (e) => give(e.target.result); });

export function deviceStore() {
  let asked = false;
  return {
    kind: 'device',
    async open() {
      const r = await get('state');
      return r ? { state: parseState(r.text), mark: r.mark } : null;
    },
    async write(state, mark) {
      if (!asked) { asked = true; navigator.storage?.persist?.().catch(() => {}); }
      const text = JSON.stringify(state);
      return use('readwrite', (k, give, fail) => {
        k.get('state').onsuccess = (e) => {
          const there = e.target.result?.mark ?? null;
          if (there !== (mark ?? null)) return fail(new ChangedElsewhere(there));
          k.put({ text, mark: (there ?? 0) + 1 }, 'state'); give((there ?? 0) + 1);
        };
      });
    },
    /** Has anything changed since the last backup file was saved? */
    async backupDue() { const [now, last] = [await get('state'), await get('backup')]; return !!now && now.mark !== last; },
    async backedUp() { const now = await get('state'); await use('readwrite', (k) => { k.put(now?.mark ?? 0, 'backup'); }); },
  };
}

/** A change that isn't in the real copy yet. Every tab holds its own, so one never wipes another's. */
export function heldCopy() {
  const mine = 'held:' + crypto.randomUUID();
  return {
    put: (state, mark, kind, who) => use('readwrite', (k) => { k.put({ state, mark, kind, who, at: Date.now() }, mine); }),
    /** What any tab left behind, newest first. */
    list: () => use('readonly', (k, give) => {
      const out = []; give(out);
      k.openCursor(IDBKeyRange.bound('held:', 'held:\uffff')).onsuccess = (e) => { const c = e.target.result; if (c) { out.push({ key: c.key, ...c.value }); c.continue(); } };
    // read like any saved copy, so one an older page left behind opens too. One that can't be read stays where it is.
    }).then((all) => all.flatMap((h) => { try { return [{ ...h, state: parseState(JSON.stringify(h.state)) }]; } catch (e) { console.error(e); return []; } }).sort((a, b) => b.at - a.at)),
    drop: (one) => use('readwrite', (k) => { k.delete(one.key); }),
    clear: () => use('readwrite', (k) => { k.delete(mine); }),
  };
}
