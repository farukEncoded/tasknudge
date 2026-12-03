/**
 * Reading what people type: "Remind how often", "Repeat task" and "Work days".
 * Pure functions: no Apps Script services, so they can be unit-tested in Node.
 */

function cleanText_(v) {
  return String(v == null ? '' : v).trim().toLowerCase()
    .replace(/[–—]/g, '-')
    .replace(/\s+/g, ' ');
}

const NUMBER_WORDS_ = { a: 1, an: 1, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, twelve: 12 };

function wordNum_(w) {
  return /^\d+$/.test(w) ? +w : (NUMBER_WORDS_[w] || 0);
}

/**
 * "Remind how often" → { type: 'smart' } | { type: 'once' } | { type: 'days', n } | { type: 'hours', n } | { error }
 * Empty means Smart.
 */
function parseHow_(v) {
  const s = cleanText_(v);
  if (!s || /^smart\b/.test(s)) return { type: 'smart' };
  if (/^(once|one time|1 time|just once|no repeats?|never|only once)$/.test(s)) return { type: 'once' };
  if (/^(daily|every ?day|each day)$/.test(s)) return { type: 'days', n: 1 };
  if (/^every other day$/.test(s)) return { type: 'days', n: 2 };
  if (/^(weekly|every ?week|each week)$/.test(s)) return { type: 'days', n: 7 };
  if (/^(hourly|every ?hour)$/.test(s)) return { type: 'hours', n: 1 };
  const m = /^(?:every )?(\d+|a|an|one|two|three|four|five|six|seven|eight|nine|ten|twelve) ?(days?|d|weeks?|wks?|w|hours?|hrs?|h)$/.exec(s);
  if (m) {
    const n = wordNum_(m[1]);
    const u = m[2].charAt(0);
    if (n >= 1) {
      if (u === 'h' && n <= 24) return { type: 'hours', n: n };
      if (u === 'd' && n <= 90) return { type: 'days', n: n };
      if (u === 'w' && n <= 12) return { type: 'days', n: n * 7 };
    }
  }
  return { error: 'Remind how often: try Smart, Daily, Every 2 days, Weekly or Every 4 hours' };
}

/** Short words for a "Remind how often" rule, used in the sidebar and messages. */
function howLabel_(how) {
  if (!how || how.type === 'smart') return 'Smart';
  if (how.type === 'once') return 'Once';
  if (how.type === 'hours') return how.n === 1 ? 'Every hour' : 'Every ' + how.n + ' hours';
  if (how.n === 1) return 'Daily';
  if (how.n === 7) return 'Weekly';
  if (how.n % 7 === 0) return 'Every ' + (how.n / 7) + ' weeks';
  return 'Every ' + how.n + ' days';
}

/**
 * "Repeat task" → null (empty) | { made: true } (rows already created) | { error }
 *   | { text, freq: { unit: 'day'|'work'|'month', n }, count | span: { unit, n } | until }
 */
function parseRepeat_(v, todayKey) {
  const raw = String(v == null ? '' : v).trim();
  if (!raw) return null;
  if (raw.indexOf('✓') >= 0 || raw.charAt(0) === '↳') return { made: true };
  const s = cleanText_(raw);
  const FREQS = [
    [/^(weekdays|workdays|every (?:week|work) ?days?|each (?:week|work) ?day)\b/, function () { return { unit: 'work', n: 1 }; }],
    [/^(daily|every ?day|each day)\b/, function () { return { unit: 'day', n: 1 }; }],
    [/^every other day\b/, function () { return { unit: 'day', n: 2 }; }],
    [/^(fortnightly|bi-?weekly|every other week)\b/, function () { return { unit: 'day', n: 14 }; }],
    [/^(weekly|every ?week|each week)\b/, function () { return { unit: 'day', n: 7 }; }],
    [/^(monthly|every ?month|each month)\b/, function () { return { unit: 'month', n: 1 }; }],
    [/^quarterly\b/, function () { return { unit: 'month', n: 3 }; }],
    [/^(yearly|annually|every ?year)\b/, function () { return { unit: 'month', n: 12 }; }],
    [/^every (\d+) ?(days?|weeks?|months?)\b/, function (m) {
      const n = +m[1];
      if (m[2].charAt(0) === 'w') return { unit: 'day', n: n * 7 };
      if (m[2].charAt(0) === 'm') return { unit: 'month', n: n };
      return { unit: 'day', n: n };
    }],
  ];
  let freq = null;
  let rest = '';
  for (let i = 0; i < FREQS.length && !freq; i++) {
    const m = FREQS[i][0].exec(s);
    if (m) {
      freq = FREQS[i][1](m);
      rest = s.slice(m[0].length);
    }
  }
  const example = 'try "Daily for 1 month" or "Weekly, 10 times"';
  if (!freq || freq.n < 1) return { error: 'Repeat task: ' + example };
  rest = rest.replace(/^[\s,;:-]+/, '').trim();
  if (!rest) return { error: 'Repeat task: say how long, ' + example };
  const out = { text: raw, freq: freq };
  let m;
  if ((m = /^(?:for )?(\d+|a|an|one|two|three|four|five|six|seven|eight|nine|ten|twelve) ?(days?|weeks?|months?|years?)$/.exec(rest))) {
    const n = wordNum_(m[1]);
    const u = m[2].charAt(0);
    out.span = u === 'y' ? { unit: 'month', n: n * 12 } : u === 'm' ? { unit: 'month', n: n } : { unit: 'day', n: u === 'w' ? n * 7 : n };
  } else if ((m = /^(?:for )?(\d+) ?(?:times|x|×|occurrences|repeats)$/.exec(rest)) || (m = /^[x×] ?(\d+)$/.exec(rest))) {
    out.count = +m[1];
  } else if ((m = /^(?:until|till|til|to|through|ending|ends|up to) (.+)$/.exec(rest))) {
    out.until = parseDateText_(m[1], todayKey);
    if (!out.until) return { error: 'Repeat task: write the end date like 2027-06-30' };
  } else {
    return { error: 'Repeat task: ' + example };
  }
  if ((out.span && out.span.n < 1) || out.count === 0) return { error: 'Repeat task: ' + example };
  return out;
}

