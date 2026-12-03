/**
 * One run: read Telegram (optional), update People, create repeat rows,
 * send what is due, and write back the Next / Last sent columns.
 * Callers hold the script lock.
 */

/**
 * @param {Object} opts { poll: boolean, sendRows: number[] (force a reminder), seriesRow: number (create repeats without 🔔) }
 * @return {Object} the run context (results in ctx.results)
 */
function runEngine_(opts) {
  opts = opts || {};
  const ss = SpreadsheetApp.getActive();
  const ctx = makeCtx_(ss);
  if (!ss.getSheetByName(TN.TAB.TASKS) || !ss.getSheetByName(TN.TAB.PEOPLE)) return ctx;
  loadPeople_(ctx);
  if (ctx.token && opts.poll) pollTelegram_(ctx, opts.updates);
  syncPeople_(ctx);
  processTasks_(ctx, opts);
  flushLog_(ctx);
  saveWake_(ctx);
  return ctx;
}

/** Remembers the earliest moment something may need sending (see tick's fast path). */
function noteWake_(ctx, at) {
  if (at != null && at < ctx.wake) ctx.wake = at;
}

function saveWake_(ctx) {
  const wake = ctx.tokenBad ? Infinity : ctx.wake;
  props_().setProperty(TN.PROP.WAKE, String(Math.min(wake, ctx.now + TN.FULL_RUN_MINUTES * 60000)));
}

function makeCtx_(ss) {
  const conf = loadConf_(ss);
  const now = Date.now();
  const tz = makeTz_(ss.getSpreadsheetTimeZone() || 'Etc/UTC');
  const settings = readSettings_(ss);
  return {
    ss: ss,
    now: now,
    tz: tz,
    today: tz.key(now),
    conf: conf,
    token: conf.token,
    bot: conf.bot,
    settings: settings,
    sched: {
      tz: tz,
      sendMin: settings.sendMin,
      endMin: settings.stopMin > settings.sendMin ? settings.stopMin : 1440,
      work: settings.work,
      overdueDays: settings.overdueDays,
    },
    sheetName: ss.getName(),
    log: [],
    sent: 0,
    tokenBad: false,
    seriesErrors: {},
    alerts: [],
    wake: Infinity,
    results: { sent: [], skipped: [], created: 0 },
  };
}

/* ---------- People ---------- */

function loadPeople_(ctx) {
  const sh = ctx.ss.getSheetByName(TN.TAB.PEOPLE);
  ensureColumns_(sh, PEOPLE_COLS);
  const tbl = readTable_(sh, PEOPLE_COLS);
  const byName = {};
  const byChat = {};
  const list = [];
  tbl.rows.forEach(function (r) {
    const name = str_(cell_(tbl, r, 'name'));
    if (!name) return;
    const p = {
      r: r, name: name, key: normName_(name),
      chat: str_(cell_(tbl, r, 'chat')), code: str_(cell_(tbl, r, 'code')),
      tg: str_(cell_(tbl, r, 'tg')), link: str_(cell_(tbl, r, 'link')),
    };
    list.push(p);
    if (!byName[p.key]) byName[p.key] = p;
    if (p.chat && !byChat[p.chat]) byChat[p.chat] = p;
  });
  ctx.people = { tbl: tbl, list: list, byName: byName, byChat: byChat };
  ctx.owner = ctx.settings.alertsTo ? byName[normName_(ctx.settings.alertsTo)] || null : null;
}

/** Gives every person a code, an invite link and a readable Telegram status. */
function syncPeople_(ctx) {
  const tbl = ctx.people.tbl;
  ctx.people.list.forEach(function (p) {
    if (!p.code) {
      p.code = newCode_();
      setCell_(tbl, p.r, 'code', p.code);
    }
    const link = ctx.bot ? 'https://t.me/' + ctx.bot + '?start=' + p.code : 'Connect the bot first: menu 🔔 TaskNudge → Setup & status';
    if (p.link !== link) {
      setCell_(tbl, p.r, 'link', link);
      p.link = link;
    }
    let tg = p.tg;
    if (p.chat && tg.indexOf('✅') !== 0) tg = '✅ Connected';
    if (!p.chat && tg.indexOf('⚠️') !== 0) tg = ctx.bot ? '⏳ Not connected yet: send them the invite link' : '⏳ Not connected yet';
    if (tg !== p.tg) {
      setCell_(tbl, p.r, 'tg', tg);
      p.tg = tg;
    }
  });
}

