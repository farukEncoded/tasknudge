# Sheet Task Reminder (working name)

Open-source, reusable Google Sheet that sends Telegram reminders to whoever a task is assigned to.
Anyone copies the template sheet, connects their own Telegram bot in a 3-step wizard, and it works.
No server, no hosting, no paid services.

> The parent folder's `../AGENTS.md` (MemoryArt / Lovable rules) is a different project and does NOT apply here.

## Stack
- Google Apps Script (V8), bound to a template Google Sheet. Plain JavaScript, no build step.
- Telegram Bot API over `UrlFetchApp` (outbound) and `getUpdates` polling (inbound).
- `clasp` to sync `src/` with the Apps Script project. Node only for unit tests of pure modules.

## Layout (planned, see docs/PLAN.md)
- `src/`   Apps Script source: `appsscript.json`, `Main.js`, `Setup.js`, `Telegram.js`, `Scheduler.js`,
           `Sheets.js`, `Messages.js`, `Sidebar.html`
- `test/`  Node tests for pure modules (Scheduler, interval parser, Messages)
- `docs/`  PLAN.md (product + architecture spec), later SETUP.md, FAQ.md

## Commands (TBD until T-002 sets them up)
- `npx clasp push`        push `src/` to the Apps Script project
- `npm test`              run unit tests for pure modules

## Conventions
- Find sheet columns by header text, never by letter. Key rows by Task ID, never by row number.
- `Scheduler.js` and `Messages.js` stay pure (no Apps Script globals) so they run in Node tests.
- Read a sheet once per run (`getValues`), write back in one batch (`setValues`).
- Wrap every run in `LockService.getScriptLock()`.
- Bot token lives only in Script Properties, never in a cell, log, commit or `.ai/` file.
- Minimal OAuth scopes (see D-007). Adding a scope needs a DECISIONS entry.
- Escape user text for Telegram HTML parse mode.

## Roles
None assigned. Planner work so far by claude-desktop. Follow the user's instructions per session.

## Auto-commit
Auto-commit: yes

Shared AI protocol: project memory lives in .ai/ (STATE, HANDOFF, DECISIONS, LOG, tasks).
