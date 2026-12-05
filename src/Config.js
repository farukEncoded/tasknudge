/** @OnlyCurrentDoc */

/**
 * TaskNudge: Telegram task reminders from a Google Sheet.
 * MIT License. https://opensource.org/licenses/MIT
 *
 * @OnlyCurrentDoc above keeps the permission to "this spreadsheet only", so the
 * install works without pasting appsscript.json (see D-019).
 *
 * All files of an Apps Script project share one global scope. Names that end
 * in "_" are private helpers. Names without it are menu items, triggers or
 * functions the setup sidebar calls.
 */

const TN = {
  NAME: 'TaskNudge',
  VERSION: '1.0.0-beta.1',
  // Set this to your project page after you publish it (shown in the sidebar and Settings tab).
  HELP_URL: 'https://github.com/farukEncoded/tasknudge/blob/main/docs/SETUP.md',
  MENU: '🔔 TaskNudge',
  TAB: { TASKS: 'Tasks', PEOPLE: 'People', SETTINGS: 'Settings', ACTIVITY: 'Activity' },
  STATUS: ['Not started', 'In progress', 'Blocked', 'Done'],
  HOW_OPTIONS: ['Smart', 'Once', 'Daily', 'Every 2 days', 'Weekly', 'Every 4 hours'],
  REPEAT_OPTIONS: [
    'Daily for 1 month', 'Daily for 2 months', 'Weekdays for 1 month', 'Daily, 10 times',
    'Daily, 20 times', 'Every 2 days for 1 month', 'Weekly for 3 months', 'Monthly for 6 months',
  ],
  TIME_OPTIONS: ['06:00', '07:00', '07:30', '08:00', '08:30', '09:00', '09:30', '10:00', '11:00', '12:00'],
  STOP_OPTIONS: ['16:00', '17:00', '18:00', '19:00', '20:00', '21:00', '22:00'],
  WORKDAY_OPTIONS: ['Mon–Fri', 'Sun–Thu', 'Sat–Thu', 'Mon–Sat', 'Every day'],
  TRIGGER_MINUTES: [1, 5, 10, 15],
  MAX_SERIES: 366,      // most rows one "Repeat task" may create
  MAX_SENDS: 60,        // most messages one run sends (Telegram rate limits)
  ACTIVITY_KEEP: 1000,  // rows kept in the Activity tab
  PROP: {
    TOKEN: 'TN_TOKEN', BOT: 'TN_BOT', SHEET: 'TN_SHEET_ID', OFFSET: 'TN_OFFSET',
    ALERTS_SINCE: 'TN_ALERTS_SINCE', LAST_TICK: 'TN_LAST_TICK', LAST_ERROR: 'TN_LAST_ERROR', COPY: 'TN_COPY',
    WAKE: 'TN_WAKE', // the timer skips the sheet until this moment unless Telegram has news
  },
  FULL_RUN_MINUTES: 15, // the timer reads the whole sheet at least this often
};

/** Columns of the Tasks tab. They are found by header text, so users may reorder or add columns. */
const TASK_COLS = [
  { key: 'id', label: 'ID', width: 80, auto: true,
    note: 'Filled in automatically: T-001, T-002 … Repeat rows get T-001.2, T-001.3 …' },
  { key: 'task', label: 'Task', width: 300, wrap: true,
    note: 'What needs to be done, in one or two lines.' },
  { key: 'person', label: 'Assigned to', width: 140,
    note: 'Pick a person from the People tab.' },
  { key: 'due', label: 'Due', width: 120,
    note: 'Due date. Double-click the cell for a calendar.' },
  { key: 'status', label: 'Status', width: 115,
    note: 'Not started, In progress, Blocked or Done. Done stops reminders. People can also tap ✅ Done in Telegram.' },
  { key: 'notes', label: 'Notes', width: 220, wrap: true,
    note: 'Optional. Sent along with the task.' },
  { key: 'repeat', label: 'Repeat task', width: 175,
    note: 'Optional: the task happens again. Pick or type e.g. "Daily for 1 month", "Weekly, 10 times" or "Monthly until 2027-06-30". When you tick 🔔 Remind, one row is created for every time, each with its own due date.' },
  { key: 'remind', label: '🔔 Remind', width: 85,
    note: 'Tick to send the task to the person on Telegram right now and start reminders. Untick to stop.' },
  { key: 'how', label: 'Remind how often', width: 140,
    note: 'Smart = 3 days before, 1 day before, on the due day, then daily while overdue.\nOr pick Once, Daily, Every 2 days, Weekly, Every 4 hours, or type your own, e.g. "every 3 days" or "every 2 hours".' },
  { key: 'next', label: 'Next reminder', width: 200, auto: true,
    note: 'Filled in automatically: when the next reminder goes out, or what is missing.' },
  { key: 'last', label: 'Last sent', width: 150, auto: true,
    note: 'Filled in automatically.' },
  { key: 'state', label: '_state', width: 60, auto: true, hidden: true,
    note: 'Used by TaskNudge. Please do not edit.' },
];

