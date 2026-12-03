/**
 * Reading and writing the tabs, settings, script properties and triggers.
 */

/**
 * Reads a whole tab. Columns are matched by header text (row 1).
 * @return {{sh, col: Object<string, number>, width: number, rows: Array<{row: number, v: Array}>}}
 *   col[key] is a 0-based column index or -1 when the column is missing.
 */
function readTable_(sh, cols) {
  const lastRow = sh.getLastRow();
  const lastCol = Math.max(sh.getLastColumn(), 1);
  const values = lastRow ? sh.getRange(1, 1, lastRow, lastCol).getValues() : [[]];
  const header = values[0].map(normKey_);
  const col = {};
  cols.forEach(function (c) { col[c.key] = header.indexOf(normKey_(c.label)); });
  const rows = [];
  for (let i = 1; i < values.length; i++) rows.push({ row: i + 1, v: values[i] });
  return { sh: sh, col: col, width: lastCol, rows: rows };
}

function cell_(tbl, r, key) {
  const i = tbl.col[key];
  return i >= 0 ? r.v[i] : '';
}

function setCell_(tbl, r, key, value) {
  const i = tbl.col[key];
  if (i < 0) return;
  tbl.sh.getRange(r.row, i + 1).setValue(value);
  r.v[i] = value;
}

/** Adds any missing columns at the right end. Returns true if something was added. */
function ensureColumns_(sh, cols) {
  const lastCol = sh.getLastColumn();
  const header = lastCol ? sh.getRange(1, 1, 1, lastCol).getValues()[0].map(normKey_) : [];
  const missing = cols.filter(function (c) { return header.indexOf(normKey_(c.label)) < 0; });
  if (!missing.length) return false;
  const start = lastCol + 1;
  if (sh.getMaxColumns() < lastCol + missing.length) sh.insertColumnsAfter(sh.getMaxColumns(), lastCol + missing.length - sh.getMaxColumns());
  sh.getRange(1, start, 1, missing.length).setValues([missing.map(function (c) { return c.label; })]);
  return true;
}

function parseState_(v) {
  const s = String(v == null ? '' : v).trim();
  if (s.charAt(0) !== '{') return null;
  try {
    const o = JSON.parse(s);
    return o && typeof o === 'object' ? o : null;
  } catch (e) {
    return null;
  }
}

function newState_(id) {
  return { id: id, a: 0, q: 0, p: '', d: '', n: 0, ls: 0, sz: 0, rt: 0, f: 0 };
}

/* ---------- Settings ---------- */

function settingRowByKey_(key) {
  for (let i = 0; i < SETTINGS_ROWS.length; i++) if (SETTINGS_ROWS[i].key === key) return SETTINGS_ROWS[i];
  return null;
}

function settingKeyByLabel_(label) {
  const n = normKey_(label);
  for (let i = 0; i < SETTINGS_ROWS.length; i++) if (normKey_(SETTINGS_ROWS[i].label) === n) return SETTINGS_ROWS[i].key;
  return '';
}

function readSettings_(ss) {
  const raw = {};
  SETTINGS_ROWS.forEach(function (r) { raw[r.key] = r.def; });
  const sh = ss.getSheetByName(TN.TAB.SETTINGS);
  if (sh && sh.getLastRow() >= 2) {
    sh.getRange(1, 1, sh.getLastRow(), 2).getDisplayValues().forEach(function (row) {
      const k = settingKeyByLabel_(row[0]);
      if (k) raw[k] = row[1];
    });
  }
  const sendMin = parseTime_(raw.sendAt);
  const stopMin = parseTime_(raw.stopAt);
  const work = parseWorkDays_(raw.workDays);
  return {
    raw: raw,
    sendMin: sendMin == null ? 9 * 60 : sendMin,
    stopMin: stopMin == null ? 18 * 60 : stopMin,
    work: work || parseWorkDays_('Mon-Fri'),
    problems: [
      sendMin == null ? '"Send reminders at" is not a time; using 09:00' : '',
      stopMin == null ? '"Hourly reminders stop at" is not a time; using 18:00' : '',
      work ? '' : '"Work days" is unclear; using Mon–Fri',
    ].filter(String),
    overdueDays: clampInt_(raw.overdueDays, 0, 365, 14),
    alertsTo: str_(raw.alertsTo),
    every: nearestMinutes_(raw.every),
    paused: String(raw.paused).toUpperCase() === 'TRUE',
  };
}

