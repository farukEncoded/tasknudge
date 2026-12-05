/**
 * Builds and repairs the four tabs: headers, dropdowns, checkboxes, colours.
 * Safe to run again at any time: it never deletes your rows.
 */

const COLORS_ = {
  headBg: '#e8f0fe', headFg: '#174ea6', autoBg: '#f8f9fa', autoFg: '#5f6368', text: '#3c4043',
  doneFg: '#9aa0a6', overdueBg: '#fce8e6', overdueFg: '#c5221f', todayBg: '#fef7e0', todayFg: '#b06000',
  greenBg: '#e6f4ea', greenFg: '#137333', blueBg: '#e8f0fe', blueFg: '#1967d2', greyBg: '#f1f3f4', greyFg: '#5f6368',
};

const PROTECT_NOTE_ = 'TaskNudge fills this in';

function buildLayout_(ss) {
  const hadTasks = !!ss.getSheetByName(TN.TAB.TASKS);
  const tasks = ensureSheet_(ss, TN.TAB.TASKS, 0);
  const people = ensureSheet_(ss, TN.TAB.PEOPLE, 1);
  const settings = ensureSheet_(ss, TN.TAB.SETTINGS, 2);
  const activity = ensureSheet_(ss, TN.TAB.ACTIVITY, 3);
  const freshTasks = writeHeaders_(tasks, TASK_COLS);
  writeHeaders_(people, PEOPLE_COLS);
  writeHeaders_(activity, ACTIVITY_COLS);
  ensureSettingsRows_(ss, settings);
  stylePeople_(people);
  styleTasks_(tasks, people);
  styleSettings_(settings, people);
  styleActivity_(activity);
  if (freshTasks) addExamples_(ss, tasks);
  if (!hadTasks) removeEmptyDefaultSheets_(ss);
  SpreadsheetApp.flush(); // without it the sheet can stay on the last new tab
  tasks.activate();
}

function ensureSheet_(ss, name, index) {
  return ss.getSheetByName(name) || ss.insertSheet(name, Math.min(index, ss.getSheets().length));
}

/** Writes the header row on an empty tab (returns true), or adds missing columns. */
function writeHeaders_(sh, cols) {
  if (sh.getLastRow() === 0 && sh.getLastColumn() === 0) {
    sh.getRange(1, 1, 1, cols.length).setValues([cols.map(function (c) { return c.label; })]);
    return true;
  }
  ensureColumns_(sh, cols);
  return false;
}

/** Deletes Sheet1 & co. when they are completely empty (only on first setup). */
function removeEmptyDefaultSheets_(ss) {
  const ours = [TN.TAB.TASKS, TN.TAB.PEOPLE, TN.TAB.SETTINGS, TN.TAB.ACTIVITY];
  ss.getSheets().forEach(function (s) {
    if (ours.indexOf(s.getName()) >= 0) return;
    if (s.getLastRow() === 0 && s.getLastColumn() === 0 && ss.getSheets().length > 1) ss.deleteSheet(s);
  });
}

function colLetter_(n) {
  let s = '';
  while (n > 0) {
    const m = (n - 1) % 26;
    s = String.fromCharCode(65 + m) + s;
    n = Math.floor((n - 1) / 26);
  }
  return s;
}

function dataRows_(sh) {
  return Math.max(sh.getMaxRows() - 1, 1);
}

function styleHeader_(sh, tbl, cols) {
  const width = sh.getLastColumn();
  sh.getRange(1, 1, 1, width)
    .setFontWeight('bold').setBackground(COLORS_.headBg).setFontColor(COLORS_.headFg)
    .setVerticalAlignment('middle').setWrap(true);
  sh.setRowHeight(1, 36);
  sh.setFrozenRows(1);
  cols.forEach(function (c) {
    const i = tbl.col[c.key];
    if (i < 0) return;
    if (c.width) sh.setColumnWidth(i + 1, c.width);
    if (c.note) sh.getRange(1, i + 1).setNote(c.note);
    const body = sh.getRange(2, i + 1, dataRows_(sh), 1);
    body.setVerticalAlignment('top');
    if (c.wrap) body.setWrap(true);
    if (c.auto) body.setFontColor(COLORS_.autoFg).setBackground(COLORS_.autoBg);
    if (c.hidden) sh.hideColumns(i + 1);
  });
}

