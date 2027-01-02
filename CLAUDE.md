# My Event Analyzer: notes for Claude

A free site for events coordinators, live at https://analyzer.allinautomation.com. **This project is public, and whatever
lands on `main` is live within minutes.** Pull before you start, and run every test before you push.

## Rules
- **Nothing real in here.** No one's show names, numbers, exports or screenshots. Tests use made-up shows (`tests/made-up.js`).
  Never commit an `.xlsx` or `.csv`.
- **Nobody else sees a coordinator's numbers.** No server, no visitor counter, no AI, nothing loaded from another site. The
  page can only talk to Google, and only to the file it made (`drive.file`). The Google token stays in memory: never in
  storage, a log or an address.
- **Free to run.** Nothing that needs a paid plan or a card.
- It never signs in to VectorConnect. The coordinator exports the file.
- Saving goes to the browser first, then to Drive. A change is never lost. If another
  device changed the file in between, it asks before it writes anything.
- Keep the footer: "A free gift from Alan Hernandez. Not made by Vector Marketing or CUTCO." No logos of either.
- The front page says, in big panels and not fine print: "This is only as accurate as your file and your tiers" and "Your numbers stay with you". The
  fine print under them (`Fine` in `src/ui/parts.js`) says it comes as is, whose job the files are, and that it isn't an official page. Alan asked for
  these (2027-01-02) to match his CUTCO Year Review. If how numbers are kept ever changes, change these words the same day.
- All In Automation's name and mark stay at the top of every screen and of the printed report (`Brand` in `src/ui/parts.js`).
- Screens say "tier". The code and the saved file still say `level`: leave those, or old copies stop opening.
- Don't change the address or delete the `CNAME` file: everyone would have to sign in again, or bring their numbers back from a backup file.
- Plain words on every screen. It has to work for the least technical coordinator, on a phone too.

## Working on it
- No build step: what is in this folder is what runs. `src/` does the work, `src/ui/` draws it, `vendor/` holds the libraries.
- Write the failing test first, then the fix.
- `npm test` is the math. `npm run test:browser` is the screens. `npm start` opens a local copy.
- The screen tests need Playwright once per computer: `npm install --no-save playwright && npx playwright install chromium`.
- `src/config.js` holds Google's Client ID, which is public by design. Never add a client secret. While it is empty, the site
  only offers "this computer".