function connectPerson_(ctx, p, chat, from) {
  const chatId = String(chat.id);
  const who = [from && from.first_name, from && from.last_name].filter(Boolean).join(' ');
  const handle = from && from.username ? ' (@' + from.username + ')' : '';
  setCell_(ctx.people.tbl, p.r, 'chat', chatId);
  p.chat = chatId;
  p.tg = '✅ Connected' + (who || handle ? ' · ' + who + handle : '');
  setCell_(ctx.people.tbl, p.r, 'tg', p.tg);
  ctx.people.byChat[chatId] = p;
  ctx.log.push(['', p.name, 'Connected to Telegram' + (who ? ' as ' + who : '') + handle]);
}

function disconnectPerson_(ctx, p, status) {
  if (p.chat) delete ctx.people.byChat[p.chat];
  p.chat = '';
  setCell_(ctx.people.tbl, p.r, 'chat', '');
  p.tg = status;
  setCell_(ctx.people.tbl, p.r, 'tg', status);
}

/* ---------- Telegram updates ---------- */

/** @param {Object=} fetched a getUpdates reply the timer already has (same offset) */
function pollTelegram_(ctx, fetched) {
  const r = fetched || getUpdates_(ctx.token, ctx.conf.offset);
  if (!r.ok) {
    const kind = tgErrorKind_(r);
    if (kind === 'token') {
      ctx.tokenBad = true;
      recordError_(ctx, 'Telegram no longer accepts the bot token. Connect the bot again in Setup & status.');
    } else if (kind === 'conflict') {
      recordError_(ctx, 'This bot is also used by another program or webhook. Give TaskNudge its own bot (Setup & status → Change).');
    } else {
      recordError_(ctx, 'Could not read Telegram: ' + tgShortError_(r));
    }
    return;
  }
  let offset = ctx.conf.offset || 0;
  (r.result || []).forEach(function (u) {
    offset = Math.max(offset, u.update_id + 1);
    try {
      if (u.message) onMessage_(ctx, u.message);
      else if (u.callback_query) onButton_(ctx, u.callback_query);
    } catch (err) {
      ctx.log.push(['', '', 'Could not handle a Telegram update: ' + (err && err.message ? err.message : err)]);
    }
  });
  if (offset !== (ctx.conf.offset || 0)) {
    props_().setProperty(TN.PROP.OFFSET, String(offset));
    ctx.conf.offset = offset;
  }
}

function onMessage_(ctx, m) {
  const chat = m.chat || {};
  if (chat.type && chat.type !== 'private') {
    if (/^\/(start|tasks|help)/.test(String(m.text || ''))) tgSend_(ctx.token, chat.id, groupText_());
    return;
  }
  const chatId = String(chat.id);
  const text = str_(m.text);
  const linked = ctx.people.byChat[chatId] || null;
  const start = /^\/start(?:@\w+)?(?:\s+([A-Za-z0-9_-]+))?/.exec(text);
  if (start) {
    const code = start[1];
    if (code) {
      const p = ctx.people.list.filter(function (x) { return x.code === code; })[0];
      if (!p) {
        tgSend_(ctx.token, chatId, badInviteText_());
        return;
      }
      connectPerson_(ctx, p, chat, m.from);
      tgSend_(ctx.token, chatId, welcomeText_(p.name, ctx.sheetName));
      return;
    }
    tgSend_(ctx.token, chatId, linked ? helpText_(linked.name, ctx.sheetName) : notLinkedText_());
    return;
  }
  if (linked && /^\/tasks\b/.test(text)) {
    tgSend_(ctx.token, chatId, taskListText_(openTasksOf_(ctx, linked), ctx.today));
    return;
  }
  tgSend_(ctx.token, chatId, linked ? helpText_(linked.name, ctx.sheetName) : notLinkedText_());
}

function tasksTable_(ctx) {
  if (!ctx.tasksTbl) ctx.tasksTbl = readTable_(ctx.ss.getSheetByName(TN.TAB.TASKS), TASK_COLS);
  return ctx.tasksTbl;
}

