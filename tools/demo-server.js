/**
 * TaskNudge simulator: runs the real src/ code against a pretend Google Sheet and a
 * pretend Telegram, in your browser. Nothing leaves your computer.
 *
 *   npm run demo        then open http://127.0.0.1:5178
 */
'use strict';
const http = require('http');
const fs = require('fs');
const path = require('path');
const { createWorld, TOKEN } = require('../test/harness');
const F = require('../test/fakes');

const PORT = Number(process.env.PORT || 5178);
const ROOT = path.join(__dirname, '..');
const TZ = process.env.TZ_NAME || Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';

let w;
function reset() {
  const now = new Date();
  const local = F.isoWithOffset(now.getTime(), TZ);
  w = createWorld({ tz: TZ, start: local.slice(0, 10) + ' ' + local.slice(11, 16) });
  w.call('onOpen');
  w.call('tnMenuSetup');
  w.ss.toasts = [];
}
reset();

const DOW = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
function showDate(d) {
  const k = w.tzh.key(d.getTime());
  const [y, m, day] = k.split('-').map(Number);
  return `${DOW[new Date(Date.UTC(y, m - 1, day)).getUTCDay()]} ${day} ${MON[m - 1]} ${y}`;
}

function tab(name) {
  const sh = w.sheet(name);
  if (!sh) return null;
  const width = Math.max(sh.getLastColumn(), 1);
  const last = Math.max(sh.getLastRow(), 1);
  const values = sh.getRange(1, 1, last, width).getValues();
  return {
    name,
    hidden: [...sh.hidden],
    rows: values.map((row) => row.map((v) => {
      if (Object.prototype.toString.call(v) === '[object Date]') return { t: 'date', v: showDate(v), iso: w.tzh.key(v.getTime()) };
      if (typeof v === 'boolean') return { t: 'bool', v };
      return { t: 's', v: String(v) };
    })),
  };
}

function options(people) {
  const TN = JSON.parse(w.eval('JSON.stringify(TN)'));
  const rows = JSON.parse(w.eval('JSON.stringify(SETTINGS_ROWS)'));
  const names = people.map((p) => p.Name);
  const settings = {};
  rows.forEach((r) => {
    if (r.readOnly) settings[r.label] = { readOnly: true };
    else if (r.checkbox) settings[r.label] = { checkbox: true };
    else if (r.people) settings[r.label] = { list: [''].concat(names) };
    else settings[r.label] = { list: Array.isArray(r.list) ? r.list : TN[r.list] };
  });
  return {
    Tasks: {
      'Assigned to': { list: names },
      Due: { date: true },
      Status: { list: TN.STATUS },
      'Repeat task': { list: TN.REPEAT_OPTIONS, free: true },
      '🔔 Remind': { checkbox: true },
      'Remind how often': { list: TN.HOW_OPTIONS, free: true },
    },
    settings,
  };
}

/** Moves the clock forward, running the timer on the way: every minute for short jumps, every quarter hour for long ones. */
function advance(ms) {
  const end = w.clock.now + ms;
  const step = ms <= 2 * 3600000 ? (w.timerMinutes() || 1) * 60000 : 15 * 60000;
  let next = Math.floor(w.clock.now / step) * step + step;
  while (next <= end) {
    w.clock.now = next;
    w.tick();
    next += step;
  }
  if (w.clock.now < end) {
    w.clock.now = end;
    w.tick();
  }
}

/** Milliseconds until the next "Send reminders at" time (from the Settings tab). */
function nextMorning() {
  const sh = w.sheet('Settings');
  const vals = sh.getRange(1, 1, sh.getLastRow(), 2).getDisplayValues();
  const row = vals.find((r) => r[0] === 'Send reminders at');
  const hhmm = /^\d{1,2}:\d{2}$/.test(row && row[1]) ? row[1].padStart(5, '0') : '09:00';
  let target = w.at(w.local().slice(0, 10) + ' ' + hhmm);
  if (target <= w.clock.now) target = w.at(w.local(w.clock.now + 86400000).slice(0, 10) + ' ' + hhmm);
  return target - w.clock.now;
}

function state() {
  const people = w.rows('People').filter((p) => p.Name);
  return {
    now: w.local(),
    nowPretty: showDate(new Date(w.clock.now)) + ' · ' + w.local().slice(11),
    tz: TZ,
    token: TOKEN,
    active: w.ss.active ? w.ss.active.name : 'Tasks',
    timer: w.timerMinutes(),
    tabs: ['Tasks', 'People', 'Settings', 'Activity'].map(tab).filter(Boolean),
    options: options(people),
    toasts: w.ss.toasts.slice(-3),
    alerts: w.SpreadsheetApp.ui.alerts.slice(-1),
    alertCount: w.SpreadsheetApp.ui.alerts.length,
    people: people.map((p) => ({
      name: p.Name,
      connected: !!p._chat,
      hasLink: /^https:/.test(p['Invite link']),
      messages: w.inbox(p.Name).map((m) => ({ id: m.message_id, html: m.text, buttons: (m.reply_markup && m.reply_markup.inline_keyboard) || [], edited: m.edits > 0 })),
    })),
  };
}

