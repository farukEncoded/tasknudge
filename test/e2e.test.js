'use strict';
/**
 * End-to-end: the real src/ code against the fake spreadsheet and fake Telegram,
 * driven like a person would (typing in cells, tapping buttons, time passing).
 */
const test = require('node:test');
const assert = require('node:assert/strict');
const { createWorld, TOKEN } = require('./harness');

const texts = (w, name) => w.inbox(name).map((m) => m.text);
const heads = (w, name) => texts(w, name).map((t) => t.split('\n')[0]);

test('first setup builds the tabs, settings and examples, and is safe to repeat', () => {
  const w = createWorld();
  w.call('onOpen');
  assert.equal(w.SpreadsheetApp.ui.menus[0].name, '🔔 TaskNudge');
  assert.ok(w.ss.toasts.some((t) => /Setup & status/.test(t)), 'first open points to setup');
  w.call('tnMenuSetup');
  assert.deepEqual(w.ss.getSheets().map((s) => s.name), ['Tasks', 'People', 'Settings', 'Activity']);
  assert.match(w.SpreadsheetApp.ui.sidebar.getContent(), /TaskNudge/);
  assert.deepEqual(w.header('Tasks'), ['ID', 'Task', 'Assigned to', 'Due', 'Status', 'Notes', 'Repeat task', '🔔 Remind', 'Remind how often', 'Next reminder', 'Last sent', '_state']);
  assert.deepEqual(w.header('People'), ['Name', 'Telegram', 'Invite link', '_code', '_chat']);
  assert.equal(w.tasks().length, 2, 'two example rows');
  const settings = w.sheet('Settings').getRange(1, 1, 10, 2).getDisplayValues();
  assert.deepEqual(settings.slice(1).map((r) => r[0]), [
    'Bot', 'Send reminders at', 'Hourly reminders stop at', 'Work days', 'Stop overdue reminders after (days)',
    'Done & overdue alerts to', 'Check Telegram every (minutes)', 'Pause all reminders', 'Time zone']);
  assert.equal(settings[2][1], '09:00');
  assert.equal(settings[9][1], 'Asia/Dhaka');
  assert.ok(w.sheet('Tasks').hidden.has(12), '_state is hidden');
  assert.ok(w.sheet('People').hidden.has(4) && w.sheet('People').hidden.has(5));

  const userCols = () => JSON.stringify(w.tasks().map((r) => [r.ID, r.Task, r['Assigned to'], r.Due, r.Status, r.Notes, r['Repeat task'], r['🔔 Remind'], r['Remind how often']]));
  const before = userCols();
  w.call('tnMenuRepair');
  w.call('tnMenuRepair');
  assert.equal(w.sheet('Settings').getRange(1, 1, 30, 1).getValues().filter((r) => r[0] === 'Bot').length, 1, 'no duplicate settings');
  assert.equal(w.tasks().length, 2);
  assert.equal(userCols(), before, 'repair does not change what people typed');
  assert.equal(w.sheet('Tasks').cf.length > 5, true, 'colour rules set');
  assert.equal(w.ScriptApp.triggers.length, 0, 'no triggers before the bot is connected');
});

test('connecting the bot: bad tokens are refused, a good one installs the triggers', () => {
  const w = createWorld();
  w.call('tnMenuSetup');
  assert.throws(() => w.call('tnConnectBot', 'hello'), /does not look like a bot token/);
  assert.throws(() => w.call('tnConnectBot', '999999:AAnotARealTokenButLongEnough_1234567890'), /did not accept/);
  const s = w.call('tnConnectBot', TOKEN);
  assert.equal(s.connected, true);
  assert.equal(s.bot, 'TeamTasksBot');
  assert.equal(s.running, true);
  assert.deepEqual(w.ScriptApp.triggers.map((t) => t.type).sort(), ['CLOCK', 'ON_EDIT']);
  assert.equal(w.timerMinutes(), 1);
  assert.equal(w.sheet('Settings').getRange(2, 2).getValue(), '@TeamTasksBot');
  assert.equal(w.props.store.TN_SHEET_ID, 'sheet-1');
  assert.ok(w.tg.calls.some((c) => c.method === 'deleteWebhook'));
  // Connecting again does not duplicate triggers.
  w.call('tnConnectBot', TOKEN);
  assert.equal(w.ScriptApp.triggers.length, 2);
});

