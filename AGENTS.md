# TaskNudge

Open-source, reusable Google Sheet that sends Telegram reminders to whoever a task is assigned to.
Anyone copies the template sheet, connects their own Telegram bot in a 3-step wizard, and it works.
No server, no hosting, no paid services.

> The parent folder's `../AGENTS.md` (MemoryArt / Lovable rules) is a different project and does NOT apply here.

## Stack
- Google Apps Script (V8), bound to a template Google Sheet. Plain JavaScript, no build step.
- Telegram Bot API over `UrlFetchApp` (outbound) and `getUpdates` polling (inbound).
- `clasp` to sync `src/` with the Apps Script project. Node only for unit tests of pure modules.

## Layout
- `src/`      Apps Script source: Config, Dates, Rules, Schedule, Messages (pure) · Telegram, Store,
              Engine, Layout, Main (Apps Script) · Sidebar.html · appsscript.json
- `install/`  generated paste-install files (`npm run build`); commit them with every src change
- `test/`     fakes.js + harness.js run the real src in Node; unit, e2e and bundle tests
- `tools/`    build.js, demo-server.js + demo.html (browser simulator on 127.0.0.1:5178)
- `docs/`     SETUP (users), INSTALL, FAQ, TESTING (real-world checklist), PLAN (original design)

## Commands
- `npm test`         all tests (Node 22+)
- `npm run demo`     simulator; `.claude/launch.json` has it as "tasknudge-demo"
- `npm run build`    regenerate install/ (a test fails when it is stale)
- `npm run push`     clasp push (needs a local .clasp.json, see .clasp.json.example)

## Conventions
- Find sheet columns by header text, never by letter. Key rows by Task ID, never by row number.
- `Scheduler.js` and `Messages.js` stay pure (no Apps Script globals) so they run in Node tests.
- Read a sheet once per run (`getValues`), write back in one batch (`setValues`).
- Wrap every run in `LockService.getScriptLock()`.
- Anything time-based must call `noteWake_` (timer fast path, D-015).
- Bot token lives only in Script Properties, never in a cell, log, commit or `.ai/` file.
- Minimal OAuth scopes (see D-007). Adding a scope needs a DECISIONS entry.
- Escape user text for Telegram HTML parse mode.

## Roles
None assigned. Planner work so far by claude-desktop. Follow the user's instructions per session.

## Auto-commit
Auto-commit: yes

Shared AI protocol: project memory lives in .ai/ (STATE, HANDOFF, DECISIONS, LOG, tasks).
