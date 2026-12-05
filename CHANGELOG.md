# Changelog

## Unreleased

- Install needs only two files now (`TaskNudge.gs` and `Sidebar.html`). An `@OnlyCurrentDoc` line keeps
  the permission to this one spreadsheet, so pasting `appsscript.json` is optional.
- README is now a plain step-by-step install and setup guide with direct links to the files to copy.
- Setup panel: the version no longer pushes the title onto two lines; after the first setup the sheet
  opens on the Tasks tab.

## 1.0.0-beta.1 — 2026-12-04

First public release, for field testing. All automated tests pass; the checklist in
[docs/TESTING.md](docs/TESTING.md) has not yet been run in a real Google Sheet.

- Tasks tab with ID, Task, Assigned to, Due, Status, Notes, Repeat task, 🔔 Remind, Remind how often,
  Next reminder and Last sent. Columns found by header, rows by Task ID.
- Setup panel: connect a Telegram bot, personal invite links, send time, work days, alerts, test message,
  pause, status and last error.
- Reminders: Smart (3 days before, 1 day before, due day, then daily while overdue), Once, Daily,
  Every N days/weeks, Every N hours, within work days and a send window.
- Telegram buttons ✅ Done, ⏳ On it, 💤 Tomorrow, and `/tasks`.
- Repeating tasks: "Daily for 1 month", "Weekdays for 1 month", "Weekly, 10 times",
  "Monthly until 2027-06-30" … create one row per occurrence and remind one at a time.
- Optional Done and Overdue alerts to one person; overdue alerts are grouped.
- Activity tab, copy detection, Repair sheet layout, Send reminder now, Create / Delete repeat rows,
  New invite link.
- Timer fast path: idle minutes only ask Telegram for news; the sheet is read when something can be due
  and at least every 15 minutes.

Permissions (`appsscript.json`): `spreadsheets.currentonly`, `script.external_request`,
`script.scriptapp`, `script.container.ui`.
