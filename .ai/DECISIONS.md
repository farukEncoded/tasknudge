# Decisions

## Index (active)
- D-001 Apps Script bound to a template sheet, no server
- D-002 Bring-your-own Telegram bot, one bot per sheet
- D-003 Inbound via getUpdates polling, not webhooks
- D-004 Per-row checkbox + installable onEdit as the "button"
- D-005 Assignees register via deep-link invite codes
- D-006 Columns by header text, rows by Task ID
- D-007 Token in Script Properties, minimal scopes, copy detection
- D-008 Distribute as template copy link + GitHub repo (MIT)
- D-009 Repeat modes: Smart default, presets, typed custom
- D-010 Plain JS, pure modules unit-tested in Node

All entries below were proposed by the planner on 2026-12-04; the user has not yet confirmed them (see docs/PLAN.md §11).

## D-001 Apps Script bound to a template sheet, no server — active
2026-12-04 · claude-desktop/opus-5.5 · depends on: - · task: T-002
Decision: All logic in Google Apps Script bound to the sheet. Why: free, nothing to host, copies with the sheet, "anyone can plug in". Rejected: Node/Python bot server (hosting, upkeep, data leaves Google); n8n/Zapier/Make (accounts, paid tiers); AppSheet (licensing).

## D-002 Bring-your-own Telegram bot, one bot per sheet — active
2026-12-04 · claude-desktop/opus-5.5 · depends on: D-001 · task: T-002
Decision: Each user creates a bot in @BotFather and pastes its token. One token serves one sheet only. Why: no shared infrastructure, privacy, no rate limits shared between users; getUpdates has a single consumer. Rejected: one central bot run by the project (needs a server, all users' data passes through it).

## D-003 Inbound via getUpdates polling, not webhooks — active
2026-12-04 · claude-desktop/opus-5.5 · depends on: D-001, D-002 · task: T-001
Decision: A time-driven "tick" (default 5 min) polls getUpdates and stores the offset. Why: Apps Script web apps answer POSTs with a 302 redirect, which Telegram treats as a failed webhook and retries; polling also needs no web-app deployment. Rejected: webhook to doPost (flaky, deploy friction). Revisit as optional "instant mode" later.

## D-004 Per-row checkbox + installable onEdit as the "button" — active
2026-12-04 · claude-desktop/opus-5.5 · depends on: D-001 · task: T-001, T-002
Decision: A 🔔 Remind checkbox per row; an installable onEdit trigger (created by the wizard) sends on tick/untick. Menu + sidebar only for setup and bulk actions. Why: drawn buttons can't be per row and don't run in the mobile app; simple onEdit can't call UrlFetchApp. Risk: firing from the mobile app must be verified in T-001.

## D-005 Assignees register via deep-link invite codes — active
2026-12-04 · claude-desktop/opus-5.5 · depends on: D-002, D-003 · task: T-002
Decision: Each People row gets `t.me/<bot>?start=<random code>`; the poller matches `/start <code>` and saves the chat id. Why: bots can't message someone first, and nobody should have to look up a chat id. Rejected: typing chat ids or phone numbers by hand.

## D-006 Columns by header text, rows by Task ID — active
2026-12-04 · claude-desktop/opus-5.5 · depends on: - · task: T-002
Decision: Locate columns by header label; identify rows by the ID column. Why: users will insert, reorder, sort and filter.

## D-007 Token in Script Properties, minimal scopes, copy detection — active
2026-12-04 · claude-desktop/opus-5.5 · depends on: D-001 · task: T-002
Decision: Token only in Script Properties. Scopes: spreadsheets.currentonly, script.external_request, script.scriptapp, script.container.ui. Store the spreadsheet ID; refuse to run in a copy until setup is redone. Why: shorter consent screen, no token in cells, two sheets never share one bot. Known limit: sheet editors can see the token in the script editor (document it).

## D-008 Distribute as template copy link + GitHub repo (MIT) — active
2026-12-04 · claude-desktop/opus-5.5 · depends on: D-001 · task: T-004
Decision: Public template sheet shared via a `/copy` link; source on GitHub, synced with clasp, MIT license. Why: one click to get started. Rejected for now: Workspace Marketplace add-on (needs OAuth verification; later, removes the "unverified app" screen).

## D-009 Repeat modes: Smart default, presets, typed custom — active
2026-12-04 · claude-desktop/opus-5.5 · depends on: - · task: T-002
Decision: Dropdown Smart (3d, 1d before, due day, daily overdue) · Once · Daily · Every 2 days · Weekly; validation set to "warning" so users can type `every N days|hours`. Day modes fire at the daily send time on working days. Why: one sensible default, still flexible, no extra columns.

## D-010 Plain JS, pure modules unit-tested in Node — active
2026-12-04 · claude-desktop/opus-5.5 · depends on: D-001 · task: T-002
Decision: No TypeScript/build. Scheduler and Messages have no Apps Script globals and are tested with Node. Why: anyone can read or paste the code in the Apps Script editor; logic still gets tests.
