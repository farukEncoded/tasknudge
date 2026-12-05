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
- D-011 Product name TaskNudge, MIT, English only
- D-012 Recurring tasks become one row per occurrence
- D-013 Telegram buttons ship in v1; owner alerts optional
- D-014 Tick checks Telegram every 1 minute by default
- D-015 Timer fast path: idle ticks only poll Telegram; full sheet run when due or every 15 min
- D-016 Owner overdue alerts: only for sent tasks, grouped per run; day-off repeat rows are "Skipped"
- D-017 Ship install/ paste bundle (3 files) + browser simulator; template via /copy link
- D-018 Public repo github.com/farukEncoded/tasknudge, beta pre-release until field-tested
- D-019 Paste install is 2 files (@OnlyCurrentDoc); README is the beginner install guide

D-001…D-010 were proposed on 2026-12-04 04:25; the user accepted the plan on 2026-12-04 04:35 ("Create it", Smart default, buttons in, MIT, English only).

## D-011 Product name TaskNudge, MIT, English only — active
2026-12-04 · claude-desktop/opus-5.5 · depends on: D-008 · task: T-002
Decision: Name "TaskNudge" (tagline: Telegram task reminders from a Google Sheet). MIT license. All texts English; message wording lives in Messages.js, no template system. Why: user asked for a name that says what it does, MIT, English only, no other templates.

## D-012 Recurring tasks become one row per occurrence — active
2026-12-04 · claude-desktop/opus-5.5 · depends on: D-006, D-009 · task: T-002
Decision: A "Repeat task" column (e.g. "Daily for 1 month", "Weekly, 10 times", "Monthly until 2027-06-30"). Ticking 🔔 (or menu "Create repeat rows") inserts one row per occurrence under the original, IDs T-014.2, T-014.3 …, each with its own due date; max 366. Each occurrence stays quiet until the previous one's due date has passed, then reminds by its own schedule; overdue reminders of an occurrence stop when the next one is due. "Remind how often" (nagging frequency) stays a separate column. Why: user wants e.g. 60 rows with proper due dates; separate rows let each be marked Done. Rejected: a rolling "next occurrence on Done" model (user explicitly asked for all rows up front).

## D-013 Telegram buttons ship in v1; owner alerts optional — active
2026-12-04 · claude-desktop/opus-5.5 · depends on: D-003 · task: T-002
Decision: Every task message has ✅ Done · ⏳ On it · 💤 Tomorrow; taps update the sheet. Owner alerts (task marked Done in Telegram, task overdue) go to the person named in Settings → "Done & overdue alerts to"; empty = off (default). Done/overdue are always visible in the sheet (colours, Status, Activity tab). Why: user's answers.

## D-014 Tick checks Telegram every 1 minute by default — active
2026-12-04 · claude-desktop/opus-5.5 · depends on: D-003 · task: T-002
Decision: Default trigger every 1 minute (Settings: 1/5/10/15). Why: button taps should show in the sheet within a minute; estimated ~25–40 min/day of the 90 min consumer trigger quota. Supersedes the 5-minute default in docs/PLAN.md §2.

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

## D-015 Timer fast path — active
2026-12-04 · claude-desktop/opus-5.5 · depends on: D-014, D-003 · task: T-002
Decision: Each full run saves TN_WAKE = earliest moment anything can be due (next reminder, overdue alert, retry), capped at now + 15 min. Until then tick() only calls getUpdates; if Telegram has news it runs the full engine with that reply (no second fetch). Settings writes, failed edit locks and "Check now" clear TN_WAKE. Why: a 1-minute timer reading the sheet every run could approach the 90 min/day free-account trigger quota on big sheets; the e2e test shows ~1 full run per 15 idle minutes while reminders still go out on the minute. Rejected: 5-minute default (slower button feedback).

## D-016 Owner overdue alerts grouped, only for sent tasks — active
2026-12-04 · claude-desktop/opus-5.5 · depends on: D-013, D-012 · task: T-003
Decision: Overdue alerts are queued per run and sent as one list when there are several; tasks never sent (st.n = 0, e.g. a repeat row due on a day off) never alert. Repeat rows whose whole turn falls on days off show "Skipped: due on a day off". Why: found in the simulator: a daily series on a Mon–Fri team alerted the owner about weekend rows nobody was told about, as separate messages.

## D-017 Distribution: paste bundle, template link, simulator — active
2026-12-04 · claude-desktop/opus-5.5 · depends on: D-008, D-010 · task: T-004
Decision: `npm run build` concatenates src/ into install/TaskNudge.gs (+ Sidebar.html, appsscript.json), committed, with a test that fails when stale. Template = paste-installed sheet with layout built but no bot, shared as a /copy link. `npm run demo` serves a localhost simulator (fake sheet + fake Telegram running the real code). Why: non-developers can install by pasting 3 files; no clasp needed; anyone can try the flow without accounts.

## D-018 Public GitHub repo, beta until field-tested — active
2026-12-04 · claude-desktop/opus-5.5 · depends on: D-008, D-017 · task: T-004
Decision: Publish at github.com/farukEncoded/tasknudge (public, MIT) with CI (npm test on Node 22), issue templates (bug, field test report, idea) and SECURITY.md. First release v1.0.0-beta.1 marked pre-release with install/ files as assets; README says beta. Commits use the owner's GitHub noreply email (the 2 unpublished commits were rewritten for this, user-approved). Why: user asked to publish open source; nothing has run in a real Google Sheet yet, so "stable 1.0.0" would overpromise. Next: v1.0.0 after docs/TESTING.md passes.

## D-019 Paste install is 2 files; README is the beginner guide — active
2026-12-05 · claude-desktop/opus-5.5 · depends on: D-007, D-017 · task: T-004
Decision: `/** @OnlyCurrentDoc */` at the top of src/Config.js (first in the bundle) so Apps Script's auto-detected scopes stay the same four as the manifest, with spreadsheets.currentonly. Users paste only TaskNudge.gs and Sidebar.html; install/appsscript.json still ships as an optional "lock the permissions" step and for clasp. README holds the whole install + setup as 9 numbered steps with raw.githubusercontent.com links to main. Why: user asked for an install "so simple that anyone can follow"; the manifest step (Project Settings checkbox, hidden file) was the hardest one. Code uses no other scope-widening service (checked: no Drive/Gmail/Session/openById). Risk: not yet seen on a real consent screen; docs/TESTING.md phase 1 checks it. Rejected: keeping 3 files (harder), GitHub Pages site (extra setting, not needed yet).
