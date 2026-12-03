# TaskNudge FAQ and troubleshooting

## Something isn't working

**First look at the *Next reminder* column of the row.** It says what is missing, for example:

| It says | Do this |
|---|---|
| ⚠️ Pick who it is assigned to | Choose a person in **Assigned to**. |
| ⚠️ Add "Sam" to the People tab | The name isn't on the People tab (or is spelled differently). |
| ⏳ Waiting for Sam to connect | Sam hasn't pressed Start yet. Send Sam the invite link again. |
| ⚠️ Due must be a date | Double-click the Due cell and pick a date from the calendar. |
| ⚠️ Repeat task needs a Due date (the first time) | Give the first row a due date, then tick 🔔. |
| ⚠️ Remind how often: try … | The rule isn't understood. Pick one from the list or type e.g. `every 3 days`. |
| Tick 🔔 to create the repeat rows | The repeat rule is fine; tick 🔔 Remind to create the rows and start. |
| Skipped: due on a day off | A repeat occurrence on a non-work day; nobody is messaged for it. |
| ⏸ Paused (Settings) | *Pause all reminders* is ticked. |
| Stopped: 14 days overdue | Overdue reminders ended. Change the Due date to start again. |
| ⚠️ Bot token stopped working | The token was revoked or the bot deleted. Connect it again in Setup. |

Then look at **Last sent** (✗ and a reason if a message failed), the **Activity** tab, and the bottom of the
**Setup & status** panel (last check time and the last error).

**The 🔔 TaskNudge menu doesn't show.** Wait 10 seconds and reload. On the phone app the menu never shows;
use a computer for setup.

**"Google hasn't verified this app".** Normal for a script inside your own sheet. Click **Advanced →
Go to TaskNudge (unsafe)**. The script only asks for the four permissions listed in [SETUP.md](SETUP.md).

**The panel says "Timer not running".** Click **Check now** at the bottom of the panel: it starts the timer again.
You can see it in *Extensions → Apps Script → Triggers* (clock icon): a `tick` and a `handleEdit` trigger.

**A person says they got nothing.**
1. On the People tab, is their Telegram column ✅ Connected? If not, send the invite link again.
2. Did they mute or block the bot? If they blocked it, the People tab shows *⚠️ Stopped the bot*. They
   need to open the invite link again and press Start (or you make a **New invite link**).
3. Is the task row's 🔔 ticked, Status not Done, and *Next reminder* a time (not a ⚠️ message)?

**Taps on ✅ Done don't show in the sheet.** They arrive within a minute (or within *Check Telegram every*
minutes). If the bot is also used by another program or a webhook, Telegram gives TaskNudge nothing; the
panel then shows *This bot is also used by another program*. Give TaskNudge its own bot.

**Someone else tapped Done on a task that isn't theirs.** They can't: only the assigned person (and the
alerts person) can use a task's buttons. Others get *This task is not assigned to you any more*.

**I changed the time zone and times look wrong.** Reminder times follow *File → Settings → Time zone* of the
sheet. Change it there, then open Setup & status once.

## Questions

**Is it really free?** Yes. Google Apps Script and the Telegram Bot API are free. Google sets daily limits
on free accounts (see below) that a normal team never reaches.

**Where is my data?** In your Google Sheet. Messages go from Google straight to Telegram through your own
bot. There is no TaskNudge server and nothing is sent anywhere else. Telegram sees the messages it delivers,
like any Telegram message.

**Who can see the bot token?** It is stored in the script's private settings, not in a cell. But anyone with
**edit** access to the sheet can open the script and read it. Give edit access only to people you trust.
If the token ever leaks: BotFather → `/revoke` → connect the new token in Setup (people stay connected).

**Do the people need access to the sheet?** No. They only need Telegram and their invite link.

**Can I use one bot for several sheets?** No. Telegram gives a bot's messages to only one reader, so two
sheets on one bot would steal each other's button taps. Make one bot per sheet (it's free).

**Can I put the bot in a Telegram group?** Not for tasks: each task goes to one person privately. If someone
adds the bot to a group, it just explains that it works in private chats.

**How many tasks and people can it handle?** Hundreds of active tasks and dozens of people are fine. It
sends at most 60 messages per minute (the rest go the next minute) to stay within Telegram's limits.
A repeat rule can make up to 366 rows.

**What are Google's limits?** Free Gmail accounts: 90 minutes of timer run time per day and 20,000 web
requests per day. TaskNudge checks Telegram every minute but only reads the whole sheet when something can be
due (and at least every 15 minutes), so a normal sheet uses a small part of that. Google Workspace accounts
have higher limits. With a very large sheet, set *Check Telegram every* to 5 minutes.

**Does it work when my computer is off?** Yes. Google runs it on its servers.

**Can it send at a time other than 09:00?** Yes: *Send reminders at* (in the panel or Settings).
For a different rhythm per task, use *Remind how often* (e.g. `Every 4 hours`, `Weekly`).

**What happens on weekends and holidays?** Nothing is sent on days outside *Work days*. Smart reminders that
would fall on a day off come on the work day before. For a holiday, tick *Pause all reminders*.

**Can people reply with text?** Sending `/tasks` lists their open tasks. Other text gets a short help reply.
Notes and questions still belong in your usual chat.

**Does it work in other languages?** The messages and sheet are in English for now. Task text can be in any
language, emoji included.

**How do I remove TaskNudge from a sheet?** Setup panel → *Disconnect the bot*. Then you can delete the
script (*Extensions → Apps Script*) and the tabs. Optionally delete the bot with BotFather (`/deletebot`).

**I copied my sheet and the copy says it needs its own bot.** On purpose: two sheets must never share a bot.
Create a new bot for the copy, and send people their new invite links from the copy.
