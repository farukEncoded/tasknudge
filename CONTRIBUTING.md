# Contributing to TaskNudge

Thanks for helping. TaskNudge should stay small, free to run, and easy for non-technical people.

## Layout

```
src/            Apps Script source (pushed as-is; one global scope across files)
  Config.js       constants, column and settings definitions
  Dates.js        day keys, time zones, parsing dates and times
  Rules.js        "Remind how often" and "Repeat task" parsers
  Schedule.js     when the next reminder is due (pure)
  Messages.js     Telegram message texts and buttons (pure)
  Telegram.js     tiny Bot API client
  Store.js        sheet tables, settings, properties, triggers
  Engine.js       one run: Telegram updates, people, repeat rows, sending, write-back
  Layout.js       builds and repairs the tabs
  Main.js         menu, triggers (handleEdit, tick), sidebar API (tn*)
  Sidebar.html    Setup & status panel
  appsscript.json manifest (V8, minimal scopes)
install/        generated paste-install files (npm run build) — commit them with your change
test/           Node tests: fakes.js (Google + Telegram fakes), harness.js, unit, e2e, bundle
tools/          build.js, demo-server.js + demo.html (browser simulator)
docs/           SETUP (users), INSTALL, FAQ, TESTING (real-world checklist), PLAN (design notes)
```

## Develop

Requires Node 22 or newer (the test command uses a file pattern). No dependencies to install.

```
npm test          # all tests: real src/ code against a fake Sheet, fake Telegram and a fake clock
npm run demo      # simulator at http://127.0.0.1:5178: click through setup, tasks and Telegram
npm run build     # regenerate install/ after changing src/ (a test fails if you forget)
```

To try changes in a real sheet, either paste `install/` files (see [docs/INSTALL.md](docs/INSTALL.md)) or
use clasp (`.clasp.json.example`, `npm run push`). Never commit `.clasp.json`, `.clasprc.json` or a token.

## Rules of the code

- Find sheet columns by header text, never by letter. Key rows by Task ID, never by row number.
- `Schedule.js`, `Messages.js`, `Rules.js`, `Dates.js` stay free of Apps Script services, so they run in Node.
- Read a sheet once per run (`getValues`) and write back in batches (`setValues`).
- Every run holds `LockService.getScriptLock()`.
- The bot token lives only in Script Properties: never in a cell, log, message or commit.
- Escape user text for Telegram HTML (`esc_`).
- Adding an OAuth scope is a big deal for users (new consent screen); discuss it in an issue first.
- Keep the timer fast path cheap: anything time-based must call `noteWake_` so idle runs can skip the sheet.
- Plain English in the sheet, the panel and messages. Short sentences, no jargon.

## Before you open a pull request

- `npm test` passes and you added a test for the change (e2e tests in `test/e2e.test.js` read like stories).
- `npm run build` is run and `install/` is committed.
- User-visible changes are in `CHANGELOG.md` and, if needed, `docs/SETUP.md` / `docs/FAQ.md`.
- For changes to sending, triggers or permissions: run the relevant part of [docs/TESTING.md](docs/TESTING.md)
  in a real sheet.