test('people connect with their invite link; strangers and old links are turned away', () => {
  const w = createWorld().setup([]);
  w.addPerson('Rahim Uddin');
  const p = w.rows('People')[0];
  assert.match(p['Invite link'], /^https:\/\/t\.me\/TeamTasksBot\?start=[a-f0-9]{14}$/);
  assert.match(p.Telegram, /^⏳ Not connected yet/);
  w.connect('Rahim Uddin');
  assert.match(w.rows('People')[0].Telegram, /^✅ Connected · Rahim Uddin \(@rahimuddin\)/);
  assert.match(texts(w, 'Rahim Uddin')[0], /You are connected to <b>Team Tasks<\/b>/);

  w.tg.userStart(w.user('Stranger'), 'nope123');
  w.tg.userStart(w.user('Visitor'));
  w.tg.userSay(w.user('Visitor'), 'hello?');
  w.tick();
  assert.match(texts(w, 'Stranger')[0], /does not work any more/);
  assert.match(texts(w, 'Visitor')[0], /open the personal invite link/);
  assert.equal(texts(w, 'Visitor').length, 2);

  // New invite link: the old code stops working.
  const oldCode = w.codeOf('Rahim Uddin');
  w.ss.activeRange = w.sheet('People').getRange(2, 1);
  w.call('tnMenuNewInvite');
  assert.notEqual(w.codeOf('Rahim Uddin'), oldCode);
  assert.match(w.rows('People')[0].Telegram, /^⏳/);
  w.tg.userStart(w.user('Rahim Uddin'), oldCode);
  w.tick();
  assert.match(w.lastMsg('Rahim Uddin').text, /does not work any more/);
  w.connect('Rahim Uddin');
  assert.match(w.rows('People')[0].Telegram, /^✅/);
});

test('a task with Smart reminders, from ticking 🔔 to ✅ Done in Telegram', () => {
  const w = createWorld().setup(['Rahim']);
  w.addTask({ task: 'Send the March invoice', person: 'Rahim', due: '2026-12-10', notes: 'Use the new template', remind: true });
  const t = w.task('T-003');
  assert.equal(t.Status, 'Not started', 'default status filled in');
  assert.equal(t['Remind how often'], 'Smart', 'default filled in');
  const first = w.lastMsg('Rahim');
  assert.match(first.text, /^📌 <b>New task<\/b> · T-003\n<b>Send the March invoice<\/b>\n📅 Due Thu 10 Dec \(in 3 days\)\n📝 Use the new template$/);
  assert.equal(first.reply_markup.inline_keyboard[0].length, 3);
  assert.equal(t['Next reminder'], 'Wed 9 Dec · 09:00', 'nothing more on the day it was sent');
  assert.match(t['Last sent'], /^Mon 7 Dec · 08:00 ✓$/);

  w.runUntil('2026-12-11 12:00', 15);
  assert.deepEqual(heads(w, 'Rahim').slice(1), [
    '📌 <b>New task</b> · T-003',
    '⏰ <b>Due tomorrow</b> · T-003',
    '⚠️ <b>Due today</b> · T-003',
    '🔴 <b>Overdue</b> · T-003 · 1 day overdue',
  ]);
  const overdue = w.lastMsg('Rahim');
  w.tap('Rahim', overdue, 'd');
  assert.equal(w.task('T-003').Status, 'Done');
  assert.equal(w.task('T-003')['Next reminder'], '✅ Done');
  assert.match(overdue.text, /✅ <b>Marked done<\/b> · Fri 11 Dec · 12:/);
  assert.deepEqual(overdue.reply_markup.inline_keyboard, [], 'buttons removed');
  assert.ok(w.tg.answers.some((a) => a.text === 'Marked done ✅'));
  const count = w.inbox('Rahim').length;
  w.runUntil('2026-12-18 12:00', 60);
  assert.equal(w.inbox('Rahim').length, count, 'no reminders after Done');
  const act = w.rows('Activity').map((r) => r['What happened']);
  assert.ok(act.includes('Marked done in Telegram'));
  assert.ok(act.includes('Sent a reminder'));
  // Tapping Done again on an old message (before Telegram removed the buttons) is harmless.
  w.tg.push({ callback_query: { id: 'again', from: w.user('Rahim'), message: { message_id: overdue.message_id, chat: { id: w.user('Rahim').id } }, data: 'tn|d|T-003' } });
  w.tick();
  assert.ok(w.tg.answers.some((a) => a.text === 'Already done ✅'));
});

