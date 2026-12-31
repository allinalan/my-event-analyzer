// One file in the coordinator's own Google Drive. The page may only touch files it made itself (drive.file).
import { ChangedElsewhere, NeedsTap, Offline } from './save.js';
import { parseState } from './state.js';

export const FILE_NAME = 'My Event Analyzer.json';
const SCOPE = 'https://www.googleapis.com/auth/drive.file', SCRIPT = 'https://accounts.google.com/gsi/client';
const FILES = 'https://www.googleapis.com/drive/v3/files', UPLOAD = 'https://www.googleapis.com/upload/drive/v3/files', FIELDS = 'fields=id,headRevisionId,trashed', WHOSE = 'https://www.googleapis.com/drive/v3/about?fields=user(permissionId)';

/** Sign-in didn't finish. `say` is what the person reads. */
export class SignInProblem extends Error { constructor(say) { super(say); this.say = say; } }
const WHY = {
  popup_closed: 'The Google window was closed before you finished. Tap the button to try again.',
  popup_failed_to_open: 'Your browser blocked the Google window. Allow pop-ups for this page, then tap the button again.',
  access_denied: 'Google didn\'t say yes this time. Tap the button to try again, or keep it on this computer instead.',
};
const NOT_YOURS = 'That\'s a different Google account. Tap the button again and pick the one you started with, so everything stays in one place.';
const DAMAGED = `The file in your Google Drive is damaged. If you have a backup file, delete "${FILE_NAME}" in your Google Drive, then open the backup here. Google Drive also keeps older copies of the file, under Manage versions.`;
const OTHER = 'Google\'s sign-in didn\'t work this time. Tap the button to try again.';

export function driveStore({ clientId }) {
  let pass = null, until = 0, loading = null; // the pass lives here and nowhere else
  let who = null; // whose Drive is open: a number Google gives each account, never a name or an email

  /** Loads Google's sign-in ahead of the tap, since a browser only allows the window right after one. */
  const ready = () => (loading ??= new Promise((ok, no) => {
    const tag = Object.assign(document.createElement('script'), { src: SCRIPT, async: true, onload: ok, onerror: () => { loading = null; tag.remove(); no(new Offline('Google\'s sign-in didn\'t load. Check your internet, then try again.')); } });
    document.head.append(tag);
  }));

  /** same: something is open already, so only the account it came from will do. */
  function signIn({ same = false } = {}) {
    const google = window.google?.accounts?.oauth2;
    if (!google) return ready().then(() => { throw new SignInProblem('Google\'s sign-in is ready now. Tap the button once more.'); });
    return new Promise((ok, no) => {
      google.initTokenClient({
        client_id: clientId, scope: SCOPE,
        error_callback: (e) => no(new SignInProblem(WHY[e?.type] || OTHER)),
        callback: (r) => {
          if (!r.access_token) return no(new SignInProblem(WHY[r.error] || OTHER));
          if (!google.hasGrantedAllScopes(r, SCOPE)) return no(new SignInProblem('Google needs a tick in the box that lets this page keep its own file. Tap the button and tick it.'));
          // the pass isn't used for anything else until it's clear whose it is
          send(r.access_token, WHOSE).then((a) => a?.json()).then((a) => {
            const id = a?.user?.permissionId; if (!id) throw new Offline();
            if (same && id !== who) throw new SignInProblem(NOT_YOURS);
            who = id; pass = r.access_token; until = Date.now() + (Number(r.expires_in) - 60) * 1000;
          }).then(ok, no);
        },
      }).requestAccessToken({ prompt: '' });
    });
  }

  /** One call to Drive. Gives back null when the file isn't there. */
  async function call(url, what) {
    if (!pass || Date.now() > until) throw new NeedsTap();
    return send(pass, url, what);
  }
  async function send(token, url, { method = 'GET', body, type } = {}) {
    let r;
    try { r = await fetch(url, { method, body, cache: 'no-store', headers: { Authorization: `Bearer ${token}`, ...(type && { 'Content-Type': type }) } }); } catch { throw new Offline(); }
    if (r.ok) return r;
    if (r.status === 401) { pass = null; throw new NeedsTap(); }
    if (r.status === 404) return null;
    const why = (await r.json().catch(() => null))?.error?.errors?.[0]?.reason;
    throw new Offline(why === 'storageQuotaExceeded' ? 'Your Google Drive is full. Free up some space there, then try again.' : 'Google Drive didn\'t take it this time. Your changes are kept here, so try again in a minute.');
  }
  const markOf = (f) => ({ id: f.id, rev: f.headRevisionId });

  /** Our file, the newest if there is somehow more than one. */
  async function find() {
    const q = encodeURIComponent(`name = '${FILE_NAME}' and trashed = false`);
    const r = await call(`${FILES}?q=${q}&orderBy=modifiedTime desc&pageSize=10&fields=files(id,headRevisionId)`);
    return (await r.json()).files[0] ?? null;
  }

  return {
    kind: 'drive', ready, signIn, get who() { return who; },
    async open() {
      const file = await find();
      if (!file) return null;
      const r = await call(`${FILES}/${file.id}?alt=media`);
      try { return r && { state: parseState(await r.text()), mark: markOf(file) }; } catch (e) { if (e.say && !e.newer) e.say = DAMAGED; throw e; }
    },
    async write(state, mark) {
      const text = JSON.stringify(state);
      if (mark) {
        const now = await call(`${FILES}/${mark.id}?${FIELDS}`).then((r) => r?.json());
        if (now && !now.trashed) {
          if (now.headRevisionId !== mark.rev) throw new ChangedElsewhere(markOf(now));
          const r = await call(`${UPLOAD}/${mark.id}?uploadType=media&${FIELDS}`, { method: 'PATCH', body: text, type: 'application/json' });
          if (r) return markOf(await r.json());
        }
      }
      // no file yet, or it was deleted by hand. Another device may have made one meanwhile
      const there = await find();
      if (there) throw new ChangedElsewhere(markOf(there));
      const line = 'my-event-analyzer-part', part = (type, body) => `--${line}\r\nContent-Type: ${type}\r\n\r\n${body}\r\n`;
      const body = part('application/json; charset=UTF-8', JSON.stringify({ name: FILE_NAME, mimeType: 'application/json' })) + part('application/json', text) + `--${line}--`;
      return markOf(await (await call(`${UPLOAD}?uploadType=multipart&${FIELDS}`, { method: 'POST', body, type: `multipart/related; boundary=${line}` })).json());
    },
  };
}