function openTasksOf_(ctx, person) {
  const tbl = tasksTable_(ctx);
  const out = [];
  tbl.rows.forEach(function (r) {
    if (!str_(cell_(tbl, r, 'task')) || !str_(cell_(tbl, r, 'id'))) return;
    if (normName_(cell_(tbl, r, 'person')) !== person.key) return;
    if (/^done$/i.test(str_(cell_(tbl, r, 'status')))) return;
    out.push({ id: str_(cell_(tbl, r, 'id')), text: str_(cell_(tbl, r, 'task')), due: readDue_(ctx, cell_(tbl, r, 'due')).key || '' });
  });
  return out;
}

function onButton_(ctx, q) {
  const parts = String(q.data || '').split('|');
  if (parts[0] !== 'tn' || parts.length < 3) {
    tgAnswer_(ctx.token, q.id, '');
    return;
  }
  const action = parts[1];
  const id = parts.slice(2).join('|');
  const msg = q.message || {};
  const chatId = String(msg.chat ? msg.chat.id : q.from && q.from.id);
  const tbl = tasksTable_(ctx);
  const r = tbl.rows.filter(function (x) { return str_(cell_(tbl, x, 'id')) === id && str_(cell_(tbl, x, 'task')); })[0];
  if (!r) {
    tgAnswer_(ctx.token, q.id, 'This task is no longer in the sheet.');
    if (msg.message_id) tg_(ctx.token, 'editMessageReplyMarkup', { chat_id: chatId, message_id: msg.message_id, reply_markup: { inline_keyboard: [] } });
    return;
  }
  const personName = str_(cell_(tbl, r, 'person'));
  const assignee = ctx.people.byName[normName_(personName)];
  const isOwner = !!(ctx.owner && ctx.owner.chat && ctx.owner.chat === chatId);
  if (!(assignee && assignee.chat === chatId) && !isOwner) {
    tgAnswer_(ctx.token, q.id, 'This task is not assigned to you any more.');
    return;
  }
  const actor = (ctx.people.byChat[chatId] || {}).name || personName;
  const st = parseState_(cell_(tbl, r, 'state')) || newState_(id);
  const t = {
    id: id, text: str_(cell_(tbl, r, 'task')), due: readDue_(ctx, cell_(tbl, r, 'due')).key || '',
    notes: str_(cell_(tbl, r, 'notes')), status: str_(cell_(tbl, r, 'status')), st: st,
  };
  const already = /^done$/i.test(t.status);
  let footer;
  let mode;
  let answer;
  if (action === 'd') {
    if (!already) {
      setCell_(tbl, r, 'status', 'Done');
      ctx.log.push([id, actor, 'Marked done in Telegram']);
      if (ctx.owner && ctx.owner.chat && ctx.owner.chat !== chatId) {
        tgSend_(ctx.token, ctx.owner.chat, alertDoneText_(t, actor, ctx.today));
      }
    }
    footer = footerDone_(ctx.tz, ctx.now, ctx.today);
    mode = 'none';
    answer = already ? 'Already done ✅' : 'Marked done ✅';
  } else if (already) {
    footer = '✅ <b>Already done</b>';
    mode = 'none';
    answer = 'This task is already done ✅';
  } else if (action === 'w') {
    setCell_(tbl, r, 'status', 'In progress');
    t.status = 'In progress';
    ctx.log.push([id, actor, 'Marked "In progress" in Telegram']);
    footer = footerWorking_(ctx.tz, ctx.now, ctx.today);
    mode = 'working';
    answer = 'Marked in progress ⏳';
  } else if (action === 's') {
    st.sz = sendAtOn_(ctx.sched, nextWork_(ctx.sched, addDays_(ctx.today, 1)));
    setCell_(tbl, r, 'state', JSON.stringify(st));
    ctx.log.push([id, actor, 'Snoozed until ' + fmtWhen_(ctx.tz, st.sz, ctx.today)]);
    footer = footerSnoozed_(ctx.tz, st.sz, ctx.today);
    mode = 'snoozed';
    answer = 'Snoozed 💤';
  } else {
    tgAnswer_(ctx.token, q.id, '');
    return;
  }
  tgAnswer_(ctx.token, q.id, answer); // may fail if the tap is old; that is fine
  if (msg.message_id) tgEdit_(ctx.token, chatId, msg.message_id, taskMessage_(t, 'card', ctx.today, footer), taskKeyboard_(id, mode));
}

