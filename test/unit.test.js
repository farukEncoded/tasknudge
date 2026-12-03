'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { createWorld } = require('./harness');

const w = createWorld({ tz: 'Asia/Dhaka' });
const f = (name) => w.context[name];
const tz = w.tzh;
const MONFRI = f('parseWorkDays_')('Mon-Fri');
const SUNTHU = f('parseWorkDays_')('Sun–Thu');
const cfg = (o = {}) => Object.assign({ tz, sendMin: 540, endMin: 1080, work: MONFRI, overdueDays: 14 }, o);
const local = (ms) => (ms == null ? null : w.local(ms));
const plain = (x) => JSON.parse(JSON.stringify(x));

test('day keys and month math', () => {
  assert.equal(f('addDays_')('2026-12-30', 3), '2027-01-02');
  assert.equal(f('diffDays_')('2027-01-02', '2026-12-30'), 3);
  assert.equal(f('dowOf_')('2026-12-07'), 1); // Monday
  assert.equal(f('dowOf_')('1970-01-01'), 4);
  assert.equal(f('addMonths_')('2027-01-31', 1, 31), '2027-02-28');
  assert.equal(f('addMonths_')('2027-01-31', 2, 31), '2027-03-31');
  assert.equal(f('addMonths_')('2028-01-31', 1, 31), '2028-02-29');
  assert.equal(f('addMonths_')('2026-11-15', 14), '2028-01-15');
});

test('times and dates people type', () => {
  const t = f('parseTime_');
  assert.equal(t('09:00'), 540);
  assert.equal(t('9'), 540);
  assert.equal(t('9.30'), 570);
  assert.equal(t('6:30 pm'), 1110);
  assert.equal(t('12am'), 0);
  assert.equal(t('9:00:00'), 540);
  assert.equal(t('25:00'), null);
  assert.equal(t('soon'), null);
  const d = f('parseDateText_');
  assert.equal(d('2027-06-30'), '2027-06-30');
  assert.equal(d('30 Jun 2027'), '2027-06-30');
  assert.equal(d('June 30, 2027'), '2027-06-30');
  assert.equal(d('3 Jan', '2026-12-07'), '2027-01-03');
  assert.equal(d('31 Feb 2027'), null);
});

test('time zone helper round-trips, including daylight saving', () => {
  assert.equal(w.local(tz.ms('2026-12-07', 540)), '2026-12-07 09:00');
  assert.equal(new Date(tz.ms('2026-12-07', 0)).toISOString(), '2026-12-06T18:00:00.000Z');
  const ny = w.eval('makeTz_("America/New_York")');
  // 2027-03-14 is the US spring-forward day; 09:00 local is UTC-4 that day, UTC-5 the day before.
  assert.equal(new Date(ny.ms('2027-03-14', 540)).toISOString(), '2027-03-14T13:00:00.000Z');
  assert.equal(new Date(ny.ms('2027-03-13', 540)).toISOString(), '2027-03-13T14:00:00.000Z');
  assert.equal(ny.parts(Date.UTC(2027, 2, 14, 13)).min, 540);
});

test('Remind how often', () => {
  const p = (s) => JSON.parse(JSON.stringify(f('parseHow_')(s)));
  assert.deepEqual(p(''), { type: 'smart' });
  assert.deepEqual(p('Smart'), { type: 'smart' });
  assert.deepEqual(p('Once'), { type: 'once' });
  assert.deepEqual(p('Daily'), { type: 'days', n: 1 });
  assert.deepEqual(p('Every 2 days'), { type: 'days', n: 2 });
  assert.deepEqual(p('every 3 days'), { type: 'days', n: 3 });
  assert.deepEqual(p('Weekly'), { type: 'days', n: 7 });
  assert.deepEqual(p('every 2 weeks'), { type: 'days', n: 14 });
  assert.deepEqual(p('Every 4 hours'), { type: 'hours', n: 4 });
  assert.deepEqual(p('2h'), { type: 'hours', n: 2 });
  assert.deepEqual(p('hourly'), { type: 'hours', n: 1 });
  assert.ok(p('every 0 days').error);
  assert.ok(p('sometimes').error);
  assert.ok(p('every 30 hours').error);
});

