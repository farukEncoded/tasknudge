# 🔔 TaskNudge

[![Tests](https://github.com/farukEncoded/tasknudge/actions/workflows/test.yml/badge.svg)](https://github.com/farukEncoded/tasknudge/actions/workflows/test.yml)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)
[![Latest release](https://img.shields.io/github/v/release/farukEncoded/tasknudge?include_prereleases)](https://github.com/farukEncoded/tasknudge/releases)

**Telegram reminders for the tasks in your Google Sheet.**

Write a task, choose who it is for, tick 🔔. That person gets the task on Telegram with a **✅ Done** button,
and a few friendly reminders until it is done. When they tap Done, your sheet updates by itself.

- **Free.** It runs inside your own Google Sheet. No server, no subscription.
- **No coding.** You copy, paste and click. About 15 minutes the first time.
- **Private.** It only talks to Telegram, through your own bot. Nobody else sees your tasks.

> **Beta.** Everything is tested automatically, but it is still being tried in real sheets. Start with a test
> sheet, and please [tell us what you find](https://github.com/farukEncoded/tasknudge/issues/new/choose).

## What it looks like

| In your sheet | In their Telegram |
|---|---|
| `T-001 · Send the monthly report · Rahim · Mon 7 Dec · 🔔 ☑` | 📌 **New task** · T-001<br>**Send the monthly report**<br>📅 Due Mon 7 Dec (in 3 days)<br>`✅ Done` `⏳ On it` `💤 Tomorrow` |

## What you need

- A Google account and a computer (for the setup).
- Telegram, for you and for everyone you give tasks to.

---

## Install (10 minutes)

> **Someone sent you a TaskNudge template link?** Open it, click **Make a copy**, and jump to [step 6](#set-up-5-minutes).

**Step 1. Make a new Google Sheet.**
Type `sheets.new` in your browser's address bar and press Enter. Give the sheet a name, for example *Team Tasks*.

**Step 2. Open the script editor.**
In the sheet's menu click **Extensions → Apps Script**. A new tab opens.
Click **Untitled project** at the top left and rename it to **TaskNudge**.

**Step 3. Paste the code.**
1. Open this link: **[TaskNudge.gs](https://raw.githubusercontent.com/farukEncoded/tasknudge/main/install/TaskNudge.gs)**. You see a page of code.
2. Press **Ctrl+A**, then **Ctrl+C** to copy all of it (on a Mac: **⌘A**, **⌘C**).
3. Go back to the script editor. Click inside the code, press **Ctrl+A**, then **Ctrl+V**. The new code replaces the old.

**Step 4. Add the setup panel.**
1. In the script editor, click the **+** next to *Files*, then **HTML**. Type `Sidebar` and press Enter.
   (Exactly that name, with a capital S.)
2. Open this link: **[Sidebar.html](https://raw.githubusercontent.com/farukEncoded/tasknudge/main/install/Sidebar.html)** and copy all of it (**Ctrl+A**, **Ctrl+C**).
3. Go back to the new `Sidebar.html` file in the editor, press **Ctrl+A**, then **Ctrl+V**.

**Step 5. Save and reload.**
Press **Ctrl+S** to save. Close the script tab, go back to your sheet and reload the page.
After a few seconds a **🔔 TaskNudge** menu appears at the top, next to *Help*.

## Set up (5 minutes)

**Step 6. Allow permissions.**
Click **🔔 TaskNudge → Setup & status**. Google asks for your permission:
1. Click **Continue** and choose your Google account.
2. You see *"Google hasn't verified this app"*. That is normal for a script in your own sheet.
   Click **Advanced**, then **Go to TaskNudge (unsafe)**.
3. If Google shows checkboxes, tick **Select all**. Click **Allow**.

TaskNudge can only see this one spreadsheet and talk to Telegram ([what each permission is for](docs/SETUP.md#step-2-open-setup-and-allow-permissions)).
The setup panel opens on the right. If it doesn't, click **Setup & status** again.

**Step 7. Make your Telegram bot.**
1. In Telegram, search for **@BotFather** (blue tick), open it and send `/newbot`.
2. Choose a name, for example *Team Tasks*, and a username that ends in `bot`, for example `acme_tasks_bot`.
3. BotFather replies with a long **token** like `123456789:AAH...`. Copy it.
4. Paste it into the setup panel and click **Connect**. The panel turns green.

Keep the token private, like a password. Never post it anywhere.

**Step 8. Add your people.**
1. In the panel, click **Open People tab**. Type one name per row. Add yourself too.
2. Each name gets a personal **invite link** within a few seconds. Send each person their own link
   (WhatsApp, email, anything).
3. They tap the link, Telegram opens, and they press **Start**. Their row then shows **✅ Connected**.

**Step 9. Send your first task.**
Go to the **Tasks** tab. Write a task, pick the person in **Assigned to**, pick a **Due date**, and tick **🔔 Remind**.
They get it on Telegram right away. 🎉 That's it.

---

## Using it

| You want to… | Do this |
|---|---|
| Send a task | Fill in a row and tick **🔔 Remind**. |
| Choose how often it reminds | Leave **Remind how often** on *Smart*, or pick *Once*, *Daily*, *Weekly*, *Every 4 hours*, or type your own like *every 3 days*. |
| Make a repeating task | Write *Daily for 1 month*, *Weekly, 10 times* or *Monthly until 2027-06-30* in **Repeat task**, then tick 🔔. |
| Stop reminders | They tap **✅ Done**, or you set **Status** to *Done*. |
| Hear when tasks are done or late | In the panel, set **Done & overdue alerts to** yourself. |
| Pause everything | Click **⏸ Pause all** in the panel. |

**Smart** reminders go out 3 days before, 1 day before and on the due day, then once a day while the task is
overdue. They only go out on your work days, at the time you choose in the panel (09:00 by default).

People can tap **✅ Done**, **⏳ On it** (sets *In progress*) or **💤 Tomorrow** (snoozes to the next work day).
The sheet shows the **Next reminder** and **Last sent** for every task, and the **Activity** tab logs everything.

Full guide with every column and setting: **[docs/SETUP.md](docs/SETUP.md)**.
Something not working? **[docs/FAQ.md](docs/FAQ.md)**.

## Give it to your team or friends

Make a template once, and others can get their own TaskNudge with one click, without pasting any code:

1. Do the [Install](#install-10-minutes) steps in a new sheet. Open **Setup & status** once and allow the
   permissions, but **don't connect a bot** and don't add people.
2. Click **Share** → *General access* → **Anyone with the link** (Viewer). Copy the link.
3. Change the end of the link from `/edit...` to `/copy`, like this:
   `https://docs.google.com/spreadsheets/d/<long id>/copy`
4. Send that link. Each person clicks **Make a copy** and starts at step 6 with their own bot.
   Their copy is fully theirs; you never see their tasks.

More detail: [docs/INSTALL.md](docs/INSTALL.md#b-publish-a-template-for-others).

## Good to know

- **Setup needs a computer.** After that, writing tasks and ticking 🔔 also works in the Google Sheets phone app.
- **Everyone presses Start once.** Telegram does not let a bot message someone who hasn't.
- **Who can see the token:** anyone with *edit* access to the sheet. Give edit access only to people you
  trust, and view or comment access to everyone else.
- **Free Google accounts** allow 90 minutes of script time a day. TaskNudge uses very little of it.
- **Updating** to a new version: paste the two files again ([how](docs/INSTALL.md#c-update-to-a-new-version)).
  Your tasks, people and settings stay.

## Help and feedback

- Questions: [docs/FAQ.md](docs/FAQ.md), then [open an issue](https://github.com/farukEncoded/tasknudge/issues/new/choose).
- Tried it in a real sheet? A [field test report](https://github.com/farukEncoded/tasknudge/issues/new?template=field-test-report.md)
  helps a lot. **Never post your bot token.**
- Security problems: [SECURITY.md](SECURITY.md).

## For developers

Plain JavaScript on Google Apps Script. Node tests run the real code against a fake Google Sheet and a fake
Telegram, and a local simulator lets you click through it in a browser. See [CONTRIBUTING.md](CONTRIBUTING.md).

```
npm test          # unit + end-to-end tests (Node 22+)
npm run demo      # simulator at http://127.0.0.1:5178
npm run build     # regenerate install/ after changing src/
```

## License

MIT. Free to use, change and share. See [LICENSE](LICENSE).
