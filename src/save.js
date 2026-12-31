// When to save. Every change is held in the browser first, so nothing is lost when a save can't happen.

/** Google wants a tap before it lets the page save again. */
export class NeedsTap extends Error {}
/** The saved copy is not the one this page opened. `mark` names the copy that is there now. */
export class ChangedElsewhere extends Error { constructor(mark) { super('changed elsewhere'); this.mark = mark; } }
/** Couldn't be reached or wouldn't take it. `say` is the sentence the person reads, if there is one. */
export class Offline extends Error { constructor(say) { super(say || 'offline'); this.say = say; } }

const statusOf = (e) => (e instanceof NeedsTap ? 'tap' : e instanceof ChangedElsewhere ? 'asks' : 'offline');

/**
 * store: { kind, who, open() -> { state, mark } | null, write(state, mark) -> mark }. mark = which saved copy we last saw; who = whose account.
 * held: { put(state, mark, kind, who), list(), drop(one), clear() }, this browser's own copy of a change not saved yet.
 * onStatus(status, say): saving | saved | tap | asks | offline.
 */
export function makeSaver({ store, held, mark = null, onStatus = () => {} }) {
  let latest = null, waiting = false, failed = false, running = null, asking = null, told = null;
  const tell = (status, say) => { if (status === 'saving' && told === status) return; told = status; onStatus(status, say); };
  const quietly = (p) => p.catch(() => {}); // no room or a private window: saving itself still works
  const hold = () => quietly(held.put(latest, mark, store.kind, store.who));

  async function send() {
    failed = false;
    tell('saving');
    while (waiting) {
      waiting = false;
      try { mark = await store.write(latest, mark); } catch (e) {
        waiting = failed = true;
        if (e instanceof ChangedElsewhere) asking = e;
        return tell(statusOf(e), e.say);
      }
      if (waiting) await hold(); // changed again meanwhile: held against the copy just saved
    }
    await quietly(held.clear());
    if (!waiting) tell('saved');
  }
  // one write at a time; after a failure it waits for the next change or a tap instead of trying over and over
  const go = async () => {
    await (running ??= send().finally(() => { running = null; }));
    if (waiting && !failed && !running) await go();
  };

  return {
    async save(state) {
      latest = state; waiting = true;
      if (!asking) tell('saving'); // never "Saved" over a change that isn't yet
      await hold();
      return asking ? tell('asks') : go();
    },
    /** After a sign-in, or when the internet is back. */
    async retry() { return asking ? tell('asks') : waiting ? go() : tell('saved'); },
    /** 'mine' writes over the other copy; 'theirs' opens it and drops the change here. Gives back what is open now, or null if it couldn't. */
    async resolve(which) {
      if (!asking) return latest;
      if (which === 'mine') { mark = asking.mark; asking = null; await go(); return latest; }
      try {
        const there = await store.open();
        await quietly(held.clear());
        asking = null; waiting = false; ({ state: latest, mark } = there ?? { state: latest, mark: null });
        tell('saved');
        return latest;
      } catch (e) { tell(statusOf(e), e.say); return null; }
    },
  };
}

/** Opens what is saved, and finds a change from last time that never got there. It is offered, never put in by itself. */
export async function openSaved({ store, held }) {
  const { state, mark } = (await store.open()) ?? { state: null, mark: null };
  // not another person's on this computer, and not the other way of saving: those aren't ours to touch
  const left = (await held.list().catch(() => [])).find((h) => h.kind === store.kind && h.who === store.who);
  if (!left) return { state, mark, left: null };
  if (JSON.stringify(left.state) !== JSON.stringify(state)) return { state, mark, left };
  await held.drop(left);
  return { state, mark, left: null };
}
