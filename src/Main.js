/**
 * Entry points: the menu, the two triggers, and the functions the sidebar calls.
 */

/* ---------- Menu ---------- */

function onOpen() {
  SpreadsheetApp.getUi().createMenu(TN.MENU)
    .addItem('Setup & status', 'tnMenuSetup')
    .addSeparator()
    .addItem('Send reminder now (selected rows)', 'tnMenuSendNow')
    .addItem('Create repeat rows (selected task)', 'tnMenuCreateRepeats')
    .addItem('Delete repeat rows (selected task)', 'tnMenuDeleteRepeats')
    .addItem('New invite link (selected person)', 'tnMenuNewInvite')
    .addSeparator()
    .addItem('Repair sheet layout', 'tnMenuRepair')
    .addToUi();
  try {
    const ss = SpreadsheetApp.getActive();
    if (!ss.getSheetByName(TN.TAB.TASKS) || !props_().getProperty(TN.PROP.TOKEN)) {
      ss.toast('Open the menu 🔔 TaskNudge → Setup & status to connect Telegram.', 'TaskNudge', 15);
    }
  } catch (e) {
    // Simple triggers may not read properties before the first authorization.
  }
}

function tnMenuSetup() {
  const ss = SpreadsheetApp.getActive();
  if (!ss.getSheetByName(TN.TAB.TASKS)) withLock_(function () { buildLayout_(ss); });
  SpreadsheetApp.getUi().showSidebar(HtmlService.createHtmlOutputFromFile('Sidebar').setTitle('TaskNudge'));
}

function tnMenuRepair() {
  withLock_(function () {
    buildLayout_(SpreadsheetApp.getActive());
    runEngine_({});
  });
  toast_('Sheet layout repaired. Your rows were not changed.');
}

function tnMenuSendNow() {
  const rows = selectedRows_(TN.TAB.TASKS);
  if (!rows) return;
  const ctx = withLock_(function () { return runEngine_({ sendRows: rows }); });
  const res = ctx.results;
  const lines = [];
  if (res.sent.length) lines.push('Sent: ' + res.sent.join(', '));
  if (res.skipped.length) lines.push('Not sent:\n' + res.skipped.join('\n'));
  if (!lines.length) lines.push('Nothing to send in the selected rows.');
  SpreadsheetApp.getUi().alert('Send reminder now', lines.join('\n\n'), SpreadsheetApp.getUi().ButtonSet.OK);
}

function tnMenuCreateRepeats() {
  const rows = selectedRows_(TN.TAB.TASKS);
  if (!rows) return;
  const ctx = withLock_(function () { return runEngine_({ seriesRow: rows[0] }); });
  const ids = Object.keys(ctx.seriesErrors);
  if (ctx.results.created) toast_('Created ' + ctx.results.created + ' repeat rows.');
  else if (ids.length) toast_(ctx.seriesErrors[ids[0]]);
  else toast_('Nothing to create. Fill in "Repeat task" (e.g. Daily for 1 month) and a Due date first.');
}

function tnMenuDeleteRepeats() {
  const ui = SpreadsheetApp.getUi();
  const rows = selectedRows_(TN.TAB.TASKS);
  if (!rows) return;
  const ss = SpreadsheetApp.getActive();
  const sh = ss.getSheetByName(TN.TAB.TASKS);
  const tbl = readTable_(sh, TASK_COLS);
  const picked = tbl.rows.filter(function (r) { return r.row === rows[0]; })[0];
  const st = picked && parseState_(cell_(tbl, picked, 'state'));
  const base = st && st.s ? st.s.b : picked ? str_(cell_(tbl, picked, 'id')) : '';
  const extra = tbl.rows.filter(function (r) {
    const s = parseState_(cell_(tbl, r, 'state'));
    return s && s.s && s.s.b === base && s.s.i > 1;
  });
  if (!base || !extra.length) {
    toast_('The selected task has no repeat rows.');
    return;
  }
  const answer = ui.alert('Delete repeat rows',
    'Delete the ' + extra.length + ' repeat rows of ' + base + '? The first row (' + base + ') stays.', ui.ButtonSet.YES_NO);
  if (answer !== ui.Button.YES) return;
  withLock_(function () {
    const fresh = readTable_(sh, TASK_COLS);
    const del = fresh.rows.filter(function (r) {
      const s = parseState_(cell_(fresh, r, 'state'));
      return s && s.s && s.s.b === base && s.s.i > 1;
    }).map(function (r) { return r.row; }).sort(function (a, b) { return b - a; });
    // Delete runs of neighbouring rows in one call each (bottom-up keeps row numbers valid).
    for (let i = 0; i < del.length;) {
      let j = i;
      while (j + 1 < del.length && del[j + 1] === del[j] - 1) j++;
      sh.deleteRows(del[j], j - i + 1);
      i = j + 1;
    }
    const again = readTable_(sh, TASK_COLS);
    again.rows.forEach(function (r) {
      if (str_(cell_(again, r, 'id')) !== base) return;
      const s = parseState_(cell_(again, r, 'state'));
      if (s) {
        delete s.s;
        setCell_(again, r, 'state', JSON.stringify(s));
      }
      setCell_(again, r, 'repeat', str_(cell_(again, r, 'repeat')).replace(/\s*✓.*$/, ''));
      setCell_(again, r, 'remind', false);
    });
    const ctx = makeCtx_(ss);
    ctx.log.push([base, '', 'Deleted ' + del.length + ' repeat rows']);
    flushLog_(ctx);
  });
  toast_('Deleted the repeat rows. 🔔 Remind is off for ' + base + ' so nothing is re-created.');
}

