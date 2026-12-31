# A fuller review, and more than one division

Status: approved by Alan 2026-12-31 ("Yes build it"). He sees it working before anything goes live.

## Why
The free analyzer works but looks plain next to the one it came from. Alan picked nine additions from pictures on
2026-12-31, then asked two questions: does it hold up when a coordinator runs several divisions (seven, say) and uploads
them again and again, and what does it look like when the year is already over?

**Done well:** a coordinator with seven divisions can add every file, in any order, as often as they like, and every total is
right. A coordinator looking back at a finished year never sees a guess about it. A coordinator with one division notices
none of the division parts.

**Not doing:** sales per shift, malls, service or territory pages, extra tabs, AI, a server, or anything that costs money.

## What happens today (tried with made-up shows, seven divisions, commit 999d848)
| Try | Result |
|---|---|
| Seven divisions, one after the other | Sales add up, but only if the person answers "Yes, add it" to "Is this the same division?". The true answer is no, and that leaves the file out |
| A booking with no sales yet | Dropped without a word when the next division goes in (176 events kept of 182) |
| "Take them out", offered after each file | Would remove every other division |
| One division has 2025 and 2026, another only 2026 | Says up 101.6%. The first division really was even |
| One division saved in August, another in December | August's file is treated as a whole year |
| Two divisions each have a "Home Show" | Blended into one show |
| Two events with no number, same name and day | The second replaces the first |
| The same file again | Nothing is counted twice. Already right |
| Seven divisions, 200 events a year, three years | 4,200 events, 1.1 MB, slowest screen's math 62 ms. Size isn't a problem |

The export has no division in it, so the page can't know it without being told once.

## Approaches
1. **One place, with a division picker (chosen as the recommendation).** Every event belongs to a division. See one or all.
   Costs a change to the saved file.
2. **A separate notebook for each division.** Simple to build, but no totals across divisions and seven places to look.
3. **Only stop the damage:** reword the question and drop the "take out" button. Quick, but no way to see one division alone.

## Divisions
**Adding a file**
- Event numbers already saved in one division, enough of them to be that division's own file: it goes there, no question. That covers
  every repeat upload. One or two shared events decide nothing.
- No match, one division so far, and at least 3 in 10 of the file's shows are ones it already has: goes there, no question. This is a
  one-division coordinator adding another year.
- Otherwise ask "Which division is this file?": the divisions, best match first, and "A new division". Closing the question leaves
  the file out. The first time there is a second division, ask for a name for both.
- Two or more divisions each own a real part of the file (3 events or more, and 2 in 10 of the file, outside the biggest): refuse. "This file has events from North and Lakes. Pick one
  division in VectorConnect, then export it again."
- A file only ever touches its own division: called-off bookings, "not in this file any more", the older-file warning, how far the
  year goes, and undo.
- An event number is kept once. If it turns up in another division's file it stays where it was, takes the newer numbers, and the page says so.
- No limit on divisions. They can be renamed or removed on the files screen; removing one asks first and says how many events go.

**Looking**
- With two or more, a Division row sits on top of Overview, By event, Campaigns and My seasons: "All 7", then each. The pick stays
  as you change tabs. With one division there is no row.
- "All" adds a "Your divisions" card: a bar for this season and last, the change, tap to open one.
- **Fair comparing:** totals count everything. Every comparison (headline, what changed, months, campaigns, levels) counts only
  divisions that have both years, each through its own finished months, and a line names what was left out and why.
- The same show name in two divisions is two shows. In "All", the division is written under the name.
- Levels, rules and what reps keep are shared. A level picked for a show, a joined name and a booth cost belong to that division's show.
- After the first sort, a new division is sorted from the answers already given, with at most five to check, as a new year is today.

**The saved file**
- The first division is kept exactly as today, so a coordinator with one division has the same file as before, still version 1.
- Another division has an id (`d2`, `d3`...) and `divisions: [{ id, name }]`. Its events carry `div`, and its seasons, shows, joined names and costs
  have the id in front of the key (`d2:2026`, `d2:elm grove fair`). A file with one of these is version 2, which a page still open on the
  old version already refuses with "Reload the page".
- Files and backups saved before this open with nothing lost.

## Is the year over?
| When | Headline | Guess |
|---|---|---|
| Running, 3 or more finished months, a full earlier season | "2026 is up 8.0% on 2025", with the months | Shown, in purple, marked as a guess |
| Running, too early or no full earlier season | The same, or sales so far | None |
| December 15 to 31, December not finished in the file | "2026 is up", Jan to Nov | None |
| The file covers the whole year | "2026 finished up 7.8% on 2025" | None. In its place: "2026 is finished", the number to beat in 2027, best month, campaign and show |
| The year is over but the file was saved before it was | "2026 is up", through its last finished month | None. "Your 2026 file was saved Dec 30, before the year was over. Add a fresh one to finish it." |

- Only the day a file was saved says whether its year is over. A campaign with nothing in it, where the season before or after has several
  events, limits what is compared and gets its own line ("Your 2026 file has nothing from Jan to Apr"). It never makes a year unfinished.
- Once a year is over, no screen says "so far", "not yet" or "in progress" about it.
- The guess: finished months' sales, divided by the share of the year those months were in each of the last one or two full seasons. The
  average is the guess, the two ends are the range (no range with one season). Never less than what is already sold. For "All", the
  divisions' guesses added up, and only if every division has one or is finished.
- A finished file saved before January 10 adds: "Late orders can still come in. Add a fresh file in January."
- **Only one season here:** "You sold $428,100 in 2026". No changes, no grey bars, no empty boxes; one card offers to add the year before.
- **2027:** the page keeps opening on 2026 until January 2027 is over. Then 2027 is compared with 2026 month for month. The guess comes back
  after March. 2026 stays one tap away.

## The nine additions
1. A headline that says how the season went. 2. "What changed": same shows, new or back, didn't come back, moved to
other dates (only when there are some), and what isn't a show; they always add up to the change. 3. The guess, or the finished card. 4. "What to look at": shrank two years in a row (needs three seasons), biggest that didn't come
back, best new, didn't pay for the booth (needs costs). A part with nothing in it isn't drawn. 5. Booth or after, top 10 share, a bar for each level.
6. By event: filter by level, sort, tap a show for its story, where the booth cost is typed. 7. Campaign cards with a bar per season, "In progress",
tap to open. 8. Tap a month for its shows. 9. One printed page for a season, through the browser's own print. For "All" it includes the divisions.
"Biggest movers" goes away; "What changed" and sorting by change cover it.

## Rules that stay
Plain words, works at 390 px wide, nothing loaded from elsewhere, no inline styles from strings (the page's own security rule), made-up shows only,
footer and address unchanged.

## Building it
Order: (1) divisions and the saved file, since those problems are live now; (2) is the year over; (3) Overview; (4) By event; (5) campaigns and months;
(6) the printed page. Failing test first each time. Every row of the "today" table becomes a test, plus: seven divisions and three years in mixed order,
twice, equal the sum of the files to the dollar; a version 1 file opens with the same totals; each row of the year table on its dates. All tests pass
before anything goes live, and each part goes live only on Alan's yes.
