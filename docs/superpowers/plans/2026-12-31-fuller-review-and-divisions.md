# A fuller review and divisions: build plan

> **For agentic workers:** use superpowers:executing-plans, task by task, failing test first.

**Goal:** a coordinator with any number of divisions gets right totals, a finished year never shows a guess, and the review says what happened.

**Architecture:** everything about division one is keyed as before; other divisions put `d2:` in front of their keys. `only(state, div)` gives a
state holding one division, so every number works on one or all. The new sums live in `src/review.js`, apart from `src/numbers.js`.

**Spec:** `docs/superpowers/specs/2026-12-31-fuller-review-and-divisions-design.md`

## Global constraints
No build step. No inline style strings (preact style objects are fine). Nothing from another site. Made-up shows only. Plain words. Works at 375 wide,
every button at least 44 high. Not pushed or live until Alan says so.

## Review focus
- The same event number in two divisions' files: counted once, and said.
- A file with several divisions in it: refused with what to do.
- Undo right after a new division was made: the division goes too, and its id is never mixed up with the next one's.
- A division removed while it is the one on screen: the page goes back to all.
- A finished file of a year followed by a newer season: no "number to beat" in a year that is already here.

## Tasks
1. **Divisions in the data.** `src/shows.js`: `FIRST`, `divOf(event)`, `divOfKey(key)`, `mark(div)`, `showOf(event)`. `src/state.js`: `addFile(state, file, div)` (summary
   gains `elsewhere`), `whichDivision(state, file)` -> `{ div }`, `{ mixed: [ids] }` or `{ ask: [ids, best first] }`, `addDivision`, `nameDivision`, `removeDivision`,
   `only(state, div)`, `removeSeason(state, year, div)`. `src/numbers.js`: `fair(state, year)` -> `{ most, upTo, left, short, inside(event) }`, used by every comparison.
   Tests: `tests/divisions.test.js`, one for each row of the spec's table.
2. **Is the year over.** `src/review.js`: `phase(state, year, today)` -> running, late, done or stale; `guess(state, year, today)`; `stopped(state, year)`. Tests on each row's dates.
3. **What the review says.** `src/review.js`: `whatChanged`, `lookAt`, `boothSplit`, `topShows`, `best`, `story`, `within`, `campaignSeasons`. Tests: the parts add up to the change.
4. **Files screen and the division picker.** `src/ui/divisions.js`, `files.js`, `app.js`, `parts.js`.
5. **Overview**, 6. **By event with a story**, 7. **Campaigns and months**, 8. **The printed page** (`src/ui/report.js`), each with its screen tests brought up to date.
9. **Everything:** all tests, computer and phone, seven divisions, speed, a review of the whole branch.