test('On it, Tomorrow (snooze) and taps from the wrong person', () => {
  const w = createWorld().setup(['Rahim', 'Karim']);
  w.addTask({ task: 'Call the bank', person: 'Rahim', due: '2026-12-08', how: 'Daily', remind: true });
  const msg = w.lastMsg('Rahim');
  w.tg.userTap(w.user('Karim'), msg, 'd'); // Karim taps on Rahim's message (forwarded)
  w.tick();
  assert.equal(w.task('T-003').Status, 'Not started');
  assert.ok(w.tg.answers.some((a) => /not assigned to you/.test(a.text)));

  w.tap('Rahim', msg, 'w');
  assert.equal(w.task('T-003').Status, 'In progress');
  assert.deepEqual(msg.reply_markup.inline_keyboard[0].map((b) => b.text), ['✅ Done', '💤 Tomorrow']);

  w.setTime('2026-12-08 09:00');
  w.tick();
  const r2 = w.lastMsg('Rahim');
  assert.match(r2.text, /^⚠️ <b>Due today<\/b>/);
  assert.match(r2.text, /⏳ You marked this as in progress/);
  w.setTime('2026-12-08 10:00');
  w.tap('Rahim', r2, 's');
  assert.match(r2.text, /💤 <b>Snoozed<\/b> until Wed 9 Dec · 09:00/);
  assert.equal(w.task('T-003')['Next reminder'], 'Wed 9 Dec · 09:00');
  w.runUntil('2026-12-09 09:30', 15);
  assert.match(w.lastMsg('Rahim').text, /^🔴 <b>Overdue<\/b>/);
});

test('waiting for a person to connect, then the task goes out', () => {
  const w = createWorld().setup([]);
  w.addPerson('Karim');
  w.addTask({ task: 'Book the venue', person: 'Karim', due: '2026-12-15', remind: true });
  assert.equal(w.task('T-003')['Next reminder'], '⏳ Waiting for Karim to connect');
  w.connect('Karim');
  assert.deepEqual(heads(w, 'Karim'), ['👋 Hi Karim! You are connected to <b>Team Tasks</b>.', '📌 <b>New task</b> · T-003']);
});

test('missing or wrong fields are explained in Next reminder', () => {
  const w = createWorld().setup(['Rahim']);
  const row = w.addTask({ task: 'Mystery', remind: true });
  assert.equal(w.task('T-003')['Next reminder'], '⚠️ Pick who it is assigned to');
  w.edit('Tasks', row, 'Assigned to', 'Nobody');
  assert.equal(w.task('T-003')['Next reminder'], '⚠️ Add "Nobody" to the People tab');
  w.edit('Tasks', row, 'Assigned to', 'rahim'); // case does not matter
  w.edit('Tasks', row, 'Remind how often', 'sometimes');
  assert.match(w.task('T-003')['Next reminder'], /^⚠️ Remind how often/);
  w.edit('Tasks', row, 'Remind how often', 'every 3 days');
  assert.match(w.task('T-003')['Next reminder'], /^Thu 10 Dec · 09:00$/);
  assert.equal(heads(w, 'Rahim')[1], '📌 <b>New task</b> · T-003');
  w.edit('Tasks', row, '🔔 Remind', false);
  assert.equal(w.task('T-003')['Next reminder'], '');
});

test('changing the due date or the person sends the right message', () => {
  const w = createWorld().setup(['Rahim', 'Karim']);
  const row = w.addTask({ task: 'Write the report', person: 'Rahim', due: '2026-12-10', remind: true });
  w.edit('Tasks', row, 'Due', new Date(w.at('2026-12-17')));
  assert.match(w.lastMsg('Rahim').text, /^🗓 <b>Due date changed<\/b> · T-003\n<b>Write the report<\/b>\n📅 Due Thu 17 Dec \(in 10 days\)/);
  w.edit('Tasks', row, 'Assigned to', 'Karim');
  assert.match(w.lastMsg('Karim').text, /^📌 <b>New task<\/b> · T-003/);
  // Rahim's old buttons no longer work.
  w.tap('Rahim', w.inbox('Rahim')[1], 'd');
  assert.equal(w.task('T-003').Status, 'Not started');
});