/** "daily", "every 2 weeks" … for messages. */
function freqLabel_(freq) {
  if (freq.unit === 'work') return 'every work day';
  if (freq.unit === 'month') return freq.n === 1 ? 'monthly' : freq.n === 12 ? 'yearly' : 'every ' + freq.n + ' months';
  if (freq.n === 1) return 'daily';
  if (freq.n === 7) return 'weekly';
  if (freq.n % 7 === 0) return 'every ' + (freq.n / 7) + ' weeks';
  return 'every ' + freq.n + ' days';
}

/**
 * The due dates of every occurrence, starting with startKey.
 * work: array of 7 booleans (Sun … Sat) used by "weekdays".
 */
function expandRepeat_(rule, startKey, work, max) {
  max = max || TN.MAX_SERIES;
  let endExcl = null;
  if (rule.span) {
    endExcl = rule.span.unit === 'month' ? addMonths_(startKey, rule.span.n) : addDays_(startKey, rule.span.n);
  }
  if (rule.until && rule.until < startKey) return { error: 'Repeat task: the end date is before the first due date' };
  const anchorDay = parseKey_(startKey).d;
  const dates = [];
  let key = startKey;
  for (let i = 0; i <= max; i++) {
    if (i > 0) {
      if (rule.freq.unit === 'day') key = addDays_(startKey, i * rule.freq.n);
      else if (rule.freq.unit === 'month') key = addMonths_(startKey, i * rule.freq.n, anchorDay);
      else {
        key = addDays_(key, 1);
        let guard = 0;
        while (!work[dowOf_(key)] && guard++ < 7) key = addDays_(key, 1);
      }
    }
    if (endExcl && key >= endExcl) break;
    if (rule.until && key > rule.until) break;
    if (rule.count && dates.length >= rule.count) break;
    dates.push(key);
  }
  if (dates.length > max) return { error: 'Repeat task: that is more than ' + max + ' times; pick a shorter period' };
  return { dates: dates };
}

/**
 * "Mon–Fri", "Sun-Thu", "Mon, Wed, Fri", "Every day" → [Sun … Sat] booleans, or null if unreadable.
 */
function parseWorkDays_(v) {
  const s = cleanText_(v);
  if (!s || /^(every ?day|all( days)?|daily|7 days|any day|everyday)$/.test(s)) return [true, true, true, true, true, true, true];
  const names = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'];
  const out = [false, false, false, false, false, false, false];
  let any = false;
  const parts = s.split(/,|;|&|\/| and /);
  for (let i = 0; i < parts.length; i++) {
    const p = parts[i].trim();
    if (!p) continue;
    const r = /^([a-z]{3})[a-z]*\s*(?:-|to|until|through)\s*([a-z]{3})[a-z]*$/.exec(p);
    if (r) {
      const a = names.indexOf(r[1]);
      const b = names.indexOf(r[2]);
      if (a < 0 || b < 0) return null;
      for (let d = a, guard = 0; guard < 7; d = (d + 1) % 7, guard++) {
        out[d] = true;
        if (d === b) break;
      }
      any = true;
      continue;
    }
    const one = /^([a-z]{3})[a-z]*$/.exec(p);
    if (one && names.indexOf(one[1]) >= 0) {
      out[names.indexOf(one[1])] = true;
      any = true;
      continue;
    }
    return null;
  }
  return any ? out : null;
}
