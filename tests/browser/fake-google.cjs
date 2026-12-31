'use strict';
// A stand-in for Google's sign-in and Drive, for the tests. It keeps files in memory and follows Drive's rules for the few calls the page makes.
const cors = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*' };
const GSI = `window.google = { accounts: { oauth2: {
  hasGrantedAllScopes: (r, ...want) => want.every((s) => (r.scope || '').split(' ').includes(s)),
  initTokenClient: (o) => ({ requestAccessToken() { window.__asked = o; fetch('https://www.googleapis.com/fake/sign-in?scope=' + encodeURIComponent(o.scope)).then((r) => r.json()).then((r) => (r.type ? o.error_callback(r) : o.callback(r))); } }),
} } };`;

function fakeGoogle() {
  const g = {
    files: new Map(), tokens: new Map(), account: 'me', next: null, down: false, calls: [], asked: [], n: 0,
    /** Every pass handed out so far stops working. */
    expire() { g.tokens.clear(); },
    live: () => [...g.files.values()].filter((f) => !f.trashed),
    async into(context, { clientId = 'test-id' } = {}) {
      await context.route('**/src/config.js', (r) => r.fulfill({ contentType: 'text/javascript', body: `export const GOOGLE_CLIENT_ID = '${clientId}'; export const ADDRESS = 'https://example.com/';` }));
      await context.route('https://accounts.google.com/gsi/client', (r) => r.fulfill({ contentType: 'text/javascript', body: GSI }));
      await context.route('https://www.googleapis.com/**', (r) => g.answer(r));
    },
    async answer(route) {
      const q = route.request(), url = new URL(q.url()), send = (status, body, type = 'application/json') => route.fulfill({ status, headers: cors, contentType: type, body: typeof body === 'string' ? body : JSON.stringify(body) });
      if (g.down) return route.abort('internetdisconnected');
      if (q.method() === 'OPTIONS') return send(200, '');
      if (url.pathname === '/fake/sign-in') {
        g.asked.push(url.searchParams.get('scope'));
        const next = g.next; g.next = null; if (next) return send(200, next);
        const token = 'secret-pass-' + ++g.n; g.tokens.set(token, g.account);
        return send(200, { access_token: token, expires_in: 3599, scope: url.searchParams.get('scope') });
      }
      g.calls.push(q.method() + ' ' + url.pathname);
      const who = g.tokens.get((q.headers().authorization || '').replace('Bearer ', '')); if (!who) return send(401, { error: { code: 401 } });
      if (url.pathname === '/drive/v3/about') return url.searchParams.get('fields') === 'user(permissionId)' ? send(200, { user: { permissionId: who } }) : send(400, { error: { code: 400 } });
      if (g.full && q.method() !== 'GET') return send(403, { error: { code: 403, errors: [{ reason: 'storageQuotaExceeded' }] } });
      const id = url.pathname.match(/\/files\/([^/]+)$/)?.[1], file = id && g.files.get(id), show = (f) => ({ id: f.id, headRevisionId: f.rev, trashed: !!f.trashed });
      if (id && file?.owner !== who) return send(404, { error: { code: 404 } });
      if (q.method() === 'GET' && id) return url.searchParams.get('alt') === 'media' ? send(200, file.text) : send(200, show(file));
      if (q.method() === 'GET') { const name = url.searchParams.get('q').match(/name = '([^']+)'/)[1]; return send(200, { files: g.live().filter((f) => f.name === name && f.owner === who).reverse().map(show) }); }
      if (q.method() === 'PATCH') { Object.assign(file, { text: q.postData(), rev: 'r' + ++g.n }); return send(200, show(file)); }
      const [, meta, text] = q.postData().split(/--[\w-]+\r\n/).map((p) => p.split('\r\n\r\n')[1]?.replace(/\r\n--[\w-]+--\s*$/, '').replace(/\r\n$/, ''));
      const made = { id: 'f' + ++g.n, rev: 'r' + ++g.n, text, owner: who, ...JSON.parse(meta) }; g.files.set(made.id, made); return send(200, show(made));
    },
  };
  return g;
}
module.exports = { fakeGoogle };
