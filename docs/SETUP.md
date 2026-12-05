# TaskNudge: setup and user guide

This guide is for the person who runs the sheet (the "owner"). The people who get tasks only need
Telegram and one tap on an invite link.

**Time needed:** about 5 minutes. **You need:** a Google account, a computer for the first setup,
and Telegram on your phone or computer.

---

## Part 1: Setup (once)

### Step 1: Make your own copy of the sheet

Open the TaskNudge template link and click **Make a copy**. The copy is yours: your tasks, your bot,
your people. Nothing is shared with whoever made the template.

> No template link? Install TaskNudge into any Google Sheet by pasting two files (10 minutes, no coding):
> follow [Install in the README](../README.md#install-10-minutes), then come back to step 2.

### Step 2: Open Setup and allow permissions

1. Open your copy on a computer. After a few seconds a **🔔 TaskNudge** menu appears next to *Help*.
   (If it doesn't, reload the page.)
2. Click **🔔 TaskNudge → Setup & status**.
3. Google asks you to authorize the script. Click **Continue** and choose your Google account.
4. You will probably see **"Google hasn't verified this app"**. This is normal for scripts that live
   inside your own sheet. Click **Advanced**, then **Go to TaskNudge (unsafe)**.
5. Review the permissions. If Google shows a checkbox next to each one, tick **Select all**. Click **Allow**.
   TaskNudge asks for only four (Google's wording may differ slightly):

   | Google shows | Why TaskNudge needs it |
   |---|---|
   | View and manage spreadsheets that this application has been installed in | read tasks, write Next reminder / Last sent / Status, in **this** sheet only |
   | Connect to an external service | talk to Telegram |
   | Allow this application to run when you are not present | the timer that sends reminders |
   | Display and run third-party web content in prompts and sidebars inside Google applications | the Setup panel |

   It cannot see your other files, your email, or anything else in your Google account.

6. Click **Setup & status** again if the panel did not open. The panel opens on the right.

### Step 3: Connect a Telegram bot

Every sheet uses its own Telegram bot. Creating one is free and takes two minutes:

1. In Telegram, search for **@BotFather** (blue tick) and open it.
2. Send `/newbot`.
3. Give it a name people will see, for example *Team Tasks*.
4. Give it a username that ends in `bot`, for example `acme_tasks_bot`.
5. BotFather replies with a **token** that looks like `123456789:AAH...`. Copy it.
6. Paste it into **step 1** of the Setup panel and click **Connect**.

The panel turns green: *Connected*, and the status at the top says **Running**.

> Keep the token private. Anyone with it can control the bot. If it ever leaks, send `/revoke` to
> BotFather and connect the new token.

### Step 4: Add your people

1. Click **Open People tab**.
2. Write one name per row in the **Name** column (for example *Rahim*, *Nadia*). Add yourself too if you
   want alerts.
3. Each person gets a personal **Invite link** within a few seconds.
4. Send each person their own link (WhatsApp, email, SMS, anything). The Setup panel has a **Copy link**
   button next to each name.
5. They tap the link, Telegram opens, they press **Start**. They get a welcome message, and the
   **Telegram** column shows ✅ Connected (within a minute).

Each link works for one person. If someone gets a new phone or the wrong person used a link, select their
row and use **🔔 TaskNudge → New invite link**; the old link stops working.

### Step 5: Choose when reminders go out

In **step 3** of the panel:

- **Send at:** the time Smart, daily and weekly reminders go out (default 09:00).
- **Work days:** reminders only go out on these days (Mon–Fri, Sun–Thu, Sat–Thu, Mon–Sat or Every day).
- **Done & overdue alerts to:** pick yourself (after you connected) to get a message when someone taps
  ✅ Done or a task becomes overdue. Leave it on *No alerts* if you don't want them.

Click **Save**. The time zone is your sheet's time zone (*File → Settings*).

### Step 6: Try it

In **step 4** of the panel, pick a connected person and click **Send test**. Then open the **Tasks** tab
and write your first real task.

---

## Part 2: Everyday use

### The Tasks tab

| Column | What to do |
|---|---|
| **ID** | Filled in automatically: T-001, T-002 … Don't type here. |
| **Task** | What needs to be done, in a line or two. |
| **Assigned to** | Pick a person (the list comes from the People tab). |
| **Due** | The due date. Double-click the cell for a calendar. |
| **Status** | Not started, In progress, Blocked or Done. **Done stops reminders.** |
| **Notes** | Optional. Sent along with the task. |
| **Repeat task** | Optional, for tasks that happen again (see below). |
| **🔔 Remind** | Tick to send the task now and start reminders. Untick to stop. |
| **Remind how often** | Smart (default) or another rule (see below). |
| **Next reminder** | Filled in: when the next reminder goes out, or what is missing. |
| **Last sent** | Filled in: when the last message went out (✓), or why it failed (✗). |

**To send a task:** write the Task, pick **Assigned to**, set **Due**, tick **🔔 Remind**. The person gets it
within seconds. If something is missing, **Next reminder** tells you what (for example
*⚠️ Pick who it is assigned to* or *⏳ Waiting for Rahim to connect*).

**Changing a task:** edit it like any cell. If you change the **Due** date of a task that was already sent,
the person gets a short *Due date changed* message. If you change **Assigned to**, the new person gets it.

You can sort, filter, hide, reorder and add your own columns. Keep the header names as they are
(TaskNudge finds columns by their header). If a header gets lost, use **🔔 TaskNudge → Repair sheet layout**.

### Remind how often

| Choice | What happens |
|---|---|
| **Smart** (default) | 3 days before, 1 day before, on the due day, then once a day while overdue. On work days only, at *Send at*. If a reminder would fall on a day off, it comes on the work day before. At most one Smart reminder a day. |
| **Once** | Only the first message when you tick 🔔. |
| **Daily** / **Every 2 days** / **Weekly** | At *Send at*, on work days, until Done. |
| **Every 4 hours** | Every 4 hours between *Send at* and *Hourly reminders stop at*, on work days. |
| Your own | Type it, for example `every 3 days`, `every 2 weeks`, `every 2 hours`, `every other day`, `hourly`. |

Overdue reminders stop after the number of days in Settings (*Stop overdue reminders after*, default 14).
Without a due date, Smart reminds every 2 work days.

### Repeating tasks

For something that happens again (a daily check, a weekly report, monthly rent), write a rule in
**Repeat task** and give the first due date:

| Write | You get |
|---|---|
| `Daily for 1 month` | one row per day for a month (about 31 rows) |
| `Weekdays for 1 month` | one row per work day (your *Work days* setting) |
| `Daily, 10 times` | 10 rows |
| `Every 2 days for 1 month` | a row every other day |
| `Weekly for 3 months` / `Weekly, 10 times` | one row per week |
| `Monthly for 6 months` | one row per month, same day of the month (31st → last day of shorter months) |
| `Monthly until 2027-06-30` | monthly rows up to that date |

Also understood: `every 3 days`, `every 2 weeks`, `fortnightly`, `quarterly`, `yearly`, `x 12`, `until 2027-03-31`.
The most rows one rule can make is 366.

When you tick **🔔 Remind**:

1. TaskNudge creates the extra rows right under the first one: T-003, T-003.2, T-003.3 … each with its own
   due date. **Repeat task** shows `Daily for 1 month ✓ 31 times` on the first row and `↳ T-003 · 2 of 31`
   on the others.
2. The person gets **only the first one** now. Each next one arrives when the previous one's due date has
   passed, so they see one occurrence at a time, never a flood.
3. Each row has its own Status and its own ✅ Done. Reminders for one occurrence stop when the next one is due.
4. If an occurrence falls on a day off (for example *Daily* with Mon–Fri work days), its row shows
   *Skipped: due on a day off* and nobody is messaged for it. Use *Weekdays for …* if you only want work days.

To create the rows **without** sending anything yet, select the row and use
**🔔 TaskNudge → Create repeat rows**. To undo a repeat, select any of its rows and use
**🔔 TaskNudge → Delete repeat rows**: all extra rows are deleted (done or not) and the first row stays,
so you can change the rule and tick 🔔 again.

### What people see in Telegram

Each task arrives as a message like this:

> 📌 **New task** · T-001
> **Send the monthly report to the client**
> 📅 Due Mon 7 Dec (in 3 days)
> 📝 Use the new template
> `✅ Done` `⏳ On it` `💤 Tomorrow`

- **✅ Done**: Status becomes *Done* in the sheet, reminders stop, and the message shows *✅ Marked done* with the time.
- **⏳ On it**: Status becomes *In progress*. Reminders keep their schedule until Done, and remind them they said they're on it.
- **💤 Tomorrow**: no reminders until the next work day at *Send at*.
- Reminders say what changed: *⏰ Due tomorrow*, *⚠️ Due today*, *🔴 Overdue · 2 days overdue*,
  *🗓 Due date changed*.
- Sending `/tasks` to the bot lists their open tasks.

Taps reach the sheet within a minute. Only the person the task is assigned to (or the alerts person)
can press its buttons.

### Alerts for you (optional)

If you picked yourself in **Done & overdue alerts to**:

- **✅ Done** alert when someone taps Done in Telegram.
- **🔴 Overdue** alert once per task, on the first work day after the due date, for tasks that were sent
  and are not Done. Several overdue tasks at the same time arrive as one list.

Alerts start from the moment you choose the person; old overdue tasks don't flood you.

### The Settings tab

The same settings as the panel, plus a few more. Change a value in column B.

| Setting | Default | Meaning |
|---|---|---|
| Bot | (filled in) | The connected bot. |
| Send reminders at | 09:00 | Time for Smart, daily and weekly reminders. |
| Hourly reminders stop at | 18:00 | No "every N hours" reminders after this time. |
| Work days | Mon–Fri | Reminders only on these days. You can also type e.g. `Mon, Wed, Fri`. |
| Stop overdue reminders after (days) | 14 | Reminders stop this many days after the due date. |
| Done & overdue alerts to | (empty) | A connected person who gets alerts, or empty for none. |
| Check Telegram every (minutes) | 1 | How fast button taps reach the sheet. Use 5 or more for very big sheets. |
| Pause all reminders | ☐ | Tick to pause every reminder (holidays). Buttons and invites keep working. |
| Time zone | (filled in) | Your sheet's time zone; change it in *File → Settings*. |

### The menu

| 🔔 TaskNudge → | Does |
|---|---|
| Setup & status | Opens the panel: connection, people, schedule, test, pause, last check, errors. |
| Send reminder now (selected rows) | Sends the selected tasks right away, whatever the schedule. |
| Create repeat rows (selected task) | Makes the repeat rows without sending anything. |
| Delete repeat rows (selected task) | Removes a task's repeat rows (asks first). |
| New invite link (selected person) | Makes a new personal link; the old one stops working. |
| Repair sheet layout | Puts back missing headers, dropdowns, checkboxes and tabs. Your data stays. |

### The Activity tab

Every message, tap, connection and problem, newest first, for example
*Sent the task*, *Tapped ✅ Done in Telegram*, *Not sent: the person stopped the bot*.
It keeps the last 1000 entries.

### On your phone

The Google Sheets app can't show the menu or the Setup panel, so do Part 1 on a computer. After that,
everything in Part 2 works on the phone: add rows, tick 🔔, change Status or Due. Changes are usually picked
up at once; at the latest within 15 minutes.

### Pausing and stopping

- **Holidays:** Setup panel → **⏸ Pause all**, or tick *Pause all reminders* in Settings.
- **One task:** untick its 🔔, or set Status to Done.
- **Everything:** Setup panel → *How it works* → **Disconnect the bot**. The timer is removed and nothing is sent.

### Sharing the sheet safely

- People who only get tasks **don't need access to the sheet** at all; Telegram is enough.
- Give **edit** access only to people you trust: editors can open the script and see the bot token.
- Viewers and commenters can't see the token and can't change anything.
- If you copy the sheet, the copy forgets the bot and the people's connections and asks for its own bot.
  Two sheets must never share one bot.