test('Repeat task "Daily for 1 month" creates one row per day and reminds one day at a time', () => {
  const w = createWorld({ start: '2026-12-07 08:00' }).setup(['Rahim']);
  w.addTask({ task: 'Water the plants', person: 'Rahim', due: '2026-12-08', repeat: 'Daily for 1 month', remind: true });
  const rows = w.tasks().filter((r) => /^T-003/.test(r.ID));
  assert.equal(rows.length, 31);
  assert.equal(rows[0]['Repeat task'], 'Daily for 1 month ✓ 31 times');
  assert.equal(rows[1].ID, 'T-003.2');
  assert.equal(rows[1]['Repeat task'], '↳ T-003 · 2 of 31');
  assert.equal(w.local(rows[1].Due.getTime()), '2026-12-09 00:00');
  assert.equal(w.local(rows[30].Due.getTime()), '2027-01-07 00:00');
  assert.ok(rows.every((r) => r['🔔 Remind'] === true && r['Assigned to'] === 'Rahim' && r.Status === 'Not started'));
  assert.deepEqual(rows.map((r) => r._row), Array.from({ length: 31 }, (_, i) => 4 + i), 'rows sit under the original');
  assert.equal(w.inbox('Rahim').length, 2, 'only the first one is sent now, no flood');
  assert.match(w.lastMsg('Rahim').text, /🔁 1 of 31 · repeats daily/);
  assert.equal(w.task('T-003.2')['Next reminder'], 'Wed 9 Dec · 09:00');
  assert.equal(w.task('T-003.5')['Next reminder'], 'Skipped: due on a day off', 'Saturday row: no work-day message');

  w.runUntil('2026-12-14 12:00', 15);
  // Tue: due today (T-003), Wed T-003.2, Thu .3, Fri .4, Mon .7 (weekend rows stay quiet).
  assert.deepEqual(heads(w, 'Rahim').slice(2), [
    '⚠️ <b>Due today</b> · T-003',
    '📌 <b>New task</b> · T-003.2',
    '📌 <b>New task</b> · T-003.3',
    '📌 <b>New task</b> · T-003.4',
    '📌 <b>New task</b> · T-003.7',
  ]);
  assert.match(w.lastMsg('Rahim').text, /📅 Due Mon 14 Dec \(today\)\n🔁 7 of 31/);
  // Ticking again or repairing never creates the rows twice.
  w.call('tnMenuRepair');
  assert.equal(w.tasks().filter((r) => /^T-003/.test(r.ID)).length, 31);
});

test('Repeat task: weekly, monthly, errors, menu create and delete', () => {
  const w = createWorld().setup(['Rahim']);
  const r1 = w.addTask({ task: 'Weekly sync notes', person: 'Rahim', due: '2026-12-11', repeat: 'Weekly, 4 times', remind: true });
  const weekly = w.tasks().filter((r) => /^T-003/.test(r.ID));
  assert.deepEqual(weekly.map((r) => w.local(r.Due.getTime()).slice(0, 10)), ['2026-12-11', '2026-12-18', '2026-12-25', '2027-01-01']);
  assert.equal(w.task('T-003.2')['Next reminder'], 'Tue 15 Dec · 09:00', '3 days before the 18th');

  const r2 = w.addTask({ task: 'Pay rent', person: 'Rahim', repeat: 'Monthly for 6 months', remind: true });
  assert.equal(w.task('T-004')['Next reminder'], '⚠️ Repeat task needs a Due date (the first time)');
  w.edit('Tasks', r2, 'Due', new Date(w.at('2027-01-31')));
  const monthly = w.tasks().filter((r) => /^T-004/.test(r.ID)).map((r) => w.local(r.Due.getTime()).slice(0, 10));
  assert.deepEqual(monthly, ['2027-01-31', '2027-02-28', '2027-03-31', '2027-04-30', '2027-05-31', '2027-06-30']);

  const r3 = w.addTask({ task: 'Odd one', person: 'Rahim', due: '2026-12-09', repeat: 'Daily for 3 years', remind: true });
  assert.match(w.task('T-005')['Next reminder'], /more than 366 times/);
  w.edit('Tasks', r3, 'Repeat task', 'whenever');
  assert.match(w.task('T-005')['Next reminder'], /^⚠️ Repeat task: try/);

  // Menu: create without 🔔, then delete.
  const r4 = w.addTask({ task: 'Stand-up', person: 'Rahim', due: '2026-12-08', repeat: 'Weekdays, 5 times' });
  assert.equal(w.task('T-006')['Next reminder'], 'Tick 🔔 to create the repeat rows');
  w.ss.activeRange = w.sheet('Tasks').getRange(r4, 2);
  w.call('tnMenuCreateRepeats');
  assert.equal(w.tasks().filter((r) => /^T-006/.test(r.ID)).length, 5);
  assert.ok(w.tasks().filter((r) => /^T-006/.test(r.ID)).every((r) => r['🔔 Remind'] !== true), 'created by the menu: reminders stay off');
  w.ss.activeRange = w.sheet('Tasks').getRange(w.task('T-006.3')._row, 2);
  w.call('tnMenuDeleteRepeats');
  assert.equal(w.tasks().filter((r) => /^T-006/.test(r.ID)).length, 1);
  assert.equal(w.task('T-006')['Repeat task'], 'Weekdays, 5 times');
  assert.ok(w.SpreadsheetApp.ui.alerts.some((a) => /Delete the 4 repeat rows of T-006/.test(a.msg)));
  assert.equal(r1 > 0, true);
});

