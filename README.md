# My Event Analyzer

A free site for events coordinators. Drop in VectorConnect's Event Sales export, tap through about ten shows, and every
season stays saved in your own Google Drive (or on your own computer).

Run more than one division? Add every division's files. It keeps them apart, and shows one or all of them together.

It shows events, event average, orders and average order for the whole season and for every tier (Elite, Key,
Traditional, or whatever you call yours).

A show that runs at two or three times of the year (every January and every October) is a separate show for each, set against its own
last year. One tap combines them. A market with four or more dates in a season stays one show.

Tiers are guessed mostly from what a show sells in a day, and a little from its total, so a long fair doesn't pass for a big one.

Fix a tier by hand and it points out other shows that look like it. It only asks; nothing moves without a tap.

Industry events (golf tournaments, trade shows) have a list of their own, and you choose which ones count: all, some or none.

Open it at https://analyzer.allinautomation.com

- **Nobody else sees your numbers.** There is no server. The page can only talk to Google, and only to files it made itself.
- **No AI, no visitor counter, nothing to install.**
- It never signs in to VectorConnect. You export the file yourself.

A free gift from Alan Hernandez. Not made by Vector Marketing or CUTCO.

## For whoever works on it

Plain HTML, CSS and JavaScript. No build step: what is in this folder is what runs.

```bash
npm test                # the rules and the math
npm run test:browser    # the screens, in Chromium (needs Playwright)
npm start               # opens a local copy
```

`src/` does the work and knows nothing about the screen. `src/ui/` draws it. Never commit anyone's export; tests use
made-up shows. Libraries are kept in `vendor/` with their licenses, never loaded from somewhere else.