/* ---------- Tasks ---------- */

/** Due cell → { key } (may be '' when empty) or { error }. */
function readDue_(ctx, v) {
  if (v === '' || v == null) return { key: '' };
  if (Object.prototype.toString.call(v) === '[object Date]') {
    if (isNaN(v.getTime())) return { error: true };
    return { key: ctx.tz.key(v.getTime()) };
  }
  const k = parseDateText_(v, ctx.today);
  return k ? { key: k } : { error: true };
}

function processTasks_(ctx, opts) {
  const sh = ctx.ss.getSheetByName(TN.TAB.TASKS);
  ensureColumns_(sh, TASK_COLS);
  let tbl = readTable_(sh, TASK_COLS);
  let states = prepareRows_(ctx, tbl);
  if (makeSeries_(ctx, tbl, states, opts)) {
    tbl = readTable_(sh, TASK_COLS);
    states = prepareRows_(ctx, tbl);
  }
  ctx.tasksTbl = null;
  const out = {};
  const force = {};
  (opts.sendRows || []).forEach(function (n) { force[n] = true; });
  tbl.rows.forEach(function (r) {
    const res = taskRow_(ctx, tbl, r, states, !!force[r.row]);
    if (res) out[res.id] = res;
  });
  flushAlerts_(ctx);
  writeOutputs_(tbl, out);
}

/**
 * Gives new rows (and copied rows) their own ID, and finds each task's state by ID,
 * so sorting or moving rows never mixes up states.
 */
function prepareRows_(ctx, tbl) {
  let max = 0;
  tbl.rows.forEach(function (r) {
    const m = /^T-(\d+)/i.exec(str_(cell_(tbl, r, 'id')));
    if (m) max = Math.max(max, +m[1]);
  });
  const stateById = {};
  tbl.rows.forEach(function (r) {
    const st = parseState_(cell_(tbl, r, 'state'));
    if (st && st.id && !stateById[st.id]) stateById[st.id] = st;
  });
  const seen = {};
  const states = {};
  tbl.rows.forEach(function (r) {
    r.id = '';
    if (!str_(cell_(tbl, r, 'task'))) return;
    let id = str_(cell_(tbl, r, 'id'));
    let fresh = false;
    if (!id || seen[id]) {
      id = 'T-' + (++max < 100 ? ('00' + max).slice(-3) : max);
      setCell_(tbl, r, 'id', id);
      fresh = true;
      // Show the defaults so people see what will happen.
      if (!str_(cell_(tbl, r, 'status'))) setCell_(tbl, r, 'status', 'Not started');
      if (!str_(cell_(tbl, r, 'how'))) setCell_(tbl, r, 'how', 'Smart');
    }
    seen[id] = true;
    r.id = id;
    const st = !fresh && stateById[id] ? stateById[id] : newState_(id);
    st.id = id;
    if (fresh) delete st.s;
    states[id] = st;
  });
  return states;
}

/** Creates the repeat rows for rows that ask for them. Returns true if rows were added. */
function makeSeries_(ctx, tbl, states, opts) {
  let made = false;
  // Bottom-up, so inserting rows does not move rows we have not handled yet.
  const rows = tbl.rows.slice().reverse();
  rows.forEach(function (r) {
    if (!r.id) return;
    const wanted = cell_(tbl, r, 'remind') === true || opts.seriesRow === r.row;
    if (!wanted || /^done$/i.test(str_(cell_(tbl, r, 'status')))) return;
    const rule = parseRepeat_(cell_(tbl, r, 'repeat'), ctx.today);
    if (!rule || rule.made || rule.error) return;
    const due = readDue_(ctx, cell_(tbl, r, 'due'));
    if (!due.key) return; // reported in the Next column
    const exp = expandRepeat_(rule, due.key, ctx.settings.work, TN.MAX_SERIES);
    if (exp.error) {
      ctx.seriesErrors[r.id] = exp.error;
      return;
    }
    createSeries_(ctx, tbl, r, states[r.id], rule, exp.dates);
    made = true;
  });
  return made;
}