test('Repeat task', () => {
  const p = (s) => JSON.parse(JSON.stringify(f('parseRepeat_')(s, '2026-12-07')));
  assert.equal(f('parseRepeat_')(''), null);
  assert.deepEqual(p('Daily for 1 month'), { text: 'Daily for 1 month', freq: { unit: 'day', n: 1 }, span: { unit: 'month', n: 1 } });
  assert.deepEqual(p('Daily, 10 times').count, 10);
  assert.deepEqual(p('Weekly x8').count, 8);
  assert.deepEqual(p('Weekdays for 1 month').freq, { unit: 'work', n: 1 });
  assert.deepEqual(p('every weekday for 2 weeks').span, { unit: 'day', n: 14 });
  assert.deepEqual(p('Every 2 days for 1 month').freq, { unit: 'day', n: 2 });
  assert.deepEqual(p('Every 3 weeks, 4 times').freq, { unit: 'day', n: 21 });
  assert.deepEqual(p('Monthly for 6 months').span, { unit: 'month', n: 6 });
  assert.deepEqual(p('Monthly until 2027-06-30').until, '2027-06-30');
  assert.deepEqual(p('Yearly for 3 years').freq, { unit: 'month', n: 12 });
  assert.deepEqual(p('daily for two weeks').span, { unit: 'day', n: 14 });
  assert.ok(p('Daily').error, 'needs a length');
  assert.ok(p('whenever').error);
  assert.ok(p('Daily until someday').error);
  assert.deepEqual(p('Daily for 1 month ✓ 31 times'), { made: true });
  assert.deepEqual(p('↳ T-002 · 2 of 31'), { made: true });
});

test('expanding repeats into due dates', () => {
  const ex = (text, start, work = MONFRI) => f('expandRepeat_')(f('parseRepeat_')(text, start), start, work, 366);
  const d1 = ex('Daily for 1 month', '2026-12-08').dates;
  assert.equal(d1.length, 31);
  assert.equal(d1[0], '2026-12-08');
  assert.equal(d1[30], '2027-01-07');
  assert.equal(ex('Daily for 2 months', '2026-12-08').dates.length, 62);
  assert.deepEqual(plain(ex('Daily, 3 times', '2026-12-08').dates), ['2026-12-08', '2026-12-09', '2026-12-10']);
  const wd = ex('Weekdays for 2 weeks', '2026-12-07').dates;
  assert.equal(wd.length, 10);
  assert.ok(wd.every((k) => ![0, 6].includes(f('dowOf_')(k))));
  const st = ex('Weekdays, 5 times', '2026-12-06', SUNTHU).dates; // Sun–Thu week
  assert.deepEqual(plain(st), ['2026-12-06', '2026-12-07', '2026-12-08', '2026-12-09', '2026-12-10']);
  assert.deepEqual(plain(ex('Monthly, 4 times', '2027-01-31').dates), ['2027-01-31', '2027-02-28', '2027-03-31', '2027-04-30']);
  assert.deepEqual(plain(ex('Weekly until 2026-12-29', '2026-12-08').dates), ['2026-12-08', '2026-12-15', '2026-12-22', '2026-12-29']);
  assert.ok(ex('Daily for 2 years', '2026-12-08').error, 'too many rows');
  assert.ok(ex('Daily until 2026-12-01', '2026-12-08').error, 'end before start');
});

test('Work days', () => {
  const p = f('parseWorkDays_');
  assert.deepEqual([...p('Mon–Fri')], [false, true, true, true, true, true, false]);
  assert.deepEqual([...p('Sun-Thu')], [true, true, true, true, true, false, false]);
  assert.deepEqual([...p('Sat–Thu')], [true, true, true, true, true, false, true]);
  assert.deepEqual([...p('Mon, Wed, Fri')], [false, true, false, true, false, true, false]);
  assert.deepEqual([...p('Every day')], [true, true, true, true, true, true, true]);
  assert.equal(p('weekdayz'), null);
});

function plan(t, c, now) {
  const r = f('planTask_')(t, c, now);
  return { at: local(r.at), why: r.why };
}