test('pause stops everything; resuming catches up in the morning, not at night', () => {
  const w = createWorld().setup(['Rahim']);
  w.addTask({ task: 'Daily check', person: 'Rahim', how: 'Daily', remind: true });
  w.call('tnSetPaused', true);
  assert.equal(w.task('T-003')['Next reminder'], '⏸ Paused (Settings)');
  const n = w.inbox('Rahim').length;
  w.runUntil('2026-12-09 21:00', 60);
  assert.equal(w.inbox('Rahim').length, n);
  w.call('tnSetPaused', false);
  assert.equal(w.task('T-003')['Next reminder'], 'Thu 10 Dec · 09:00');
  w.runUntil('2026-12-10 09:00', 60);
  assert.equal(w.inbox('Rahim').length, n + 1);
});

test('blocked bot, rate limits and a broken token are handled', () => {
  const w = createWorld().setup(['Rahim', 'Karim']);
  w.tg.errors[String(w.user('Rahim').id)] = { code: 403, description: 'Forbidden: bot was blocked by the user' };
  w.addTask({ task: 'A', person: 'Rahim', due: '2026-12-10', remind: true });
  assert.equal(w.task('T-003')['Last sent'], '✗ bot was blocked by the user');
  assert.match(w.rows('People')[0].Telegram, /^⚠️ Stopped the bot/);
  assert.equal(w.task('T-003')['Next reminder'], '⏳ Waiting for Rahim to connect');
  delete w.tg.errors[String(w.user('Rahim').id)];
  w.connect('Rahim');
  assert.match(w.lastMsg('Rahim').text, /^📌 <b>New task<\/b> · T-003/);

  w.tg.errors[String(w.user('Karim').id)] = { code: 429, description: 'Too Many Requests: retry after 120', parameters: { retry_after: 120 } };
  w.addTask({ task: 'B', person: 'Karim', due: '2026-12-10', remind: true });
  assert.equal(w.task('T-004')['Next reminder'], 'Mon 7 Dec · 08:02');
  delete w.tg.errors[String(w.user('Karim').id)];
  w.runUntil('2026-12-07 08:03', 1);
  assert.match(w.lastMsg('Karim').text, /^📌 <b>New task<\/b> · T-004/);

  delete w.tg.bots[TOKEN]; // token revoked in BotFather
  w.runUntil('2026-12-09 09:05', 15);
  assert.match(w.props.store.TN_LAST_ERROR, /no longer accepts the bot token/);
  assert.match(w.call('tnGetStatus').lastError, /no longer accepts/);
});