function act(a) {
  const listCols = { Due: 'date' };
  switch (a.type) {
    case 'cell': {
      const sh = w.sheet(a.tab);
      const header = w.header(a.tab)[a.col - 1] || '';
      let v = a.value;
      if (listCols[header] === 'date' && /^\d{4}-\d{2}-\d{2}$/.test(v)) v = new F.RealDate(w.at(v));
      if (a.tab === 'Tasks' && header === 'Due' && v === '') v = '';
      if (sh.maxRows < a.row) sh.maxRows = a.row;
      w.edit(a.tab, a.row, a.col, v);
      break;
    }
    case 'start': w.tg.userStart(w.user(a.name), w.codeOf(a.name)); w.tick(); break;
    case 'tap': {
      const msg = w.inbox(a.name).find((m) => m.message_id === a.id);
      w.tg.push({ callback_query: { id: 'cb' + Date.now(), from: w.user(a.name), message: { message_id: a.id, chat: { id: w.user(a.name).id }, text: msg.text }, data: a.data } });
      w.tick();
      break;
    }
    case 'say': w.tg.userSay(w.user(a.name), a.text); w.tick(); break;
    case 'advance': advance(a.minutes === 'morning' ? nextMorning() : a.minutes * 60000); break;
    case 'tick': w.tick(); break;
    case 'menu': {
      if (!/^tnMenu/.test(a.fn)) throw new Error('not a menu item');
      w.ss.activeRange = w.sheet(a.tab || 'Tasks').getRange(a.row || 2, 1);
      w.SpreadsheetApp.ui.nextAnswer = 'YES';
      w.call(a.fn);
      break;
    }
    case 'reset': reset(); break;
    case 'sample': {
      if (!w.props.getScriptProperties().getProperty('TN_TOKEN')) w.call('tnConnectBot', TOKEN);
      ['Owner', 'Rahim', 'Nadia'].forEach((n) => { if (!w.codeOf(n)) w.addPerson(n); });
      ['Owner', 'Rahim', 'Nadia'].forEach((n) => { if (!w.rows('People').find((r) => r.Name === n)._chat) w.connect(n); });
      w.call('tnSaveBasics', { sendAt: '09:00', workDays: 'Mon–Fri', alertsTo: 'Owner' });
      break;
    }
    default: throw new Error('unknown action ' + a.type);
  }
}

const shim = `<script>
(function () {
  function runner(h) {
    return new Proxy({}, { get: function (_, prop) {
      if (prop === 'withSuccessHandler') return function (f) { return runner(Object.assign({}, h, { ok: f })); };
      if (prop === 'withFailureHandler') return function (f) { return runner(Object.assign({}, h, { fail: f })); };
      return function () {
        var args = Array.prototype.slice.call(arguments);
        fetch('/rpc', { method: 'POST', body: JSON.stringify({ fn: prop, args: args }) })
          .then(function (r) { return r.json(); })
          .then(function (j) {
            if (j.ok) { if (h.ok) h.ok(j.result); } else if (h.fail) h.fail(new Error(j.error));
            try { parent.postMessage('tn-refresh', '*'); } catch (e) {}
          });
      };
    } });
  }
  window.google = { script: { run: runner({}), host: { close: function () {} } } };
})();
</script>`;

function body(req) {
  return new Promise((resolve) => {
    let s = '';
    req.on('data', (c) => { s += c; });
    req.on('end', () => resolve(s ? JSON.parse(s) : {}));
  });
}

const server = http.createServer(async (req, res) => {
  const send = (code, type, data) => { res.writeHead(code, { 'Content-Type': type, 'Cache-Control': 'no-store' }); res.end(data); };
  const json = (o) => send(200, 'application/json; charset=utf-8', JSON.stringify(o));
  req.url = req.url.split('?')[0];
  try {
    if (req.method === 'GET' && (req.url === '/' || req.url === '/index.html')) {
      return send(200, 'text/html; charset=utf-8', fs.readFileSync(path.join(__dirname, 'demo.html')));
    }
    if (req.method === 'GET' && req.url === '/sidebar') {
      const html = fs.readFileSync(path.join(ROOT, 'src', 'Sidebar.html'), 'utf8').replace('<head>', '<head>' + shim);
      return send(200, 'text/html; charset=utf-8', html);
    }
    if (req.method === 'GET' && req.url === '/state') return json(state());
    if (req.method === 'POST' && req.url === '/rpc') {
      const { fn, args } = await body(req);
      if (!/^tn[A-Z]/.test(fn) || /^tnMenu/.test(fn)) return json({ ok: false, error: 'not allowed: ' + fn });
      try {
        const result = w.call(fn, ...(args || []));
        return json({ ok: true, result: result === undefined ? null : JSON.parse(JSON.stringify(result)) });
      } catch (e) {
        return json({ ok: false, error: e.message });
      }
    }
    if (req.method === 'POST' && req.url === '/act') {
      const a = await body(req);
      try {
        act(a);
        return json({ ok: true });
      } catch (e) {
        return json({ ok: false, error: e.message });
      }
    }
    send(404, 'text/plain', 'Not found');
  } catch (e) {
    send(500, 'text/plain', String(e && e.stack || e));
  }
});

server.listen(PORT, '127.0.0.1', () => {
  console.log(`TaskNudge simulator: http://127.0.0.1:${PORT}  (time zone ${TZ})`);
});