function protectAuto_(sh, tbl, cols) {
  sh.getProtections(SpreadsheetApp.ProtectionType.RANGE).forEach(function (p) {
    if (p.getDescription() === PROTECT_NOTE_) p.remove();
  });
  cols.forEach(function (c) {
    const i = tbl.col[c.key];
    if (!c.auto || i < 0 || c.key === 'id') return;
    sh.getRange(2, i + 1, dataRows_(sh), 1).protect().setDescription(PROTECT_NOTE_).setWarningOnly(true);
  });
}

function listRule_(items, allowOthers, help) {
  return SpreadsheetApp.newDataValidation().requireValueInList(items, true)
    .setAllowInvalid(allowOthers).setHelpText(help).build();
}

function styleTasks_(sh, people) {
  const tbl = readTable_(sh, TASK_COLS);
  styleHeader_(sh, tbl, TASK_COLS);
  sh.setFrozenColumns(2);
  sh.setTabColor('#1a73e8');
  const n = dataRows_(sh);
  const col = function (k) { return tbl.col[k] + 1; };
  const body = function (k) { return sh.getRange(2, col(k), n, 1); };
  const ptbl = readTable_(people, PEOPLE_COLS);
  const peopleRange = people.getRange(2, ptbl.col.name + 1, dataRows_(people), 1);

  body('person').setDataValidation(SpreadsheetApp.newDataValidation().requireValueInRange(peopleRange, true)
    .setAllowInvalid(true).setHelpText('Pick a person from the People tab.').build());
  body('due').setDataValidation(SpreadsheetApp.newDataValidation().requireDate().setAllowInvalid(false)
    .setHelpText('Enter a date. Double-click for a calendar.').build()).setNumberFormat('ddd d mmm yyyy');
  body('status').setDataValidation(listRule_(TN.STATUS, false, 'Not started, In progress, Blocked or Done.'));
  body('remind').setDataValidation(SpreadsheetApp.newDataValidation().requireCheckbox().build())
    .setHorizontalAlignment('center');
  body('how').setDataValidation(listRule_(TN.HOW_OPTIONS, true, 'Pick one, or type your own, e.g. "every 3 days" or "every 2 hours".'));
  body('repeat').setDataValidation(listRule_(TN.REPEAT_OPTIONS, true, 'Pick one, or type your own, e.g. "Weekly, 8 times" or "Monthly until 2027-06-30".'));
  body('next').setNumberFormat('@');
  body('last').setNumberFormat('@');
  body('id').setNumberFormat('@');

  // Colours: status chips first (they win), then done rows, then due dates.
  const L = function (k) { return colLetter_(col(k)); };
  const all = sh.getRange(2, 1, n, sh.getLastColumn());
  const statusCell = body('status');
  const rules = [];
  const chip = function (text, bg, fg) {
    rules.push(SpreadsheetApp.newConditionalFormatRule().whenTextEqualTo(text)
      .setBackground(bg).setFontColor(fg).setRanges([statusCell]).build());
  };
  chip('Done', COLORS_.greenBg, COLORS_.greenFg);
  chip('In progress', COLORS_.blueBg, COLORS_.blueFg);
  chip('Blocked', COLORS_.todayBg, COLORS_.todayFg);
  chip('Not started', COLORS_.greyBg, COLORS_.greyFg);
  const S = '$' + L('status') + '2';
  const D = '$' + L('due') + '2';
  rules.push(SpreadsheetApp.newConditionalFormatRule().whenFormulaSatisfied('=' + S + '="Done"')
    .setFontColor(COLORS_.doneFg).setStrikethrough(true).setRanges([body('task')]).build());
  rules.push(SpreadsheetApp.newConditionalFormatRule().whenFormulaSatisfied('=' + S + '="Done"')
    .setFontColor(COLORS_.doneFg).setRanges([all]).build());
  rules.push(SpreadsheetApp.newConditionalFormatRule()
    .whenFormulaSatisfied('=AND(ISNUMBER(' + D + '),' + D + '<TODAY(),' + S + '<>"Done")')
    .setBackground(COLORS_.overdueBg).setFontColor(COLORS_.overdueFg).setRanges([body('due')]).build());
  rules.push(SpreadsheetApp.newConditionalFormatRule()
    .whenFormulaSatisfied('=AND(ISNUMBER(' + D + '),' + D + '=TODAY(),' + S + '<>"Done")')
    .setBackground(COLORS_.todayBg).setFontColor(COLORS_.todayFg).setRanges([body('due')]).build());
  rules.push(SpreadsheetApp.newConditionalFormatRule().whenTextStartsWith('⚠️')
    .setFontColor(COLORS_.overdueFg).setRanges([body('next')]).build());
  rules.push(SpreadsheetApp.newConditionalFormatRule().whenTextStartsWith('⏳')
    .setFontColor(COLORS_.todayFg).setRanges([body('next')]).build());
  rules.push(SpreadsheetApp.newConditionalFormatRule().whenTextStartsWith('✗')
    .setFontColor(COLORS_.overdueFg).setRanges([body('last')]).build());
  sh.setConditionalFormatRules(rules);
  protectAuto_(sh, tbl, TASK_COLS);
  if (!sh.getFilter()) sh.getRange(1, 1, sh.getMaxRows(), sh.getLastColumn()).createFilter();
}