test('owner alerts: done in Telegram and overdue, once each, grouped', () => {
  const w = createWorld().setup(['Rahim', 'Boss']);
  w.call('tnSaveBasics', { alertsTo: 'Boss' });
  w.addTask({ task: 'Ship it', person: 'Rahim', due: '2026-12-08', remind: true });
  w.addTask({ task: 'Late one', person: 'Rahim', due: '2026-12-08', how: 'Once', remind: true });
  w.runUntil('2026-12-09 10:00', 15);
  let alerts = texts(w, 'Boss').filter((t) => /overdue/i.test(t));
  assert.equal(alerts.length, 1, 'two tasks overdue together: one message');
  assert.equal(alerts[0], [
    '🔴 <b>2 tasks are now overdue</b>',
    '• T-003 Ship it · 👤 Rahim · 1 day overdue',
    '• T-004 Late one · 👤 Rahim · 1 day overdue',
  ].join('\n'));
  w.tap('Rahim', w.inbox('Rahim').find((m) => /T-003/.test(m.text) && m.reply_markup.inline_keyboard.length), 'd');
  assert.match(w.lastMsg('Boss').text, /^✅ <b>Done<\/b> · T-003\n<b>Ship it<\/b>\n👤 Rahim marked it done in Telegram/);

  // A single one gets the full card.
  w.addTask({ task: 'Order paper', person: 'Rahim', due: '2026-12-10', remind: true });
  w.runUntil('2026-12-11 10:00', 60);
  alerts = texts(w, 'Boss').filter((t) => /overdue/i.test(t));
  assert.equal(alerts.length, 2, 'no repeats of the first two');
  assert.match(alerts[1], /^🔴 <b>Overdue<\/b> · T-005\n<b>Order paper<\/b>\n👤 Rahim\n📅 Was due Thu 10 Dec \(1 day overdue\)/);

  // A repeat row that was never sent (due on a day off) never raises an alert.
  w.addTask({ task: 'Water plants', person: 'Rahim', due: '2026-12-11', repeat: 'Daily, 3 times', remind: true });
  assert.equal(w.task('T-006.2')['Next reminder'], 'Skipped: due on a day off');
  w.runUntil('2026-12-15 10:00', 15);
  const all = texts(w, 'Boss').join('\n');
  assert.match(all, /· T-006\n/);
  assert.doesNotMatch(all, /T-006\.2/);
});

test('a copied sheet forgets the bot and asks for its own', () => {
  const w = createWorld().setup(['Rahim']);
  w.ss.id = 'sheet-COPY';
  const s = w.call('tnGetStatus');
  assert.equal(s.connected, false);
  assert.equal(s.copy, true);
  assert.equal(w.props.store.TN_TOKEN, undefined);
  w.tg.addBot('55555:AAsecondBotTokenForTheCopy_abcdefghijk', 'CopyBot');
  w.call('tnConnectBot', '55555:AAsecondBotTokenForTheCopy_abcdefghijk');
  const p = w.rows('People')[0];
  assert.match(p['Invite link'], /t\.me\/CopyBot\?start=/);
  assert.equal(p._chat, '', 'people must start the new bot');
});

test('reordered columns, sorting and copied rows keep working', () => {
  const w = createWorld().setup(['Rahim']);
  w.addTask({ task: 'Alpha', person: 'Rahim', due: '2026-12-10', remind: true });
  // Move "Task" to the far right and "🔔 Remind" to column 1.
  w.sheet('Tasks').moveColumn(2, 12);
  w.sheet('Tasks').moveColumn(8, 1);
  w.addTask({ task: 'Beta', person: 'Rahim', due: '2026-12-11', remind: true });
  assert.match(w.lastMsg('Rahim').text, /T-004\n<b>Beta<\/b>/);

  // Copy row "Beta" (with its hidden state) into a new row: it becomes its own task.
  const sh = w.sheet('Tasks');
  const width = sh.getLastColumn();
  const beta = sh.getRange(w.task('T-004')._row, 1, 1, width).getValues();
  const target = sh.getLastRow() + 1;
  sh.getRange(target, 1, 1, width).setValues(beta);
  w.fireEdit(sh.getRange(target, 1, 1, width));
  assert.equal(w.tasks().filter((r) => r.Task === 'Beta').map((r) => r.ID).join(','), 'T-004,T-005');
  assert.match(w.lastMsg('Rahim').text, /T-005/);

  // Sort: reverse the data rows; states follow their IDs.
  const n = sh.getLastRow() - 1;
  const data = sh.getRange(2, 1, n, width).getValues().reverse();
  sh.getRange(2, 1, n, width).setValues(data);
  const before = w.inbox('Rahim').length;
  w.tick();
  assert.equal(w.inbox('Rahim').length, before, 'sorting sends nothing');
  assert.equal(w.state('T-003').id, 'T-003');
  assert.equal(w.state('T-005').n, 1);
});