function createSeries_(ctx, tbl, r, st, rule, dates) {
  const sh = tbl.sh;
  const N = dates.length;
  const base = r.id;
  const fl = freqLabel_(rule.freq);
  const width = sh.getLastColumn();
  const col = tbl.col;
  st.s = { b: base, i: 1, of: N, nx: dates[1] || '', pv: '', fl: fl };
  setCell_(tbl, r, 'repeat', rule.text + ' ✓ ' + N + (N === 1 ? ' time' : ' times'));
  setCell_(tbl, r, 'state', JSON.stringify(st));
  if (N > 1) {
    sh.insertRowsAfter(r.row, N - 1);
    const src = sh.getRange(r.row, 1, 1, width);
    const dest = sh.getRange(r.row + 1, 1, N - 1, width);
    src.copyTo(dest, SpreadsheetApp.CopyPasteType.PASTE_FORMAT, false);
    src.copyTo(dest, SpreadsheetApp.CopyPasteType.PASTE_DATA_VALIDATION, false);
    const rows = [];
    for (let i = 1; i < N; i++) {
      const v = r.v.slice(0, width);
      while (v.length < width) v.push('');
      const id = base + '.' + (i + 1);
      const s = newState_(id);
      s.s = { b: base, i: i + 1, of: N, nx: dates[i + 1] || '', pv: dates[i - 1], fl: fl };
      v[col.id] = id;
      if (col.due >= 0) v[col.due] = new Date(ctx.tz.ms(dates[i], 0));
      if (col.status >= 0) v[col.status] = 'Not started';
      v[col.repeat] = '↳ ' + base + ' · ' + (i + 1) + ' of ' + N;
      if (col.remind >= 0) v[col.remind] = cell_(tbl, r, 'remind') === true;
      if (col.next >= 0) v[col.next] = '';
      if (col.last >= 0) v[col.last] = '';
      v[col.state] = JSON.stringify(s);
      rows.push(v);
    }
    dest.setValues(rows);
  }
  ctx.results.created += N - 1;
  ctx.log.push([base, str_(cell_(tbl, r, 'person')), 'Created ' + (N - 1) + ' repeat rows (' + rule.text + ', ' + dates[0] + ' to ' + dates[N - 1] + ')']);
}

/** Switches reminders on for a row. Repeat rows (2nd, 3rd …) start quietly. */
function activate_(ctx, st, personKey, due) {
  const s = st.s;
  if (s && s.i > 1 && s.pv) {
    st.a = Math.max(ctx.now, ctx.tz.ms(addDays_(s.pv, 1), 0));
    st.q = 1;
  } else {
    st.a = ctx.now;
    st.q = 0;
  }
  st.p = personKey;
  st.d = due;
  st.n = 0;
  st.ls = 0;
  st.sz = 0;
  st.rt = 0;
  st.f = 0;
  st.err = '';
}