function stylePeople_(sh) {
  const tbl = readTable_(sh, PEOPLE_COLS);
  styleHeader_(sh, tbl, PEOPLE_COLS);
  sh.setTabColor('#188038');
  const n = dataRows_(sh);
  const tg = sh.getRange(2, tbl.col.tg + 1, n, 1);
  sh.setConditionalFormatRules([
    SpreadsheetApp.newConditionalFormatRule().whenTextStartsWith('✅').setFontColor(COLORS_.greenFg).setRanges([tg]).build(),
    SpreadsheetApp.newConditionalFormatRule().whenTextStartsWith('⏳').setFontColor(COLORS_.todayFg).setRanges([tg]).build(),
    SpreadsheetApp.newConditionalFormatRule().whenTextStartsWith('⚠️').setFontColor(COLORS_.overdueFg).setRanges([tg]).build(),
  ]);
  protectAuto_(sh, tbl, PEOPLE_COLS);
}

function ensureSettingsRows_(ss, sh) {
  if (sh.getLastRow() === 0) {
    sh.getRange(1, 1, 1, 3).setValues([['Setting', 'Value', 'What it does']]);
  }
  const have = {};
  sh.getRange(1, 1, Math.max(sh.getLastRow(), 1), 1).getDisplayValues().forEach(function (r) {
    const k = settingKeyByLabel_(r[0]);
    if (k) have[k] = true;
  });
  const missing = SETTINGS_ROWS.filter(function (r) { return !have[r.key]; });
  if (missing.length) {
    const start = settingsTableEnd_(sh) + 1;
    sh.insertRowsAfter(start - 1, missing.length);
    missing.forEach(function (r, i) {
      // Text format keeps "09:00" as typed instead of turning it into a time value.
      if (!r.checkbox) sh.getRange(start + i, 2).setNumberFormat('@');
    });
    sh.getRange(start, 1, missing.length, 3).setValues(missing.map(function (r) {
      return [r.label, r.checkbox ? false : r.def, r.help];
    }));
  }
  writeSetting_(ss, 'tz', ss.getSpreadsheetTimeZone());
}

/** Last row of the settings table (rows that have a known label). */
function settingsTableEnd_(sh) {
  const labels = sh.getRange(1, 1, Math.max(sh.getLastRow(), 1), 1).getDisplayValues();
  let end = 1;
  labels.forEach(function (r, i) { if (settingKeyByLabel_(r[0])) end = i + 1; });
  return end;
}

