# Plan: Sheet Task Reminder

> **Status (2026-12-04):** built as TaskNudge 1.0.0. This is the original design; where they differ, the code,
> [SETUP.md](SETUP.md) and `.ai/DECISIONS.md` win: the timer runs every minute with a fast path (D-014, D-015),
> repeat tasks create one row per occurrence (D-012), Telegram buttons are in v1 (D-013), owner alerts are
> grouped and only for sent tasks (D-016).

Planner: claude-desktop/opus-5.5 · 2026-12-04 · Status: proposed, awaiting user OK on open questions (bottom).

## 1. The product in one paragraph
A Google Sheet template. You list tasks (what, who, by when), tick a 🔔 checkbox, and the assignee gets a
Telegram message right away, then reminders on the schedule you picked until the task is marked Done. The
assignee can tap ✅ Done in Telegram and the sheet updates itself. Everything runs inside the user's own Google
account with their own Telegram bot: free, private, nothing to host. Open source (MIT).

## 2. Architecture (why it is built this way)
```
 Google Sheet (template copy)                      Telegram
 ┌───────────────────────────┐   sendMessage     ┌──────────────┐
 │ Tasks · People · Settings │ ───────────────▶  │ user's own   │ ──▶ assignee's chat
 │ Activity                  │                   │ bot (BotFather)
 │ Apps Script (bound)       │ ◀─── getUpdates ── │              │ ◀── taps Start / ✅ Done
 │  • installable onEdit     │   (polled by       └──────────────┘
 │  • time trigger "tick"    │    the tick)
 └───────────────────────────┘
```
- **Apps Script bound to the sheet** (D-001): no server, no cost, copies with the sheet.
- **Bring your own bot** (D-002): user makes a bot in @BotFather (2 min) and pastes the token. One bot per sheet.
- **Polling, not webhooks** (D-003): an Apps Script web app answers POSTs with a 302 redirect, which Telegram
  reports as "Wrong response from the webhook: 302 Moved Temporarily" and retries. Polling `getUpdates` from the
  tick needs no web-app deployment either. Cost: button taps reach the sheet within the tick interval (default 5 min).
- **Checkbox = the button** (D-004): drawn buttons can't sit per row and don't run in the mobile app. A checkbox
  plus an installable onEdit trigger works per row, for collaborators, and (to verify in T-001) on phones.

## 3. Sheet layout
### Tab "Tasks" (frozen header, filter on, banded rows)
| Column | Filled by | Behaviour |
|---|---|---|
| ID | script | `T-001`, `T-002`… assigned when Task is first typed |
| Task | user | one or two lines |
| Assigned to | user | dropdown from People tab |
| Due | user | date (double-click = date picker) |
| Status | user or Telegram | dropdown chips: Not started · In progress · Blocked · Done |
| Notes | user | free text, included in the message |
| 🔔 Remind | user | **checkbox**. Tick → sends "New task" now and starts the schedule. Untick → stops. |
| Repeat | user | dropdown: **Smart** (default) · Once · Daily · Every 2 days · Weekly · or type `every 3 days` / `every 6 hours` |
| Last sent | script | grey, protected (warning only) |
| Next | script | grey, shows when the next reminder goes out, or why not ("⏳ Rahim not connected") |
| _state | script | hidden: message id, send count |

Rules: Status = Done → reminders stop automatically and the row greys out. Columns are found by header text, so
users can add or reorder columns (D-006).

### Tab "People"
| Name | Telegram | Invite link | _chat_id (hidden) |
|---|---|---|---|
| Rahim | ✅ Connected | t.me/AcmeTasksBot?start=k7Qx… | 123456 |
| Karim | ⏳ Waiting: send them the link | t.me/AcmeTasksBot?start=p2Mz… | |

Adding a name creates an invite link. The person taps it, Telegram opens, they press **Start**, and the next
tick matches the code, saves the chat id, flips the status to ✅ and the bot says hello (D-005). Nobody has to
find a "chat id".

### Tab "Settings"
Bot (read-only, e.g. @AcmeTasksBot) · Time zone · Daily send time (09:00) · Working days (Sun–Thu / Mon–Fri…) ·
Notify me on status changes (yes/no) · Message templates (editable, any language, e.g. Bangla).
The bot token is NOT here: it is kept in Script Properties (D-007).

### Tab "Activity"
Time · Task · Person · Event (sent, failed + reason, marked Done from Telegram, connected). Trimmed to 1,000 rows.

### Menu "🔔 Reminders" (desktop only; phones use the checkbox)
Setup wizard · Send now (selected rows) · Pause all / Resume · Check bot & people · Help