/** Decides and sends for one row. Returns { id, next, last, state } for write-back. */
function taskRow_(ctx, tbl, r, states, forced) {
  if (!r.id) return null;
  const st = states[r.id];
  st.r = r.row;
  const text = str_(cell_(tbl, r, 'task'));
  const personName = str_(cell_(tbl, r, 'person'));
  const pKey = normName_(personName);
  const person = ctx.people.byName[pKey] || null;
  const status = str_(cell_(tbl, r, 'status'));
  const done = /^done$/i.test(status);
  const remindOn = cell_(tbl, r, 'remind') === true;
  const due = readDue_(ctx, cell_(tbl, r, 'due'));
  const how = parseHow_(cell_(tbl, r, 'how'));
  const rep = parseRepeat_(cell_(tbl, r, 'repeat'), ctx.today);
  const out = { id: r.id, next: '', last: lastText_(ctx, st), state: st };
  const t = { id: r.id, text: text, due: due.key || '', notes: str_(cell_(tbl, r, 'notes')), status: status, how: how, st: st };
  const skip = function (why) {
    out.next = why;
    if (forced) ctx.results.skipped.push(r.id + ': ' + why.replace(/^\W+\s*/, ''));
    return out;
  };

  overdueAlert_(ctx, t, personName, done);

  if (!remindOn) {
    st.a = 0;
    if (rep && rep.error) return skip('⚠️ ' + rep.error);
    if (rep && !rep.made && !rep.error) return skip(due.key ? 'Tick 🔔 to create the repeat rows' : '⚠️ Repeat task needs a Due date (the first time)');
    return skip(forced ? 'Tick 🔔 Remind first' : '');
  }
  if (done) return skip('✅ Done');
  if (rep && rep.error) return skip('⚠️ ' + rep.error);
  if (ctx.seriesErrors[r.id]) return skip('⚠️ ' + ctx.seriesErrors[r.id]);
  if (rep && !rep.made) return skip('⚠️ Repeat task needs a Due date (the first time)');
  if (!personName) return skip('⚠️ Pick who it is assigned to');
  if (!person) return skip('⚠️ Add "' + personName + '" to the People tab');
  if (due.error) return skip('⚠️ Due must be a date');
  if (how.error) return skip('⚠️ ' + how.error);
  if (!ctx.token) return skip('Connect the bot: menu 🔔 TaskNudge → Setup');
  if (ctx.tokenBad) return skip('⚠️ Bot token stopped working: reconnect in Setup');

  if (!st.a || st.p !== pKey) activate_(ctx, st, pKey, t.due);
  if (!person.chat) return skip('⏳ Waiting for ' + person.name + ' to connect');
  if (ctx.settings.paused) return skip('⏸ Paused (Settings)');

  if (ctx.sent < TN.MAX_SENDS) {
    if (st.n > 0 && st.d !== t.due) {
      sendTask_(ctx, t, person, 'changed');
    } else {
      const plan = planTask_(t, ctx.sched, ctx.now);
      if (forced || (plan.at != null && plan.at <= ctx.now)) sendTask_(ctx, t, person, st.n ? 'reminder' : 'new', forced);
    }
  }
  out.last = lastText_(ctx, st);
  if (!person.chat) out.next = '⏳ Waiting for ' + person.name + ' to connect'; // they blocked the bot just now
  else if (ctx.tokenBad) out.next = '⚠️ Bot token stopped working: reconnect in Setup';
  else {
    const next = planTask_(t, ctx.sched, ctx.now);
    noteWake_(ctx, next.at);
    out.next = nextText_(ctx, t, next);
  }
  return out;
}

function sendTask_(ctx, t, person, kind, forced) {
  const st = t.st;
  if (ctx.tokenBad) return false;
  const r = tgSend_(ctx.token, person.chat, taskMessage_(t, kind, ctx.today), taskKeyboard_(t.id, 'full'));
  ctx.sent++;
  if (r.ok) {
    st.ls = ctx.now;
    st.n = (st.n || 0) + 1;
    st.d = t.due;
    st.mid = r.result && r.result.message_id;
    st.f = 0;
    st.rt = 0;
    st.err = '';
    if (st.sz && st.sz <= ctx.now) st.sz = 0;
    const what = { new: 'Sent the task', reminder: 'Sent a reminder', changed: 'Sent the new due date' }[kind];
    ctx.log.push([t.id, person.name, what + (forced ? ' (sent by hand)' : '')]);
    ctx.results.sent.push(t.id);
    return true;
  }
  const kindErr = tgErrorKind_(r);
  st.err = tgShortError_(r);
  st.f = (st.f || 0) + 1;
  if (kindErr === 'blocked') {
    disconnectPerson_(ctx, person, '⚠️ Stopped the bot: send the invite link again');
    st.a = 0; // starts fresh once they reconnect
  } else if (kindErr === 'rate') {
    st.rt = ctx.now + ((r.parameters && r.parameters.retry_after) || 30) * 1000;
  } else if (kindErr === 'token') {
    ctx.tokenBad = true;
    recordError_(ctx, 'Telegram no longer accepts the bot token. Connect the bot again in Setup & status.');
  } else {
    st.rt = ctx.now + Math.min(60, Math.pow(2, st.f)) * 60000;
  }
  ctx.log.push([t.id, person.name, 'Not sent: ' + st.err]);
  if (forced) ctx.results.skipped.push(t.id + ': ' + st.err);
  return false;
}