function styleSettings_(sh, people) {
  sh.setTabColor('#5f6368');
  const last = settingsTableEnd_(sh);
  sh.getRange(1, 1, 1, 3).setFontWeight('bold').setBackground(COLORS_.headBg).setFontColor(COLORS_.headFg);
  sh.setFrozenRows(1);
  sh.setColumnWidth(1, 260);
  sh.setColumnWidth(2, 170);
  sh.setColumnWidth(3, 520);
  sh.getRange(2, 1, last - 1, 3).setFontWeight('normal').setBackground(null).setFontColor(COLORS_.text)
    .setVerticalAlignment('middle');
  sh.getRange(2, 1, last - 1, 1).setFontWeight('bold');
  sh.getRange(2, 3, last - 1, 1).setFontColor(COLORS_.autoFg).setWrap(true);
  const ptbl = readTable_(people, PEOPLE_COLS);
  const labels = sh.getRange(1, 1, last, 1).getDisplayValues();
  labels.forEach(function (r, i) {
    const def = settingRowByKey_(settingKeyByLabel_(r[0]));
    if (!def) return;
    const cell = sh.getRange(i + 1, 2);
    if (def.readOnly) {
      cell.setFontColor(COLORS_.autoFg).setBackground(COLORS_.autoBg).clearDataValidations();
    } else if (def.checkbox) {
      cell.setDataValidation(SpreadsheetApp.newDataValidation().requireCheckbox().build());
    } else if (def.people) {
      cell.setDataValidation(SpreadsheetApp.newDataValidation()
        .requireValueInRange(people.getRange(2, ptbl.col.name + 1, dataRows_(people), 1), true)
        .setAllowInvalid(true).setHelpText('Pick a connected person, or leave empty.').build());
    } else if (def.list) {
      const items = Array.isArray(def.list) ? def.list : TN[def.list];
      cell.setNumberFormat('@').setDataValidation(listRule_(items, true, def.help));
    }
  });
  // Short guide under the table.
  const g = last + 2;
  const guide = [
    ['How to use TaskNudge'],
    ['1. Menu 🔔 TaskNudge → Setup & status: connect your Telegram bot (one time).'],
    ['2. People tab: add each person, send them their invite link, they press Start in Telegram.'],
    ['3. Tasks tab: write the task, pick the person and due date, tick 🔔 Remind.'],
    ['4. People tap ✅ Done in Telegram, or you set Status to Done. Reminders stop.'],
    [TN.HELP_URL ? 'Full guide: ' + TN.HELP_URL : 'Version ' + TN.VERSION + ' · MIT License'],
  ];
  sh.getRange(g, 1, guide.length, 1).setValues(guide).setFontColor(COLORS_.autoFg).setFontWeight('normal');
  sh.getRange(g, 1).setFontWeight('bold').setFontColor(COLORS_.text);
}

function styleActivity_(sh) {
  const tbl = readTable_(sh, ACTIVITY_COLS);
  styleHeader_(sh, tbl, ACTIVITY_COLS);
  sh.setTabColor('#9aa0a6');
  sh.getRange(1, 1).setNote('Newest first. TaskNudge keeps the last ' + TN.ACTIVITY_KEEP + ' rows.');
}

function addExamples_(ss, sh) {
  const tbl = readTable_(sh, TASK_COLS);
  const tz = makeTz_(ss.getSpreadsheetTimeZone() || 'Etc/UTC');
  const today = tz.key(Date.now());
  const width = sh.getLastColumn();
  const row = function (id, task, dueKey, notes, repeat) {
    const v = [];
    for (let i = 0; i < width; i++) v.push('');
    v[tbl.col.id] = id;
    v[tbl.col.task] = task;
    v[tbl.col.due] = new Date(tz.ms(dueKey, 0));
    v[tbl.col.status] = 'Not started';
    v[tbl.col.notes] = notes;
    v[tbl.col.repeat] = repeat;
    v[tbl.col.remind] = false;
    v[tbl.col.how] = 'Smart';
    return v;
  };
  sh.getRange(2, 1, 2, width).setValues([
    row('T-001', 'Send the monthly report to the client', addDays_(today, 3),
      'Example: pick a person, then tick 🔔 Remind', ''),
    row('T-002', 'Water the office plants', addDays_(today, 1),
      'Example of a repeating task: ticking 🔔 creates one row per day', 'Daily for 1 month'),
  ]);
}