function writeSetting_(ss, key, value) {
  const sh = ss.getSheetByName(TN.TAB.SETTINGS);
  if (!sh) return false;
  const labels = sh.getRange(1, 1, Math.max(sh.getLastRow(), 1), 1).getDisplayValues();
  for (let i = 0; i < labels.length; i++) {
    if (settingKeyByLabel_(labels[i][0]) === key) {
      sh.getRange(i + 1, 2).setValue(value);
      props_().deleteProperty(TN.PROP.WAKE); // the next timer run reads the sheet with the new setting
      return true;
    }
  }
  return false;
}

function clampInt_(v, lo, hi, def) {
  const n = parseInt(v, 10);
  if (isNaN(n)) return def;
  return Math.max(lo, Math.min(hi, n));
}

function nearestMinutes_(v) {
  const n = parseInt(v, 10);
  if (isNaN(n)) return 1;
  let best = TN.TRIGGER_MINUTES[0];
  TN.TRIGGER_MINUTES.forEach(function (m) { if (Math.abs(m - n) < Math.abs(best - n)) best = m; });
  return best;
}

/* ---------- Script properties (bot token, offsets) ---------- */

function props_() {
  return PropertiesService.getScriptProperties();
}

/**
 * The saved bot connection. If this script runs in a copy of the original
 * spreadsheet, the copy forgets the bot: two sheets must never share one bot.
 */
function loadConf_(ss) {
  const p = props_();
  const all = p.getProperties();
  const P = TN.PROP;
  const conf = {
    token: all[P.TOKEN] || '',
    bot: all[P.BOT] || '',
    sheetId: all[P.SHEET] || '',
    offset: Number(all[P.OFFSET] || 0),
    alertsSince: Number(all[P.ALERTS_SINCE] || 0),
    lastTick: Number(all[P.LAST_TICK] || 0),
    lastError: all[P.LAST_ERROR] || '',
    copy: all[P.COPY] === '1',
  };
  if (conf.token && conf.sheetId && conf.sheetId !== ss.getId()) {
    [P.TOKEN, P.BOT, P.SHEET, P.OFFSET, P.ALERTS_SINCE, P.LAST_TICK, P.LAST_ERROR].forEach(function (k) { p.deleteProperty(k); });
    p.setProperty(P.COPY, '1');
    return { token: '', bot: '', sheetId: '', offset: 0, alertsSince: 0, lastTick: 0, lastError: '', copy: true };
  }
  return conf;
}

function recordError_(ctxOrNull, message) {
  try {
    const stamp = ctxOrNull && ctxOrNull.tz ? fmtStamp_(ctxOrNull.tz, ctxOrNull.now) : new Date().toISOString();
    props_().setProperty(TN.PROP.LAST_ERROR, stamp + ' · ' + clip_(message, 300));
  } catch (e) {
    // nothing else we can do
  }
  console.error(message);
}

function clearError_() {
  props_().deleteProperty(TN.PROP.LAST_ERROR);
}

/* ---------- Triggers ---------- */

function ourTriggers_() {
  return ScriptApp.getProjectTriggers().filter(function (t) {
    const f = t.getHandlerFunction();
    return f === 'tick' || f === 'handleEdit';
  });
}

/** Re-creates the edit trigger and the timer (as the user running this). */
function installTriggers_(minutes, timerOnly) {
  ourTriggers_().forEach(function (t) {
    if (!timerOnly || t.getHandlerFunction() === 'tick') ScriptApp.deleteTrigger(t);
  });
  if (!timerOnly) ScriptApp.newTrigger('handleEdit').forSpreadsheet(SpreadsheetApp.getActive()).onEdit().create();
  ScriptApp.newTrigger('tick').timeBased().everyMinutes(nearestMinutes_(minutes)).create();
}

function removeTriggers_() {
  ourTriggers_().forEach(function (t) { ScriptApp.deleteTrigger(t); });
}

function triggerState_() {
  const t = ourTriggers_();
  return {
    edit: t.some(function (x) { return x.getHandlerFunction() === 'handleEdit'; }),
    tick: t.some(function (x) { return x.getHandlerFunction() === 'tick'; }),
  };
}

/** A short random code for invite links (letters and digits only). */
function newCode_() {
  return Utilities.getUuid().replace(/-/g, '').slice(0, 14);
}
