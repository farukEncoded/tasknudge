/**
 * Everything the bot says. Telegram HTML: only <b>, <i>, <a>, <code> are used.
 * Pure functions.
 */

function esc_(s) {
  return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

function clip_(s, n) {
  s = String(s == null ? '' : s);
  return s.length > n ? s.slice(0, n - 1) + '…' : s;
}

/** "Thu 12 Dec", with the year when it is not this year. */
function fmtDay_(key, todayKey) {
  const p = parseKey_(key);
  if (!p) return '';
  let s = DOW_NAMES[dowOf_(key)] + ' ' + p.d + ' ' + MONTH_NAMES[p.m - 1];
  if (todayKey && key.slice(0, 4) !== String(todayKey).slice(0, 4)) s += ' ' + p.y;
  return s;
}

/** "Thu 12 Dec · 09:00" */
function fmtWhen_(tz, ms, todayKey) {
  const p = tz.parts(ms);
  return fmtDay_(p.key, todayKey) + ' · ' + fmtTime_(p.min);
}

/** "2026-12-05 09:00" for the Activity tab (sorts well). */
function fmtStamp_(tz, ms) {
  const p = tz.parts(ms);
  return p.key + ' ' + fmtTime_(p.min);
}

/** "today", "tomorrow", "in 3 days", "1 day overdue", "4 days overdue" */
function dueWords_(due, todayKey) {
  const d = diffDays_(due, todayKey);
  if (d === 0) return 'today';
  if (d === 1) return 'tomorrow';
  if (d > 1) return 'in ' + d + ' days';
  return (-d) + (d === -1 ? ' day' : ' days') + ' overdue';
}

/**
 * The task message.
 * t = { id, text, due, notes, status, st: { s: repeat info } }
 * kind = 'new' | 'reminder' | 'changed' | 'card'
 */
function taskMessage_(t, kind, todayKey, footer) {
  const id = esc_(t.id);
  let head;
  if (kind === 'new') head = '📌 <b>New task</b> · ' + id;
  else if (kind === 'changed') head = '🗓 <b>Due date changed</b> · ' + id;
  else if (kind === 'card') head = '📌 <b>Task</b> · ' + id;
  else if (t.due) {
    const d = diffDays_(t.due, todayKey);
    if (d > 1) head = '⏰ <b>Reminder</b> · ' + id + ' · due in ' + d + ' days';
    else if (d === 1) head = '⏰ <b>Due tomorrow</b> · ' + id;
    else if (d === 0) head = '⚠️ <b>Due today</b> · ' + id;
    else head = '🔴 <b>Overdue</b> · ' + id + ' · ' + dueWords_(t.due, todayKey);
  } else head = '⏰ <b>Reminder</b> · ' + id;

  const lines = [head, '<b>' + esc_(clip_(t.text, 600)) + '</b>'];
  if (t.due) lines.push('📅 Due ' + fmtDay_(t.due, todayKey) + ' (' + dueWords_(t.due, todayKey) + ')');
  if (t.notes) lines.push('📝 ' + esc_(clip_(t.notes, 1200)));
  const s = t.st && t.st.s;
  if (s && s.of > 1) lines.push('🔁 ' + s.i + ' of ' + s.of + (s.fl ? ' · repeats ' + esc_(s.fl) : ''));
  if (kind !== 'card' && kind !== 'new' && /^in progress$/i.test(String(t.status || ''))) lines.push('⏳ You marked this as in progress');
  let text = lines.join('\n');
  if (footer) text += '\n\n' + footer;
  return text;
}

/** Buttons under a task message. mode: 'full' | 'working' | 'snoozed' | 'none' */
function taskKeyboard_(id, mode) {
  if (mode === 'none') return { inline_keyboard: [] };
  const data = function (a) { return 'tn|' + a + '|' + id; };
  if (data('d').length > 64) return null; // Telegram limit; very long custom IDs get no buttons
  const done = { text: '✅ Done', callback_data: data('d') };
  const onIt = { text: '⏳ On it', callback_data: data('w') };
  const later = { text: '💤 Tomorrow', callback_data: data('s') };
  if (mode === 'working') return { inline_keyboard: [[done, later]] };
  if (mode === 'snoozed') return { inline_keyboard: [[done, onIt]] };
  return { inline_keyboard: [[done, onIt, later]] };
}

function footerDone_(tz, now, todayKey) {
  return '✅ <b>Marked done</b> · ' + fmtWhen_(tz, now, todayKey);
}

function footerWorking_(tz, now, todayKey) {
  return '⏳ <b>On it</b> · ' + fmtWhen_(tz, now, todayKey);
}

function footerSnoozed_(tz, until, todayKey) {
  return '💤 <b>Snoozed</b> until ' + fmtWhen_(tz, until, todayKey);
}

function welcomeText_(name, sheetName) {
  return '👋 Hi ' + esc_(name) + '! You are connected to <b>' + esc_(sheetName) + '</b>.\n\n' +
    'I will send your tasks and reminders here. Tap ✅ Done under a task when it is finished.\n' +
    'Send /tasks any time to see your open tasks.';
}

function notLinkedText_() {
  return '👋 Hi! I send task reminders for a team sheet.\n' +
    'To connect, open the personal invite link you were sent and press Start.';
}

function badInviteText_() {
  return 'This invite link does not work any more. Please ask for a new one.';
}

function helpText_(name, sheetName) {
  return 'Hi ' + esc_(name) + ', I send you tasks and reminders from <b>' + esc_(sheetName) + '</b>.\n\n' +
    '/tasks: your open tasks\n' +
    'Under each task: ✅ Done · ⏳ On it · 💤 Tomorrow';
}

function testText_(sheetName) {
  return '👋 Test message from <b>' + esc_(sheetName) + '</b>. Task reminders will arrive here.';
}

function groupText_() {
  return 'I only work in private chats. Please message me directly.';
}

/** tasks = [{ id, text, due }] already filtered to open tasks of this person. */
function taskListText_(tasks, todayKey) {
  if (!tasks.length) return '🎉 You have no open tasks.';
  const sorted = tasks.slice().sort(function (a, b) {
    return (a.due || '9999') < (b.due || '9999') ? -1 : (a.due || '9999') > (b.due || '9999') ? 1 : 0;
  });
  const lines = ['📋 <b>Your open tasks</b> (' + tasks.length + ')'];
  sorted.slice(0, 30).forEach(function (t) {
    const when = t.due ? ' · ' + (t.due < todayKey ? '🔴 ' : '') + dueWords_(t.due, todayKey) : '';
    lines.push('• ' + esc_(t.id) + ' ' + esc_(clip_(t.text, 80)) + when);
  });
  if (sorted.length > 30) lines.push('… and ' + (sorted.length - 30) + ' more');
  return lines.join('\n');
}

function alertDoneText_(t, personName, todayKey) {
  return '✅ <b>Done</b> · ' + esc_(t.id) + '\n<b>' + esc_(clip_(t.text, 300)) + '</b>\n' +
    '👤 ' + esc_(personName) + ' marked it done in Telegram' +
    (t.due ? '\n📅 Was due ' + fmtDay_(t.due, todayKey) : '');
}

function alertOverdueListText_(items, todayKey, total) {
  const lines = ['🔴 <b>' + total + ' tasks are now overdue</b>'];
  items.forEach(function (a) {
    lines.push('• ' + esc_(a.t.id) + ' ' + esc_(clip_(a.t.text, 70)) + ' · 👤 ' + esc_(a.person) + ' · ' + dueWords_(a.t.due, todayKey));
  });
  return lines.join('\n');
}

function alertOverdueText_(t, personName, todayKey) {
  return '🔴 <b>Overdue</b> · ' + esc_(t.id) + '\n<b>' + esc_(clip_(t.text, 300)) + '</b>\n' +
    '👤 ' + esc_(personName) + '\n📅 Was due ' + fmtDay_(t.due, todayKey) + ' (' + dueWords_(t.due, todayKey) + ')';
}