test('Smart reminders: 3 days before, 1 day before, due day, then overdue on work days', () => {
  const c = cfg();
  const how = { type: 'smart' };
  const st = { a: w.at('2026-12-01 10:00'), n: 1, ls: w.at('2026-12-01 10:00') };
  const t = { due: '2026-12-10', how, st }; // Thursday
  const steps = [];
  let now = w.at('2026-12-01 10:00');
  for (let i = 0; i < 8; i++) {
    const p = f('planTask_')(t, c, now);
    if (p.at == null) break;
    steps.push(local(p.at));
    st.ls = p.at;
    st.n++;
    now = p.at;
  }
  assert.deepEqual(steps, [
    '2026-12-07 09:00', // Mon, 3 days before
    '2026-12-09 09:00', // Wed, 1 day before
    '2026-12-10 09:00', // Thu, due
    '2026-12-11 09:00', // Fri, 1 day overdue
    '2026-12-14 09:00', // Mon (weekend skipped)
    '2026-12-15 09:00',
    '2026-12-16 09:00',
    '2026-12-17 09:00',
  ]);
});

test('Smart: a weekend due date is reminded on Friday; never twice on one day', () => {
  const c = cfg();
  const st = { a: w.at('2026-12-07 08:00'), n: 1, ls: w.at('2026-12-07 08:00') };
  // Due Sunday 13 Dec: 3 days before = Thu, 1 day before = Sat → Fri, due day Sun → Fri (same moment, once).
  const p1 = f('planTask_')({ due: '2026-12-13', how: { type: 'smart' }, st }, c, st.ls);
  assert.equal(local(p1.at), '2026-12-10 09:00');
  st.ls = p1.at;
  const p2 = f('planTask_')({ due: '2026-12-13', how: { type: 'smart' }, st }, c, st.ls);
  assert.equal(local(p2.at), '2026-12-11 09:00');
  // New task assigned at 08:00 on the 3-days-before day: no second message at 09:00 the same day.
  const st2 = { a: w.at('2026-12-07 08:00'), n: 1, ls: w.at('2026-12-07 08:00') };
  assert.equal(plan({ due: '2026-12-10', how: { type: 'smart' }, st: st2 }, c, st2.ls).at, '2026-12-09 09:00');
});

test('Smart stops after the overdue limit', () => {
  const c = cfg({ overdueDays: 3 });
  const st = { a: w.at('2026-12-07 08:00'), n: 5, ls: w.at('2026-12-14 09:00') };
  const t = { due: '2026-12-10', how: { type: 'smart' }, st };
  assert.equal(plan(t, c, st.ls).why, 'stopped');
  const nodue = { due: '', how: { type: 'smart' }, st: { a: w.at('2026-12-07 08:00'), n: 1, ls: w.at('2026-12-07 08:00') } };
  assert.equal(plan(nodue, c, w.at('2026-12-07 08:00')).at, '2026-12-09 09:00', 'no due date: every 2 days');
});

test('Daily, every N days, weekly, once', () => {
  const c = cfg();
  const st = { a: w.at('2026-12-04 15:00'), n: 1, ls: w.at('2026-12-04 15:00') }; // Friday
  assert.equal(plan({ due: '', how: { type: 'days', n: 1 }, st }, c, st.ls).at, '2026-12-07 09:00', 'daily skips the weekend');
  assert.equal(plan({ due: '', how: { type: 'days', n: 2 }, st }, c, st.ls).at, '2026-12-07 09:00', 'Sunday moves to Monday');
  assert.equal(plan({ due: '', how: { type: 'days', n: 7 }, st }, c, st.ls).at, '2026-12-11 09:00');
  assert.equal(plan({ due: '', how: { type: 'once' }, st }, c, st.ls).why, 'none');
  const st2 = { a: w.at('2026-12-04 15:00'), n: 2, ls: w.at('2026-12-07 09:00') };
  assert.equal(plan({ due: '', how: { type: 'days', n: 2 }, st: st2 }, c, st2.ls).at, '2026-12-08 09:00', '4 days after Friday is Tuesday');
});

test('Every N hours stays inside the working window', () => {
  const c = cfg();
  const at = (ls) => plan({ due: '', how: { type: 'hours', n: 4 }, st: { a: w.at(ls), n: 1, ls: w.at(ls) } }, c, w.at(ls)).at;
  assert.equal(at('2026-12-07 09:00'), '2026-12-07 13:00');
  assert.equal(at('2026-12-07 15:00'), '2026-12-08 09:00', '19:00 is after the 18:00 stop');
  assert.equal(at('2026-12-11 16:00'), '2026-12-14 09:00', 'Friday evening → Monday');
});

