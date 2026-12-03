/**
 * Dates without time zones are "day keys": "2026-12-05".
 * Turning a day key + time into a moment needs the sheet's time zone: see makeTz_().
 */

const DAY_MS = 86400000;
const DOW_NAMES = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const MONTH_NAMES = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

function pad2_(n) {
  return (n < 10 ? '0' : '') + n;
}

function keyOf_(y, m, d) {
  return y + '-' + pad2_(m) + '-' + pad2_(d);
}

function parseKey_(key) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(key || ''));
  return m ? { y: +m[1], m: +m[2], d: +m[3] } : null;
}

/** Days since 1970-01-01. */
function dayNum_(key) {
  const p = parseKey_(key);
  return Math.round(Date.UTC(p.y, p.m - 1, p.d) / DAY_MS);
}

function keyFromDayNum_(n) {
  const d = new Date(n * DAY_MS);
  return keyOf_(d.getUTCFullYear(), d.getUTCMonth() + 1, d.getUTCDate());
}

function addDays_(key, n) {
  return keyFromDayNum_(dayNum_(key) + n);
}

/** a - b in days. */
function diffDays_(a, b) {
  return dayNum_(a) - dayNum_(b);
}

/** 0 = Sunday … 6 = Saturday. 1970-01-01 was a Thursday. */
function dowOf_(key) {
  return (((dayNum_(key) + 4) % 7) + 7) % 7;
}

/** Adds months, keeping the anchor day where the month allows (Jan 31 → Feb 28 → Mar 31). */
function addMonths_(key, n, anchorDay) {
  const p = parseKey_(key);
  const total = p.y * 12 + (p.m - 1) + n;
  const y = Math.floor(total / 12);
  const m = total - y * 12;
  const daysInMonth = new Date(Date.UTC(y, m + 1, 0)).getUTCDate();
  return keyOf_(y, m + 1, Math.min(anchorDay || p.d, daysInMonth));
}

/** "09:00", "9", "9.30", "9am", "6:30 pm" → minutes after midnight, or null. */
function parseTime_(v) {
  const s = String(v == null ? '' : v).trim().toLowerCase();
  const m = /^(\d{1,2})(?:[:.](\d{2}))?(?::\d{2})?\s*(am|pm)?$/.exec(s);
  if (!m) return null;
  let h = +m[1];
  const mi = m[2] ? +m[2] : 0;
  if (m[3]) {
    if (h < 1 || h > 12) return null;
    h = (h % 12) + (m[3] === 'pm' ? 12 : 0);
  }
  if (h > 23 || mi > 59) return null;
  return h * 60 + mi;
}

function fmtTime_(min) {
  return pad2_(Math.floor(min / 60)) + ':' + pad2_(min % 60);
}

/** "2027-01-31", "31 Jan 2027", "Jan 31 2027", "31 January" (next such date) → day key or null. */
function parseDateText_(text, todayKey) {
  const s = String(text == null ? '' : text).trim().toLowerCase().replace(/,/g, ' ').replace(/\s+/g, ' ');
  let m = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(s);
  if (m) return validKey_(+m[1], +m[2], +m[3]);
  const month = function (word) {
    const i = MONTH_NAMES.map(function (x) { return x.toLowerCase(); }).indexOf(String(word).slice(0, 3));
    return i < 0 ? 0 : i + 1;
  };
  m = /^(\d{1,2})(?:st|nd|rd|th)? ([a-z]+)(?: (\d{4}))?$/.exec(s);
  if (m && month(m[2])) return withYear_(+m[1], month(m[2]), m[3], todayKey);
  m = /^([a-z]+) (\d{1,2})(?:st|nd|rd|th)?(?: (\d{4}))?$/.exec(s);
  if (m && month(m[1])) return withYear_(+m[2], month(m[1]), m[3], todayKey);
  return null;
}

function withYear_(d, mo, year, todayKey) {
  if (year) return validKey_(+year, mo, d);
  const t = parseKey_(todayKey) || { y: new Date().getUTCFullYear() };
  const k = validKey_(t.y, mo, d);
  if (k && todayKey && k < todayKey) return validKey_(t.y + 1, mo, d);
  return k;
}

function validKey_(y, m, d) {
  if (m < 1 || m > 12 || d < 1) return null;
  const dim = new Date(Date.UTC(y, m, 0)).getUTCDate();
  return d > dim ? null : keyOf_(y, m, d);
}

/**
 * Time zone helper built on Utilities.formatDate, cached so a run with many
 * rows stays fast.
 *   tz.parts(ms) → { key: "2026-12-05", min: 540, off: 360 }
 *   tz.ms(key, minutes) → the moment that is `minutes` after local midnight of `key`
 */
function makeTz_(name) {
  const partsCache = {};
  const msCache = {};
  function parts(ms) {
    const minute = Math.floor(ms / 60000);
    if (partsCache[minute]) return partsCache[minute];
    const s = Utilities.formatDate(new Date(minute * 60000), name, "yyyy-MM-dd'T'HH:mm:ssZ");
    const m = /^(\d{4}-\d{2}-\d{2})T(\d{2}):(\d{2}):\d{2}([+-])(\d{2})(\d{2})$/.exec(s);
    if (!m) throw new Error('Unexpected date format from Utilities.formatDate: ' + s);
    const r = { key: m[1], min: +m[2] * 60 + +m[3], off: (m[4] === '-' ? -1 : 1) * (+m[5] * 60 + +m[6]) };
    partsCache[minute] = r;
    return r;
  }
  function ms(key, minutes) {
    const ck = key + '|' + minutes;
    if (msCache[ck] != null) return msCache[ck];
    const p = parseKey_(key);
    const guess = Date.UTC(p.y, p.m - 1, p.d) + minutes * 60000;
    let t = guess - parts(guess).off * 60000;
    t = guess - parts(t).off * 60000; // second pass settles daylight-saving changes
    msCache[ck] = t;
    return t;
  }
  return {
    name: name,
    parts: parts,
    ms: ms,
    key: function (x) { return parts(x).key; },
  };
}