test('Send reminder now, settings changes, /tasks, lock and disconnect', () => {
  const w = createWorld().setup(['Rahim', 'Karim']);
  const r1 = w.addTask({ task: 'First', person: 'Rahim', due: '2026-12-20', remind: true });
  const r2 = w.addTask({ task: 'Second', person: 'Karim', due: '2026-12-20' });
  w.ss.activeRange = w.sheet('Tasks').getRange(r1, 1, r2 - r1 + 1, 3);
  w.call('tnMenuSendNow');
  const alert = w.SpreadsheetApp.ui.alerts.pop();
  assert.match(alert.msg, /Sent: T-003/);
  assert.match(alert.msg, /T-004: Tick 🔔 Remind first/);
  assert.match(w.lastMsg('Rahim').text, /^⏰ <b>Reminder<\/b> · T-003 · due in 13 days/);

  w.tg.userSay(w.user('Rahim'), '/tasks');
  w.tick();
  assert.match(w.lastMsg('Rahim').text, /^📋 <b>Your open tasks<\/b> \(1\)\n• T-003 First · in 13 days$/);

  w.edit('Settings', 8, 'Value', '5');
  assert.equal(w.timerMinutes(), 5);
  w.edit('Settings', 3, 'Value', '7:30');
  assert.equal(w.call('tnGetStatus').settings.sendAt, '07:30');

  w.locks.lock.held = true; // another run is busy
  assert.doesNotThrow(() => w.tick());
  w.locks.lock.held = false;

  const s = w.call('tnDisconnectBot');
  assert.equal(s.connected, false);
  assert.equal(w.ScriptApp.triggers.length, 0);
  assert.equal(w.errors.length, 0, w.errors.join('\n'));
});

test('the Activity tab keeps the newest rows first and trims old ones', () => {
  const w = createWorld().setup(['Rahim']);
  w.eval('TN.ACTIVITY_KEEP = 20');
  for (let i = 0; i < 30; i++) w.addTask({ task: 'Task ' + i, person: 'Rahim', due: '2026-12-20', remind: true });
  const act = w.rows('Activity');
  assert.ok(act.length <= 121, 'trimmed');
  assert.equal(act[0].Task, 'T-032', 'newest first');
});

test('the 1-minute timer skips the sheet while nothing is due, but stays on time', () => {
  const w = createWorld({ start: '2026-12-07 08:00' }).setup(['Rahim']);
  w.addTask({ task: 'Report', person: 'Rahim', due: '2026-12-10', remind: true }); // Smart: next Wed 9 Dec 09:00
  assert.equal(w.task('T-003')['Next reminder'], 'Wed 9 Dec · 09:00');
  const full = w.context.runEngine_;
  let runs = 0;
  w.context.runEngine_ = (o) => { runs++; return full(o); };
  w.runUntil('2026-12-09 08:59', 1); // 2 939 timer runs
  assert.ok(runs <= Math.ceil(2939 / 15) + 2, 'about one full run per 15 minutes, got ' + runs);
  assert.equal(w.inbox('Rahim').filter((m) => /Reminder|Due tomorrow/.test(m.text)).length, 0);
  w.runUntil('2026-12-09 09:00', 1);
  assert.match(w.lastMsg('Rahim').text, /^⏰ <b>Due tomorrow<\/b> · T-003/, 'sent on the minute');
  assert.equal(w.task('T-003')['Last sent'], 'Wed 9 Dec · 09:00 ✓');
  // A button tap is picked up by the very next timer run.
  runs = 0;
  w.clock.now += 60000;
  w.tg.userTap(w.user('Rahim'), w.lastMsg('Rahim'), 'w');
  w.tick();
  assert.equal(runs, 1);
  assert.equal(w.task('T-003').Status, 'In progress');
  // Last check keeps moving, so the sidebar shows the timer is alive.
  w.clock.now += 60000;
  w.tick();
  assert.equal(w.props.store.TN_LAST_TICK, String(w.clock.now));
});

test('"Check now" restarts a timer that stopped, and does a full check', () => {
  const w = createWorld({ start: '2026-12-07 08:00' }).setup(['Rahim']);
  w.addTask({ task: 'Report', person: 'Rahim', due: '2026-12-10', remind: true });
  w.ScriptApp.triggers.length = 0; // e.g. deleted by hand
  w.clock.now += 30 * 60000;
  assert.equal(w.call('tnGetStatus').running, false);
  const s = w.call('tnCheckNow');
  assert.equal(s.running, true);
  assert.equal(w.timerMinutes(), 1);
  assert.ok(w.ScriptApp.triggers.some((t) => t.fn === 'handleEdit'));
  assert.equal(w.props.store.TN_LAST_TICK, String(w.clock.now));
});