## 4. Setup wizard (sidebar, 3 steps)
1. **Connect your bot**: link to @BotFather with 3 lines of instructions, paste token → `getMe` → "✅ Connected to @AcmeTasksBot".
2. **Add your people**: type names in People → copy each invite link → send it via WhatsApp/SMS → statuses turn ✅.
3. **Switch on**: choose send time and working days → installs the triggers → "Send me a test message".

First run shows Google's "This app isn't verified" screen (Advanced → Go to …). Unavoidable for a copied
template; the guide shows it with a screenshot, and minimal scopes keep the consent list short.

## 5. Telegram messages (HTML, editable templates)
```
📌 New task for you · T-014
Send the March invoice to the client
📅 Due Thu 12 Dec (in 3 days)
📝 Use the new template
[ ✅ Done ]  [ ⏳ Working on it ]  [ 💤 Tomorrow ]
```
Reminder: `⏰ T-014 is due tomorrow` · Due day: `⚠️ T-014 is due today` · Overdue: `🔴 T-014 is 2 days overdue`.
A button tap writes Status (or snoozes), logs it in Activity, edits the message to "✅ Marked done 10:42",
and, if enabled, tells the sheet owner. (Buttons arrive in T-003.)

## 6. Reminder logic
- **Smart** (default): 3 days before, 1 day before, on the due day, then daily while overdue.
- **Once**: only the "New task" message. **Daily / Every 2 days / Weekly / every N days**: at the send time on working days.
- **every N hours**: by elapsed time, only inside working hours.
- Every mode: stops at Done; message wording adapts to due date (due soon / today / overdue).
- No due date: Smart behaves like Every 2 days.

Tick (time trigger, default every 5 min, configurable 1–15):
1. Take the script lock. 2. Poll `getUpdates` (store offset; handle `/start <code>` and button taps).
3. Read Tasks once; for each row with 🔔 on, not Done, person connected and Next ≤ now: send.
4. Write Last sent / Next / Activity in one batch. Each sent row is written right after its send (no double sends).

## 7. Limits (personal Gmail; Workspace limits are higher)
- Trigger runtime 90 min/day: 5-min tick ≈ 288 runs × ~2 s ≈ 10 min/day. 1-min tick ≈ 48 min/day.
- URL fetches 20,000/day: polling + messages, far below.
- Target: a few hundred open tasks and up to ~50 people per sheet.

## 8. Security & privacy
- Data stays in the user's Google account and Telegram. No third-party server.
- Token in Script Properties. Anyone with **edit** access can open the script and see it: share edit only with
  trusted people (viewers and commenters are fine). Documented in the guide.
- Copy detection: the script stores the sheet's ID; in a copy it refuses to run until setup is redone, so two
  sheets never fight over one bot.
- Only chat ids that joined through an invite code get messages; strangers who press Start get a polite refusal.
- Scopes: `spreadsheets.currentonly`, `script.external_request`, `script.scriptapp`, `script.container.ui`.

## 9. Repo
```
src/   appsscript.json  Main.js  Setup.js  Telegram.js  Scheduler.js  Sheets.js  Messages.js  Sidebar.html
test/  scheduler.test.js  messages.test.js
docs/  PLAN.md  SETUP.md  FAQ.md
README.md  LICENSE (MIT)  CONTRIBUTING.md
```

## 10. Phases
| Task | Release | What |
|---|---|---|
| T-001 | spike | Prove the 5 risky assumptions on a scratch sheet |
| T-002 | v0.1 MVP | Template, wizard, People invites, checkbox start/stop, Repeat modes, Activity, Send now |
| T-003 | v0.2 | Telegram buttons (Done / Working / Snooze), owner notifications, daily digest |
| T-004 | v1.0 | Docs with screenshots + GIF, template copy link, GitHub release, demo video |
| later | — | Telegram groups as assignees, several assignees, recurring tasks, Marketplace add-on (no warning screen), optional webhook "instant mode", email fallback |

Rejected: n8n/Zapier/Make (accounts + paid tiers per user), own Node/Python bot server (hosting and upkeep,
data leaves Google), AppSheet (licensing), drawn buttons (no per-row, no mobile).

## 11. Open questions for the user
1. Default Repeat mode: Smart (recommended) or Daily?
2. Telegram ✅ Done buttons in v0.2 (recommended, ships MVP sooner) or already in the MVP?
3. Should the sheet owner get Telegram notices when someone marks a task done / a task goes overdue?
4. Product name, and MIT license OK?
5. Default message language: English with a Bangla template included?