function tnMenuNewInvite() {
  const rows = selectedRows_(TN.TAB.PEOPLE);
  if (!rows) return;
  const names = withLock_(function () {
    const sh = SpreadsheetApp.getActive().getSheetByName(TN.TAB.PEOPLE);
    const tbl = readTable_(sh, PEOPLE_COLS);
    const done = [];
    tbl.rows.forEach(function (r) {
      if (rows.indexOf(r.row) < 0 || !str_(cell_(tbl, r, 'name'))) return;
      setCell_(tbl, r, 'code', newCode_());
      setCell_(tbl, r, 'chat', '');
      setCell_(tbl, r, 'tg', '⏳ New link made: send it to them again');
      done.push(str_(cell_(tbl, r, 'name')));
    });
    runEngine_({});
    return done;
  });
  toast_(names.length ? 'New invite link for ' + names.join(', ') + '. The old link no longer works.' : 'Select a person on the People tab first.');
}

/** Row numbers of the current selection on the given tab, or null (with a message). */
function selectedRows_(tabName) {
  const range = SpreadsheetApp.getActiveRange();
  if (!range || range.getSheet().getName() !== tabName) {
    toast_('First click a row on the ' + tabName + ' tab.');
    return null;
  }
  const rows = [];
  for (let i = 0; i < range.getNumRows(); i++) {
    const n = range.getRow() + i;
    if (n > 1) rows.push(n);
  }
  if (!rows.length) {
    toast_('Select a row below the header.');
    return null;
  }
  return rows;
}

function toast_(msg) {
  SpreadsheetApp.getActive().toast(msg, 'TaskNudge', 8);
}

function withLock_(fn) {
  const lock = LockService.getScriptLock();
  lock.waitLock(30000);
  try {
    return fn();
  } finally {
    lock.releaseLock();
  }
}

/* ---------- Triggers (installed by Setup) ---------- */

/** Runs on every edit (installable trigger, so it may send Telegram messages). */
function handleEdit(e) {
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(25000)) {
    props_().deleteProperty(TN.PROP.WAKE); // the next timer run picks the change up
    return;
  }
  try {
    const sheet = e && e.range ? e.range.getSheet() : null;
    const name = sheet ? sheet.getName() : '';
    if (name === TN.TAB.SETTINGS) settingsEdited_(e.range);
    if (name === TN.TAB.TASKS || name === TN.TAB.PEOPLE || name === TN.TAB.SETTINGS) runEngine_({});
  } catch (err) {
    recordError_(null, 'Edit: ' + (err && err.stack ? err.stack : err));
  } finally {
    lock.releaseLock();
  }
}

/** Runs every few minutes: reads Telegram, sends what is due. */
function tick() {
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(5000)) return;
  try {
    const p = props_();
    const now = Date.now();
    const peek = peekTelegram_(p, now);
    if (peek.quiet) {
      p.setProperty(TN.PROP.LAST_TICK, String(now));
      return;
    }
    const ctx = runEngine_({ poll: true, updates: peek.updates });
    p.setProperty(TN.PROP.LAST_TICK, String(ctx.now));
  } catch (err) {
    recordError_(null, 'Timer: ' + (err && err.stack ? err.stack : err));
  } finally {
    lock.releaseLock();
  }
}

/**
 * The timer's fast path. Free Google accounts get 90 minutes of timer time a day, so a run
 * that has nothing to do must be quick: until TN_WAKE (the earliest moment anything can be
 * due, saved by the last full run) it only asks Telegram for news and skips the sheet.
 * @return {{quiet: boolean, updates: (Object|undefined)}}
 */
