import test from 'node:test';
import assert from 'node:assert/strict';
import { yearSlots, yearLine } from '../src/ui/files.js';
import { emptyState, addFile } from '../src/state.js';
import { ev, file } from './made-up.js';

const slots = (d) => yearSlots(d).map((s) => [s.year, s.period, s.note]);

test('most of the year: this year, last year, and one more if they want', () => {
  assert.deepEqual(slots('2026-12-30'), [[2026, 'Year-to-Date', 'This year'], [2025, 'Last Year', 'Last year'], [2024, 'Enter Dates: 2024-01-01 to 2024-12-31', 'If you have it']]);
});
test('in January last year leads, and the new year can wait', () => {
  assert.deepEqual(slots('2027-01-04'), [[2026, 'Last Year', 'Last year'], [2025, 'Enter Dates: 2025-01-01 to 2025-12-31', 'The year before'], [2027, 'Year-to-Date', 'Just started. Add it later.']]);
});
test('years already added stay on the list', () => assert.deepEqual(yearSlots('2026-12-30', [2022, 2026]).map((s) => s.year), [2026, 2025, 2024, 2022]));

const line = (events, exported, today = '2026-12-30') => { const { text, warn } = yearLine(addFile(emptyState(), file(events, exported)).state, events[0].year, today); return { text, warn }; };
test('a year says how many events and which dates', () => {
  assert.deepEqual(line([ev('1', 'A Fair', '2026-01-08', 5), ev('2', 'B Fair', '2026-02-02', 5), ev('3', 'C Fair', '2026-12-29', 0, 0, '2026-12-30')], '2026-12-30'), { text: '3 events, Jan 8 to Dec 30', warn: null });
  assert.equal(line([ev('1', 'Long Lease', '2024-06-17', 5, 1, '2026-06-17')], '2026-12-30').text, '1 event, Jan 1 to Jun 17');
});
test('a year that starts late or stops early says so', () => {
  assert.equal(line([ev('1', 'A Fair', '2026-05-08', 5)], '2026-12-30').warn, 'Starts in May. Did you pick the whole year?');
  assert.equal(line([ev('1', 'A Fair', '2025-01-08', 5)], '2025-06-20').warn, 'Saved in June 2025, so the rest of that year is missing. Export it again.');
  assert.equal(line([ev('1', 'A Fair', '2026-01-08', 5), ev('2', 'B Fair', '2026-05-08', 5)], '2026-06-20').warn, null);
});

test('a year that stops in the middle says so', () => {
  assert.equal(line([ev('1', 'A Fair', '2025-01-08', 5), ev('2', 'B Fair', '2025-04-08', 5)], '2026-01-05').warn, 'Nothing after April. Did you pick the whole year?');
  assert.equal(line([ev('1', 'A Fair', '2025-01-08', 5), ev('2', 'B Fair', '2025-10-08', 5)], '2026-01-05').warn, null);
});
