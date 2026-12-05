# Testing TaskNudge

## What the automated tests cover

`npm test` runs the real `src/` code (not a copy) inside Node with strict fakes of SpreadsheetApp, ScriptApp,
PropertiesService, LockService, UrlFetchApp, Utilities and HtmlService, a fake Telegram Bot API and a fake
clock. The end-to-end tests read like stories: build the sheet, connect a bot, invite people, tick 🔔, move
time forward, tap buttons, and check every message and cell. They cover Smart and custom schedules,
repeat rows, buttons, owner alerts, blocked bots, rate limits, revoked tokens, copies, sorting, reordered
columns, locks, the timer fast path and the install bundle.

`npm run demo` opens the same code in a browser simulator with a pretend sheet and pretend phones.

## What only a real sheet can prove

Fakes can't prove how Google and Telegram really behave. Run this checklist in a real sheet before each
release, and whenever you change sending, triggers, the panel or permissions. It takes about 30 minutes plus
a day of waiting for the last two items. Use a test bot and a test sheet, never a production one.

### 1. Install and permissions
- [ ] Paste-install into a new sheet with only the two files, no `appsscript.json` ([README](../README.md#install-10-minutes)).
      The 🔔 TaskNudge menu appears after reload.
- [ ] Setup & status: the consent screen lists exactly the four permissions in [SETUP.md](SETUP.md), and
      "this spreadsheet" only (not all your spreadsheets). If it asks for more, `@OnlyCurrentDoc` did not work
      (D-019): report it, and use the manifest from [INSTALL.md](INSTALL.md) A, *Optional: lock the permissions*.
- [ ] Tasks, People, Settings and Activity tabs appear with two example rows; dropdowns, checkboxes and
      the date picker work; the `_state` column is hidden.

### 2. Bot and people
- [ ] Connect a new BotFather token: panel says **Running**; Settings → Bot shows `@yourbot`;
      *Extensions → Apps Script → Triggers* shows one `tick` (every minute) and one `handleEdit`.
- [ ] A wrong token shows a clear error and changes nothing.
- [ ] Add two people; each gets an invite link. Opening a link on a phone opens Telegram with **Start**;
      after Start: welcome message, People tab ✅ Connected within a minute, panel shows *Connected*.
- [ ] **Send test** delivers a message.

### 3. Sending (computer and phone)
- [ ] On a computer: write a task, pick a person and a due date in 3 days, tick 🔔 → the message arrives
      within seconds; *Last sent* ✓; *Next reminder* shows a date.
- [ ] In the **Google Sheets phone app** (Android and iPhone if you can): add a task and tick 🔔 → it arrives
      within seconds, or at the latest within 15 minutes. Note which.
- [ ] Change the due date → *Due date changed* message. Change the person → the new person gets it.

### 4. Buttons
- [ ] ⏳ On it → Status *In progress* within a minute; the message updates.
- [ ] 💤 Tomorrow → *Snoozed until …*; nothing until then.
- [ ] ✅ Done → Status *Done*, reminders stop, alerts person gets *✅ Done*.
- [ ] Reassign a sent task to the other person, then tap a button on the first person's old message →
      *not assigned to you any more*; the sheet is unchanged.

### 5. Schedule
- [ ] Set *Send reminders at* to a time 5–15 minutes ahead. A Smart task due tomorrow gets *⏰ Due tomorrow* at that time.
- [ ] `every 1 hour` on a task: reminders hourly inside the send window, none after *Hourly reminders stop at*.
- [ ] Pause all → nothing is sent; Resume → catches up within the window.

### 6. Repeat tasks
- [ ] `Daily, 5 times` with a due date, tick 🔔 → 4 rows appear below with the next dates; only the first is sent.
- [ ] Delete repeat rows (menu) → the 4 rows go; the first row stays with its rule.

### 7. Copies, disconnect, template
- [ ] *File → Make a copy* of the connected sheet. In the copy, Setup & status says it is a copy and needs its
      own bot; the copy sends nothing. The original keeps working.
- [ ] Disconnect the bot → triggers gone, nothing sent.
- [ ] Publish a template ([INSTALL.md](INSTALL.md) B) and open the `/copy` link from a second Google account:
      the copy works end to end and the template owner sees none of its data.

### 8. After 24 hours
- [ ] *Apps Script → Executions*: `tick` runs every minute; most take under a second; there are no failures.
- [ ] Add up the day's `tick` time (or estimate: runs × typical duration). It must be well under 90 minutes
      for a free account. Write the numbers in the release notes.

Record the date, the account type (free / Workspace), the phone apps used and any surprises in `CHANGELOG.md`.