function peekTelegram_(p, now) {
  const all = p.getProperties();
  const wake = Number(all[TN.PROP.WAKE] || 0);
  const token = all[TN.PROP.TOKEN];
  if (!token || !wake || now >= wake) return { quiet: false };
  const r = getUpdates_(token, Number(all[TN.PROP.OFFSET] || 0));
  if (r.ok && r.result && r.result.length) return { quiet: false, updates: r };
  return { quiet: true }; // nothing new (Telegram errors are reported by the next full run)
}

function settingsEdited_(range) {
  const labels = range.getSheet().getRange(range.getRow(), 1, range.getNumRows(), 1).getDisplayValues();
  labels.forEach(function (r) {
    const key = settingKeyByLabel_(r[0]);
    if (key === 'every' && triggerState_().tick) installTriggers_(readSettings_(SpreadsheetApp.getActive()).every, true);
    if (key === 'alertsTo') props_().setProperty(TN.PROP.ALERTS_SINCE, String(Date.now()));
  });
}

/* ---------- Sidebar API (called with google.script.run) ---------- */

function tnGetStatus() {
  const ss = SpreadsheetApp.getActive();
  const conf = loadConf_(ss);
  const settings = readSettings_(ss);
  const tz = makeTz_(ss.getSpreadsheetTimeZone() || 'Etc/UTC');
  const now = Date.now();
  const people = [];
  const pSheet = ss.getSheetByName(TN.TAB.PEOPLE);
  if (pSheet) {
    const tbl = readTable_(pSheet, PEOPLE_COLS);
    tbl.rows.forEach(function (r) {
      const name = str_(cell_(tbl, r, 'name'));
      if (!name) return;
      people.push({
        name: name,
        connected: !!str_(cell_(tbl, r, 'chat')),
        status: str_(cell_(tbl, r, 'tg')),
        link: conf.bot && str_(cell_(tbl, r, 'code')) ? 'https://t.me/' + conf.bot + '?start=' + str_(cell_(tbl, r, 'code')) : '',
      });
    });
  }
  let active = 0;
  const tSheet = ss.getSheetByName(TN.TAB.TASKS);
  if (tSheet) {
    const t = readTable_(tSheet, TASK_COLS);
    t.rows.forEach(function (r) {
      if (str_(cell_(t, r, 'task')) && cell_(t, r, 'remind') === true && !/^done$/i.test(str_(cell_(t, r, 'status')))) active++;
    });
  }
  const trig = triggerState_();
  const agoMin = conf.lastTick ? Math.round((now - conf.lastTick) / 60000) : null;
  // Triggers belong to whoever connected the bot; others see that it runs from the last check time.
  const ticking = trig.tick || (agoMin != null && agoMin <= settings.every * 2 + 5);
  return {
    name: TN.NAME,
    version: TN.VERSION,
    helpUrl: TN.HELP_URL,
    sheetName: ss.getName(),
    layout: !!tSheet,
    copy: conf.copy && !conf.token,
    bot: conf.bot,
    connected: !!conf.token,
    running: !!conf.token && ticking,
    triggers: trig,
    people: people,
    activeTasks: active,
    settings: {
      sendAt: fmtTime_(settings.sendMin),
      workDays: settings.raw.workDays,
      every: settings.every,
      paused: settings.paused,
      alertsTo: settings.alertsTo,
      timeZone: tz.name,
      problems: settings.problems,
    },
    options: { times: TN.TIME_OPTIONS, workDays: TN.WORKDAY_OPTIONS },
    lastTick: conf.lastTick ? fmtWhen_(tz, conf.lastTick, tz.key(now)) : '',
    lastTickAgoMin: agoMin,
    lastError: conf.lastError,
  };
}