test('first message, snooze, retry and catch-up', () => {
  const c = cfg();
  const now = w.at('2026-12-07 22:30');
  assert.equal(plan({ due: '2026-12-20', how: { type: 'smart' }, st: { a: now, n: 0 } }, c, now).at, '2026-12-07 22:30', 'ticked by hand: send now');
  const snoozed = { a: w.at('2026-12-01 09:00'), n: 3, ls: w.at('2026-12-07 09:00'), sz: w.at('2026-12-08 09:00') };
  assert.equal(plan({ due: '2026-12-07', how: { type: 'smart' }, st: snoozed }, c, w.at('2026-12-07 10:00')).at, '2026-12-08 09:00');
  const missed = { a: w.at('2026-12-01 09:00'), n: 1, ls: w.at('2026-12-01 09:00') };
  assert.equal(plan({ due: '', how: { type: 'days', n: 1 }, st: missed }, c, now).at, '2026-12-08 09:00', 'missed while paused: next morning, not at night');
  const retry = { a: w.at('2026-12-07 09:00'), n: 0, rt: w.at('2026-12-07 09:30') };
  assert.equal(plan({ due: '', how: { type: 'smart' }, st: retry }, c, w.at('2026-12-07 09:00')).at, '2026-12-07 09:30');
});

test('repeat rows wait for their turn and stop when the next one is due', () => {
  const c = cfg();
  // Daily series: this row is due Tue 8 Dec, previous was Mon 7 Dec, next Wed 9 Dec.
  const st = { a: w.at('2026-12-08 00:00'), q: 1, n: 0, s: { i: 2, of: 5, pv: '2026-12-07', nx: '2026-12-09' } };
  const t = { due: '2026-12-08', how: { type: 'smart' }, st };
  assert.equal(plan(t, c, w.at('2026-12-07 12:00')).at, '2026-12-08 09:00');
  st.n = 1;
  st.ls = w.at('2026-12-08 09:00');
  assert.equal(plan(t, c, st.ls).why, 'series', 'no overdue nagging once the next one is due');
  // Weekly series: reminders 3 days and 1 day before.
  const wk = { a: w.at('2026-12-08 00:00'), q: 1, n: 0, s: { i: 2, of: 4, pv: '2026-12-07', nx: '2026-12-21' } };
  assert.equal(plan({ due: '2026-12-14', how: { type: 'smart' }, st: wk }, c, w.at('2026-12-08 00:00')).at, '2026-12-11 09:00');
  // Weekend occurrence with Mon–Fri work days never sends.
  const sat = { a: w.at('2026-12-12 00:00'), q: 1, n: 0, s: { i: 6, of: 9, pv: '2026-12-11', nx: '2026-12-13' } };
  assert.equal(plan({ due: '2026-12-12', how: { type: 'smart' }, st: sat }, c, w.at('2026-12-12 00:00')).why, 'skipped');
});

test('messages are valid Telegram HTML and read well', () => {
  const msg = f('taskMessage_')({ id: 'T-7', text: 'Fix <b>tags</b> & stuff', due: '2026-12-08', notes: 'a < b', status: '', st: {} }, 'reminder', '2026-12-07');
  assert.match(msg, /^⏰ <b>Due tomorrow<\/b> · T-7/);
  assert.match(msg, /Fix &lt;b&gt;tags&lt;\/b&gt; &amp; stuff/);
  assert.match(msg, /📅 Due Tue 8 Dec \(tomorrow\)/);
  const over = f('taskMessage_')({ id: 'T-8', text: 'x', due: '2026-12-04', st: { s: { i: 3, of: 31, fl: 'daily' } } }, 'reminder', '2026-12-07');
  assert.match(over, /🔴 <b>Overdue<\/b> · T-8 · 3 days overdue/);
  assert.match(over, /🔁 3 of 31 · repeats daily/);
  assert.equal(f('dueWords_')('2026-12-06', '2026-12-07'), '1 day overdue');
  assert.equal(f('fmtDay_')('2027-01-02', '2026-12-07'), 'Sat 2 Jan 2027');
  const kb = f('taskKeyboard_')('T-1', 'full');
  assert.deepEqual(plain(kb.inline_keyboard[0].map((b) => b.callback_data)), ['tn|d|T-1', 'tn|w|T-1', 'tn|s|T-1']);
  assert.equal(f('taskKeyboard_')('X'.repeat(70), 'full'), null);
  assert.match(f('taskListText_')([{ id: 'T-2', text: 'B', due: '2026-12-01' }, { id: 'T-1', text: 'A', due: '' }], '2026-12-07'), /T-2 B · 🔴 6 days overdue\n• T-1 A$/);
});
