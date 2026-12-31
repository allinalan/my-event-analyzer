'use strict';
// Files a coordinator could have, made up on the spot: VectorConnect exports (as real .xlsx) and backups. Nothing is kept on disk.
const load = () => Promise.all(['../made-up.js', '../../src/state.js'].map((p) => import(p)));

/** A made-up year: `n` shows of falling size, a weekly market, and a few that aren't shows. more: extra events. */
async function yearOf(year, { n = 24, grow = 1, more = [] } = {}) {
  const [{ ev }] = await load(), towns = ['Elm Grove', 'Riverside', 'Cedar Falls', 'Northgate', 'Lakeview', 'Pine Valley', 'Blue Ridge', 'Highland'], kinds = ['Home Show', 'Street Fair', 'Craft Expo', 'Auto Show', 'Rodeo'];
  const id = (i) => `${year}${String(i).padStart(4, '0')}`, day = (m, d) => `${year}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
  const shows = Array.from({ length: n }, (_, i) => ev(id(i), `${towns[i % 8]} ${kinds[Math.floor(i / 8) % 5]}${i >= 40 ? ' ' + 'ABCDEFGHIJ'[Math.floor(i / 40)] : ''}`, day((i * 5) % 12 + 1, 8 + (i % 9)), Math.round((60000 * grow) / (1 + i * 0.45))));
  const market = Array.from({ length: 12 }, (_, i) => ev(id(500 + i), 'Sunday Swap Meet', day(i + 1, 6), Math.round((900 + i * 20) * grow)));
  return [...shows, ...market, ev(id(600), 'Sharpening Service Event', day(4, 4), 800, 9), ev(id(601), 'Keller Williams Lunch', day(5, 5), 300, 1), ...more.map((m, i) => ev(id(700 + i), ...m))];
}

/** Turns events into the bytes of the .xlsx VectorConnect would give, using the page's own Excel library in a browser page. */
async function xlsx(page, events, exported) {
  const [{ exportRows }] = await load(), rows = exportRows(events, exported).map((r) => r.map((v) => (v instanceof Date ? { date: +v } : v)));
  const bytes = await page.evaluate(async (rows) => {
    const data = rows.map((r) => r.map((v) => (v === null ? null : v?.date !== undefined ? { value: new Date(v.date), type: Date, format: 'mm/dd/yyyy' } : { value: v, type: typeof v === 'number' ? Number : String })));
    const blob = await writeXlsxFile([{ sheet: 'eventSales', data }]).toBlob(); return Array.from(new Uint8Array(await blob.arrayBuffer()));
  }, rows);
  return Buffer.from(bytes);
}
const asFile = (name, buffer) => ({ name, mimeType: name.endsWith('.json') ? 'application/json' : 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', buffer });

/** A backup file holding these years, already sorted: the first three shows are Elite, the next six Key. */
async function backup(years, change = (s) => s) {
  const [{ file }, S] = await load(); let s = S.emptyState();
  for (const [events, exported] of years) s = S.addFile(s, file(events, exported)).state;
  const { showList } = await import('../../src/shows.js');
  showList(s).forEach((x, i) => { s = S.setShow(s, x.key, i < 3 ? 'l1' : i < 9 ? 'l2' : 'l3', i % 3 ? 'guess' : 'you'); });
  s = change({ ...s, undo: null }, S);
  return asFile('backup.json', Buffer.from(JSON.stringify(s)));
}
module.exports = { yearOf, xlsx, asFile, backup };