function tnConnectBot(token) {
  token = str_(token);
  if (!/^\d{5,}:[A-Za-z0-9_-]{30,}$/.test(token)) {
    throw new Error('That does not look like a bot token. It looks like 123456789:AAH4… (copy the whole line BotFather sent).');
  }
  const me = tg_(token, 'getMe', {});
  if (!me.ok) {
    throw new Error(me.http === 401 ? 'Telegram did not accept this token. Copy it again from BotFather.' : 'Could not reach Telegram: ' + tgShortError_(me));
  }
  const username = me.result.username;
  const ss = SpreadsheetApp.getActive();
  const p = props_();
  const prevBot = (p.getProperty(TN.PROP.BOT) || str_(readSettings_(ss).raw.bot)).replace(/^@/, '');
  const sameBot = prevBot.toLowerCase() === username.toLowerCase() && p.getProperty(TN.PROP.COPY) !== '1';
  // Polling needs the webhook off. A new bot starts clean; the same bot keeps its unread updates.
  tg_(token, 'deleteWebhook', { drop_pending_updates: !sameBot });
  tg_(token, 'setMyCommands', { commands: [
    { command: 'tasks', description: 'My open tasks' },
    { command: 'help', description: 'How this bot works' },
  ] });
  withLock_(function () {
    if (!ss.getSheetByName(TN.TAB.TASKS)) buildLayout_(ss);
    if (!sameBot) resetConnections_(ss);
    const values = {};
    values[TN.PROP.TOKEN] = token;
    values[TN.PROP.BOT] = username;
    values[TN.PROP.SHEET] = ss.getId();
    values[TN.PROP.ALERTS_SINCE] = p.getProperty(TN.PROP.ALERTS_SINCE) || String(Date.now());
    if (!sameBot) values[TN.PROP.OFFSET] = '0';
    p.setProperties(values);
    p.deleteProperty(TN.PROP.COPY);
    clearError_();
    writeSetting_(ss, 'bot', '@' + username);
    writeSetting_(ss, 'tz', ss.getSpreadsheetTimeZone());
    installTriggers_(readSettings_(ss).every, false);
    runEngine_({});
  });
  return tnGetStatus();
}

/** A different bot (or a copied sheet) cannot reach people who started the old bot. */
function resetConnections_(ss) {
  const sh = ss.getSheetByName(TN.TAB.PEOPLE);
  if (!sh) return;
  const tbl = readTable_(sh, PEOPLE_COLS);
  tbl.rows.forEach(function (r) {
    if (!str_(cell_(tbl, r, 'name'))) return;
    setCell_(tbl, r, 'code', newCode_());
    setCell_(tbl, r, 'chat', '');
    setCell_(tbl, r, 'tg', '');
  });
}

function tnDisconnectBot() {
  withLock_(function () {
    removeTriggers_();
    const p = props_();
    [TN.PROP.TOKEN, TN.PROP.OFFSET, TN.PROP.LAST_TICK, TN.PROP.LAST_ERROR, TN.PROP.WAKE].forEach(function (k) { p.deleteProperty(k); });
    writeSetting_(SpreadsheetApp.getActive(), 'bot', 'Not connected');
  });
  return tnGetStatus();
}

function tnSaveBasics(values) {
  const ss = SpreadsheetApp.getActive();
  values = values || {};
  if (values.sendAt != null) {
    if (parseTime_(values.sendAt) == null) throw new Error('Pick a time like 09:00.');
    writeSetting_(ss, 'sendAt', fmtTime_(parseTime_(values.sendAt)));
  }
  if (values.workDays != null) {
    if (!parseWorkDays_(values.workDays)) throw new Error('Work days: use e.g. Mon–Fri or Sun–Thu.');
    writeSetting_(ss, 'workDays', values.workDays);
  }
  if (values.alertsTo != null) {
    writeSetting_(ss, 'alertsTo', values.alertsTo);
    props_().setProperty(TN.PROP.ALERTS_SINCE, String(Date.now()));
  }
  withLock_(function () { runEngine_({}); });
  return tnGetStatus();
}

function tnSetPaused(paused) {
  writeSetting_(SpreadsheetApp.getActive(), 'paused', !!paused);
  withLock_(function () { runEngine_({}); });
  return tnGetStatus();
}

function tnSendTest(name) {
  const ss = SpreadsheetApp.getActive();
  const conf = loadConf_(ss);
  if (!conf.token) throw new Error('Connect the bot first.');
  const sh = ss.getSheetByName(TN.TAB.PEOPLE);
  const tbl = readTable_(sh, PEOPLE_COLS);
  const r = tbl.rows.filter(function (x) { return normName_(cell_(tbl, x, 'name')) === normName_(name); })[0];
  const chat = r ? str_(cell_(tbl, r, 'chat')) : '';
  if (!chat) throw new Error(name + ' has not connected yet: send them their invite link.');
  const res = tgSend_(conf.token, chat, testText_(ss.getName()));
  if (!res.ok) throw new Error('Telegram: ' + tgShortError_(res));
  return 'Test sent to ' + name + '.';
}

/** Runs one check right now (same as the timer). */
function tnCheckNow() {
  const before = tnGetStatus();
  if (before.connected && !before.running) {
    // Nobody's timer has run for a while: start one (as the person clicking).
    withLock_(function () { installTriggers_(readSettings_(SpreadsheetApp.getActive()).every); });
  }
  props_().deleteProperty(TN.PROP.WAKE); // a full check, not the quick one
  tick();
  return tnGetStatus();
}

function tnOpenTab(name) {
  const sh = SpreadsheetApp.getActive().getSheetByName(name);
  if (sh) sh.activate();
}