const PEOPLE_COLS = [
  { key: 'name', label: 'Name', width: 160,
    note: 'One person per row. Use the same name in Tasks → Assigned to. Add yourself too if you want alerts.' },
  { key: 'tg', label: 'Telegram', width: 270, auto: true,
    note: 'Filled in automatically. Shows ✅ once the person has connected.' },
  { key: 'link', label: 'Invite link', width: 340, auto: true,
    note: 'Send this link to the person (WhatsApp, email, SMS …). They tap it and press Start in Telegram. Each link is personal.' },
  { key: 'code', label: '_code', width: 60, auto: true, hidden: true, note: 'Used by TaskNudge.' },
  { key: 'chat', label: '_chat', width: 60, auto: true, hidden: true, note: 'Used by TaskNudge.' },
];

const ACTIVITY_COLS = [
  { key: 'when', label: 'When', width: 140 },
  { key: 'task', label: 'Task', width: 90 },
  { key: 'person', label: 'Person', width: 140 },
  { key: 'what', label: 'What happened', width: 460 },
];

/** Rows of the Settings tab, found by the label in column A. */
const SETTINGS_ROWS = [
  { key: 'bot', label: 'Bot', def: 'Not connected', readOnly: true,
    help: 'Connect it in the menu 🔔 TaskNudge → Setup & status.' },
  { key: 'sendAt', label: 'Send reminders at', def: '09:00', list: 'TIME_OPTIONS',
    help: 'Smart, daily and weekly reminders go out at this time.' },
  { key: 'stopAt', label: 'Hourly reminders stop at', def: '18:00', list: 'STOP_OPTIONS',
    help: 'Only for "every N hours" reminders: none after this time.' },
  { key: 'workDays', label: 'Work days', def: 'Mon–Fri', list: 'WORKDAY_OPTIONS',
    help: 'Reminders only go out on these days. You can also type e.g. "Mon, Wed, Fri".' },
  { key: 'overdueDays', label: 'Stop overdue reminders after (days)', def: '14', list: ['3', '7', '14', '30'],
    help: 'Smart and repeating reminders stop this many days after the due date.' },
  { key: 'alertsTo', label: 'Done & overdue alerts to', def: '', people: true,
    help: 'Optional. A connected person (for example you) who gets a Telegram message when someone taps ✅ Done or a task becomes overdue. Leave empty for no alerts.' },
  { key: 'every', label: 'Check Telegram every (minutes)', def: '1', list: ['1', '5', '10', '15'],
    help: 'How fast taps on Telegram buttons reach the sheet. 1 is best; use 5 or more for very big sheets.' },
  { key: 'paused', label: 'Pause all reminders', def: false, checkbox: true,
    help: 'Tick to pause every reminder. Buttons and invite links keep working.' },
  { key: 'tz', label: 'Time zone', def: '', readOnly: true,
    help: 'The sheet\'s time zone. Change it in File → Settings.' },
];

/** Lower-case letters and digits only: "🔔 Remind" → "remind". */
function normKey_(s) {
  return String(s == null ? '' : s).toLowerCase().replace(/[^a-z0-9]+/g, '');
}

/** How people's names are compared: trimmed, single spaces, case-insensitive. */
function normName_(s) {
  return String(s == null ? '' : s).trim().replace(/\s+/g, ' ').toLowerCase();
}

function str_(v) {
  return String(v == null ? '' : v).trim();
}