/**
 * Queues one overdue alert per task and due date for the person in "Done & overdue alerts to".
 * Only for tasks TaskNudge actually sent: rows never sent (e.g. due on a day off) stay quiet.
 */
function overdueAlert_(ctx, t, personName, done) {
  const st = t.st;
  const o = ctx.owner;
  if (!o || !o.chat || !ctx.token || ctx.tokenBad || done || !t.due || !personName || st.oa === t.due) return;
  if (ctx.settings.paused || !st.n) return;
  const at = sendAtOn_(ctx.sched, nextWork_(ctx.sched, addDays_(t.due, 1)));
  if (ctx.now < at) {
    noteWake_(ctx, at);
    return;
  }
  if (at < ctx.conf.alertsSince || ctx.now - at > 7 * DAY_MS) {
    st.oa = t.due; // was already overdue before alerts were switched on
    return;
  }
  ctx.alerts.push({ t: t, person: personName });
}

/** Sends the queued overdue alerts: one message, or a short list when several fall due together. */
function flushAlerts_(ctx) {
  const items = ctx.alerts;
  ctx.alerts = [];
  if (!items.length) return;
  for (let i = 0; i < items.length; i += 25) {
    const part = items.slice(i, i + 25);
    const text = part.length === 1 && items.length === 1
      ? alertOverdueText_(part[0].t, part[0].person, ctx.today)
      : alertOverdueListText_(part, ctx.today, items.length);
    const r = tgSend_(ctx.token, ctx.owner.chat, text);
    if (!r.ok) return;
    part.forEach(function (a) {
      a.t.st.oa = a.t.due;
      ctx.log.push([a.t.id, a.person, 'Overdue alert sent to ' + ctx.owner.name]);
    });
  }
}

function lastText_(ctx, st) {
  if (st.err) return '✗ ' + st.err;
  return st.ls ? fmtWhen_(ctx.tz, st.ls, ctx.today) + ' ✓' : '';
}

function nextText_(ctx, t, plan) {
  if (plan.at != null) return plan.at <= ctx.now ? 'Now' : fmtWhen_(ctx.tz, plan.at, ctx.today);
  if (plan.why === 'stopped') return 'Stopped: ' + ctx.sched.overdueDays + ' days overdue';
  if (plan.why === 'series') return 'No more (next repeat is due)';
  if (plan.why === 'skipped') return 'Skipped: due on a day off';
  return 'No more reminders';
}

/**
 * Writes Next reminder, Last sent and _state. Rows are matched by ID again right
 * before writing, so a sort during the run cannot put values on the wrong row.
 */
function writeOutputs_(tbl, out) {
  const sh = tbl.sh;
  const n = sh.getLastRow() - 1;
  if (n < 1 || tbl.col.id < 0) return;
  const ids = sh.getRange(2, tbl.col.id + 1, n, 1).getValues();
  ['next', 'last', 'state'].forEach(function (key) {
    const ci = tbl.col[key];
    if (ci < 0) return;
    const rng = sh.getRange(2, ci + 1, n, 1);
    const cur = rng.getValues();
    let changed = false;
    const vals = cur.map(function (row, i) {
      const o = out[str_(ids[i][0])];
      if (!o) return row;
      const v = key === 'state' ? JSON.stringify(o.state) : (o[key] == null ? '' : o[key]);
      if (String(row[0]) !== String(v)) changed = true;
      return [v];
    });
    if (changed) rng.setValues(vals);
  });
}

/* ---------- Activity tab ---------- */

function flushLog_(ctx) {
  if (!ctx.log.length) return;
  const sh = ctx.ss.getSheetByName(TN.TAB.ACTIVITY);
  if (!sh) return;
  const when = fmtStamp_(ctx.tz, ctx.now);
  const rows = ctx.log.slice().reverse().map(function (e) {
    return [when, e[0] || '', e[1] || '', clip_(e[2] || '', 500)];
  });
  sh.insertRowsAfter(1, rows.length);
  sh.getRange(2, 1, rows.length, 4).setValues(rows)
    .setFontWeight('normal').setBackground(null).setFontColor('#3c4043');
  const last = sh.getLastRow();
  const keep = TN.ACTIVITY_KEEP + 1;
  if (last > keep + 100) sh.deleteRows(keep + 1, last - keep);
  ctx.log = [];
}
