# 🔔 TaskNudge

[![Tests](https://github.com/farukEncoded/tasknudge/actions/workflows/test.yml/badge.svg)](https://github.com/farukEncoded/tasknudge/actions/workflows/test.yml)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)
[![Latest release](https://img.shields.io/github/v/release/farukEncoded/tasknudge?include_prereleases)](https://github.com/farukEncoded/tasknudge/releases)

**Telegram task reminders from a Google Sheet.** Write a task, pick who it is for and when it is due, tick 🔔.
That person gets the task on Telegram right away, then gentle reminders until it is done. They tap **✅ Done**
in Telegram and the sheet updates itself.

No server, no app to install, no subscription. It runs inside your own Google Sheet with your own Telegram bot,
for free.

> **Status: beta (1.0.0-beta.1).** Every feature is covered by automated tests that run the real code against
> a simulated Google Sheet and Telegram, but it is still being field-tested in real sheets. Please try it on a
> test sheet first, and [report what you find](https://github.com/farukEncoded/tasknudge/issues/new/choose).

| In the sheet | In Telegram |
|---|---|
| `T-001 · Send the monthly report · Rahim · Mon 7 Dec · 🔔 ☑ · Smart` | 📌 **New task** · T-001<br>**Send the monthly report**<br>📅 Due Mon 7 Dec (in 3 days)<br>`✅ Done` `⏳ On it` `💤 Tomorrow` |

## What it does

- **One tick to start.** Tick **🔔 Remind** on a row: the person gets the task at once, with buttons.
- **Smart reminders by default.** 3 days before, 1 day before, on the due day, then once a day while overdue
  (only on your work days, at the time you choose). Or pick *Once, Daily, Every 2 days, Weekly, Every 4 hours*,
  or type your own like *every 3 days*.
- **Buttons that update the sheet.** ✅ Done sets Status to Done and stops reminders. ⏳ On it sets
  *In progress*. 💤 Tomorrow snoozes until the next work day.
- **Repeating tasks.** Write *Daily for 1 month*, *Weekdays for 1 month*, *Weekly, 10 times* or
  *Monthly until 2027-06-30* in **Repeat task**. Ticking 🔔 creates one row per occurrence, each with its
  own due date and its own Done, and reminds one occurrence at a time.
- **Optional alerts for you.** Pick yourself in Settings and get a Telegram message when someone taps Done,
  or when a task becomes overdue (several at once arrive as one list).
- **Everything is visible.** *Next reminder* and *Last sent* columns on every row, and an **Activity** tab
  that logs every message, tap and problem.
- **Safe to use like a normal sheet.** Sort, filter, move columns, add your own columns, copy rows.
  TaskNudge finds columns by their header and rows by Task ID.

## Get started

You need a Google account and Telegram. Setup takes about 5 minutes.

1. **Get the sheet.** Got a TaskNudge template link? Open it and click **Make a copy**.
   Otherwise install it into any Google Sheet by pasting 3 files from the
   [latest release](https://github.com/farukEncoded/tasknudge/releases) (10 minutes, no coding):
   [docs/INSTALL.md](docs/INSTALL.md).
2. **Open the menu 🔔 TaskNudge → Setup & status** (on a computer). Allow the permissions Google asks for.
3. **Connect a Telegram bot.** Create one with @BotFather in two minutes and paste its token.
4. **Add your people** on the People tab and send each one their personal invite link.
5. **Write a task, pick the person and due date, tick 🔔 Remind.**

The full step-by-step guide, with what every column and setting does: **[docs/SETUP.md](docs/SETUP.md)**.
Questions and problems: **[docs/FAQ.md](docs/FAQ.md)**.

## How it works

```
Google Sheet ──(Apps Script, inside your Google account)──► Telegram Bot API ──► people's Telegram
     ▲                                                              │
     └──────────── button taps, read every minute ◄─────────────────┘
```

- The code is a Google Apps Script bound to your sheet. Google runs it for you on a timer (every minute
  by default) and when you edit the sheet.
- It talks only to Telegram (`api.telegram.org`), using **your own** bot. There is no TaskNudge server,
  no tracking, no third party.
- Your bot token is stored in the script's private settings, never in a cell.

## Limits worth knowing

- Free Google accounts allow 90 minutes of timer run time per day. TaskNudge skips idle minutes quickly
  (about one full sheet read every 15 minutes), so normal team sheets stay far below this.
- Setup (menu and sidebar) needs a computer. Day-to-day use (writing tasks, ticking 🔔, changing Status)
  works in the Google Sheets phone app too.
- One bot per sheet. Each person must press **Start** once (Telegram does not let bots message people first).
- Anyone who can **edit** the sheet can see the bot token in the script settings. Share edit access only
  with people you trust; give everyone else view or comment access.

## For developers

Plain JavaScript on Google Apps Script, no build step for the script itself. The core is covered by
Node tests that run the real code against a fake Google Sheet and a fake Telegram, and there is a local
simulator you can click through in a browser. See [CONTRIBUTING.md](CONTRIBUTING.md).

```
npm test          # unit + end-to-end tests
npm run demo      # simulator at http://127.0.0.1:5178
npm run build     # regenerate install/ (paste-install files)
```

## Help and feedback

- Questions and problems: [docs/FAQ.md](docs/FAQ.md), then [open an issue](https://github.com/farukEncoded/tasknudge/issues/new/choose).
- Tried it in a real sheet? A [field test report](https://github.com/farukEncoded/tasknudge/issues/new?template=field-test-report.md)
  helps everyone. **Never post your bot token.**
- Security issues: see [SECURITY.md](SECURITY.md).

## License

MIT. See [LICENSE](LICENSE). Contributions welcome: [CONTRIBUTING.md](CONTRIBUTING.md).
