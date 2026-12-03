/**
 * When does the next message for a task go out?
 * Pure functions: the caller passes the time zone helper and the current time.
 *
 * c (schedule config) = { tz, sendMin, endMin, work: [Sun … Sat], overdueDays }
 * t (task)            = { due: "2026-12-12" | "", how: parseHow_() result, st: state }
 * st (state, stored per row in the hidden _state column):
 *   a  activated at (ms)       q  1 = quiet start: first message waits for the schedule (repeat rows)
 *   n  messages sent           ls last sent (ms)        sz snoozed until (ms)
 *   rt retry not before (ms)   s  repeat info { b: first ID, i, of, nx: next due, pv: previous due, fl }
 */

function isWork_(c, key) {
  return !!c.work[dowOf_(key)];
}

function prevWork_(c, key) {
  for (let i = 0; i < 7; i++) {
    const k = addDays_(key, -i);
    if (isWork_(c, k)) return k;
  }
  return key;
}

function nextWork_(c, key) {
  for (let i = 0; i < 7; i++) {
    const k = addDays_(key, i);
    if (isWork_(c, k)) return k;
  }
  return key;
}

function sendAtOn_(c, key) {
  return c.tz.ms(key, c.sendMin);
}

function uniqSorted_(arr) {
  const out = arr.slice().sort(function (a, b) { return a - b; });
  return out.filter(function (x, i) { return i === 0 || x !== out[i - 1]; });
}

function firstAfter_(points, after) {
  for (let i = 0; i < points.length; i++) if (points[i] > after) return points[i];
  return null;
}

function firstAtOrAfter_(points, at) {
  for (let i = 0; i < points.length; i++) if (points[i] >= at) return points[i];
  return null;
}

/**
 * Smart reminders: 3 days before, 1 day before and on the due day (moved back to the
 * previous work day when they fall on a day off), then every work day while overdue.
 */
function smartPoints_(c, due) {
  const pts = [];
  [3, 1, 0].forEach(function (back) {
    pts.push(sendAtOn_(c, prevWork_(c, addDays_(due, -back))));
  });
  for (let i = 1; i <= c.overdueDays; i++) {
    const k = addDays_(due, i);
    if (isWork_(c, k)) pts.push(sendAtOn_(c, k));
  }
  return uniqSorted_(pts);
}

/** The earliest moment at or after ms that is inside the sending window of a work day. */
function windowFit_(c, ms) {
  const p = c.tz.parts(ms);
  if (isWork_(c, p.key)) {
    if (p.min < c.sendMin) return sendAtOn_(c, p.key);
    if (p.min < c.endMin) return ms;
  }
  return sendAtOn_(c, nextWork_(c, addDays_(p.key, 1)));
}

/** Every n days at the send time, counted from the day the reminders were switched on. */
function everyDays_(t, c, n, after) {
  const anchor = c.tz.key(t.st.a);
  const gap = diffDays_(c.tz.key(after), anchor);
  const k0 = Math.max(1, Math.floor(gap / n));
  for (let k = k0; k < k0 + 60; k++) {
    let key = addDays_(anchor, k * n);
    if (!isWork_(c, key)) {
      if (n === 1) continue;
      key = nextWork_(c, key);
    }
    const p = sendAtOn_(c, key);
    if (p > after) return p;
  }
  return null;
}

function nextRulePoint_(t, c, after) {
  const how = t.how;
  if (how.type === 'once') return null;
  if (how.type === 'smart') {
    // At most one Smart reminder per day: skip moments later on the day of the last message.
    if (t.due) return firstAfter_(smartPoints_(c, t.due), c.tz.ms(addDays_(c.tz.key(after), 1), 0) - 1);
    return everyDays_(t, c, 2, after);
  }
  if (how.type === 'days') return everyDays_(t, c, how.n, after);
  if (how.type === 'hours') return windowFit_(c, after + how.n * 3600000);
  return null;
}

/** Moment from which no more reminders go out (exclusive), or null for never. */
function overdueEnd_(t, c) {
  return t.due ? c.tz.ms(addDays_(t.due, c.overdueDays + 1), 0) : null;
}

function seriesEnd_(t, c) {
  const s = t.st.s;
  return s && s.nx ? sendAtOn_(c, s.nx) : null;
}

/** First message of a repeat row: the first Smart moment after the previous one was due. */
function firstQuiet_(t, c) {
  const a = t.st.a;
  if (t.due) {
    const p = firstAtOrAfter_(smartPoints_(c, t.due), a);
    if (p != null) return p;
  }
  const k = c.tz.key(a);
  let p = sendAtOn_(c, nextWork_(c, k));
  if (p < a) p = sendAtOn_(c, nextWork_(c, addDays_(k, 1)));
  return p;
}

/**
 * @return {{at: number|null, why: string}}  at = when to send next (may be <= now: send now).
 *   why when at is null: 'none' (no more reminders), 'stopped' (overdue limit), 'series' (next repeat took over),
 *   'skipped' (a repeat row that is never sent: due on a day off, and the next repeat starts first)
 */
function planTask_(t, c, now) {
  const st = t.st;
  const oEnd = overdueEnd_(t, c);
  const sEnd = seriesEnd_(t, c);
  const ended = function (at) {
    if (sEnd != null && at >= sEnd) return 'series';
    if (oEnd != null && at >= oEnd) return 'stopped';
    return '';
  };
  let at;
  if (!st.n) {
    if (!st.q) {
      at = st.a || now; // switched on by hand: send right away, any time of day
    } else {
      at = firstQuiet_(t, c);
      const why = ended(at);
      // A repeat row whose whole turn falls on days off is never sent.
      if (why) return { at: null, why: why === 'series' ? 'skipped' : why };
      if (at < now) at = windowFit_(c, now);
    }
  } else if (st.sz && st.sz > st.ls) {
    at = st.sz; // snoozed: wins over the normal schedule
  } else {
    at = nextRulePoint_(t, c, st.ls);
    if (at == null) return { at: null, why: t.how.type === 'smart' && t.due ? 'stopped' : 'none' };
    const why = ended(at);
    if (why) return { at: null, why: why };
    if (at < now) at = windowFit_(c, now); // missed while paused or stopped: catch up in the window
  }
  if (st.rt && st.rt > at) at = st.rt;
  return { at: at, why: '' };
}
