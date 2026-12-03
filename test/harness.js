/**
 * Loads the real src/*.js into one sandbox (like Apps Script does) with the fakes,
 * and offers helpers that act like a person using the sheet and Telegram.
 */
'use strict';
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const F = require('./fakes');

const SRC = path.join(__dirname, '..', 'src');
const TOKEN = '123456789:AAFakeTokenForTestsOnly_abcdefghijklmnop';

function srcFiles() {
  return fs.readdirSync(SRC).filter((f) => f.endsWith('.js')).sort();
}

/**
 * @param {Object} o { tz, start: 'YYYY-MM-DD HH:mm' (local), quiet }
 */
function createWorld(o = {}) {
  const tz = o.tz || 'Asia/Dhaka';
  const world = { tz, errors: [] };
  world.ss = new F.FakeSpreadsheet({ id: o.id || 'sheet-1', name: o.name || 'Team Tasks', tz });
  world.clock = F.makeClock(0);
  world.tg = new F.FakeTelegram();
  world.tg.addBot(TOKEN, 'TeamTasksBot');
  world.props = F.makeProperties();
  world.locks = F.makeLock();
  world.SpreadsheetApp = F.makeSpreadsheetApp(world);
  world.ScriptApp = F.makeScriptApp(world);
  const sandbox = {
    SpreadsheetApp: world.SpreadsheetApp,
    ScriptApp: world.ScriptApp,
    PropertiesService: world.props,
    LockService: world.locks,
    UrlFetchApp: { fetch: (url, opts) => world.tg.fetch(url, opts) },
    Utilities: F.makeUtilities(),
    HtmlService: F.makeHtmlService(SRC),
    Date: world.clock.Date,
    console: {
      log() {}, info() {}, warn() {},
      error: (...a) => { world.errors.push(a.join(' ')); },
    },
  };
  world.context = vm.createContext(sandbox);
  srcFiles().forEach((f) => {
    vm.runInContext(fs.readFileSync(path.join(SRC, f), 'utf8'), world.context, { filename: 'src/' + f });
  });
  world.eval = (code) => vm.runInContext(code, world.context);
  world.call = (fn, ...args) => {
    if (typeof world.context[fn] !== 'function') throw new Error('No function ' + fn);
    return world.context[fn](...args);
  };
  world.tzh = world.eval(`makeTz_(${JSON.stringify(tz)})`);
  /** Local time → ms. '2026-12-07 09:00' */
  world.at = (local) => {
    const [d, t = '00:00'] = local.split(' ');
    const [h, m] = t.split(':').map(Number);
    return world.tzh.ms(d, h * 60 + m);
  };
  world.setTime = (local) => { world.clock.now = world.at(local); };
  world.local = (ms = world.clock.now) => {
    const p = world.tzh.parts(ms);
    return p.key + ' ' + String(Math.floor(p.min / 60)).padStart(2, '0') + ':' + String(p.min % 60).padStart(2, '0');
  };
  world.setTime(o.start || '2026-12-07 08:00'); // a Monday
  world.token = TOKEN;

  /* ----- sheet helpers ----- */
  world.sheet = (name) => world.ss.getSheetByName(name);
  world.header = (name) => {
    const sh = world.sheet(name);
    return sh.getRange(1, 1, 1, Math.max(sh.getLastColumn(), 1)).getValues()[0].map(String);
  };
  world.colOf = (name, label) => {
    const norm = (s) => String(s).toLowerCase().replace(/[^a-z0-9]+/g, '');
    const i = world.header(name).map(norm).indexOf(norm(label));
    if (i < 0) throw new Error(`No column "${label}" on ${name}`);
    return i + 1;
  };
  world.rows = (name) => {
    const sh = world.sheet(name);
    const head = world.header(name);
    const last = sh.getLastRow();
    if (last < 2) return [];
    return sh.getRange(2, 1, last - 1, head.length).getValues().map((v, i) => {
      const o = { _row: i + 2 };
      head.forEach((h, j) => { o[h] = v[j]; });
      return o;
    });
  };
  world.tasks = () => world.rows('Tasks').filter((r) => r.Task !== '');
  world.task = (id) => world.tasks().find((r) => r.ID === id);
  world.state = (id) => JSON.parse(world.task(id)._state);
  world.cell = (name, row, label) => world.sheet(name).getRange(row, world.colOf(name, label)).getValue();

  /** Types values like a person: sets cells, then fires the edit trigger if installed. */
  world.edit = (name, row, label, value) => {
    const sh = world.sheet(name);
    const col = typeof label === 'number' ? label : world.colOf(name, label);
    const range = sh.getRange(row, col);
    range.setValue(value);
    world.ss.activeRange = range;
    world.fireEdit(range, value);
  };
  /** Fills a whole row (object: header label → value) in one paste. */
  world.paste = (name, row, values) => {
    const sh = world.sheet(name);
    const head = world.header(name);
    const cur = sh.getRange(row, 1, 1, head.length).getValues()[0];
    Object.keys(values).forEach((k) => { cur[world.colOf(name, k) - 1] = values[k]; });
    const range = sh.getRange(row, 1, 1, head.length);
    range.setValues([cur]);
    world.ss.activeRange = range;
    world.fireEdit(range);
  };
  world.fireEdit = (range, value) => {
    world.ScriptApp.triggers.filter((t) => t.type === 'ON_EDIT').forEach((t) => {
      world.context[t.fn]({ range, source: world.ss, value: value === undefined ? undefined : String(value) });
    });
  };
  world.nextFreeRow = (name) => world.sheet(name).getLastRow() + 1;
  world.addTask = (o) => {
    const row = world.nextFreeRow('Tasks');
    const vals = {};
    if (o.task) vals.Task = o.task;
    if (o.person) vals['Assigned to'] = o.person;
    if (o.due) vals.Due = new F.RealDate(world.at(o.due));
    if (o.notes) vals.Notes = o.notes;
    if (o.how) vals['Remind how often'] = o.how;
    if (o.repeat) vals['Repeat task'] = o.repeat;
    if (o.status) vals.Status = o.status;
    world.paste('Tasks', row, vals);
    if (o.remind) world.edit('Tasks', row, '🔔 Remind', true);
    return row;
  };

  /* ----- time ----- */
  world.timerMinutes = () => {
    const t = world.ScriptApp.triggers.find((x) => x.type === 'CLOCK');
    return t ? t.minutes : 0;
  };
  /** Runs the timer trigger (if installed) once. */
  world.tick = () => {
    const t = world.ScriptApp.triggers.find((x) => x.type === 'CLOCK');
    if (t) world.context[t.fn]();
  };
  /** Moves the clock forward to `local`, running the timer every `step` minutes on the way. */
  world.runUntil = (local, step) => {
    const end = world.at(local);
    step = (step || world.timerMinutes() || 15) * 60000;
    while (world.clock.now + step <= end) {
      world.clock.now += step;
      world.tick();
    }
    if (world.clock.now < end) {
      world.clock.now = end;
      world.tick();
    }
  };

  /* ----- people ----- */
  world.users = {};
  world.user = (name) => {
    if (!world.users[name]) {
      world.users[name] = { id: 1000 + Object.keys(world.users).length + 1, first_name: name, username: name.toLowerCase().replace(/\s+/g, '') };
    }
    return world.users[name];
  };
  world.addPerson = (name) => {
    const row = world.nextFreeRow('People');
    world.edit('People', row, 'Name', name);
    return row;
  };
  world.codeOf = (name) => {
    const r = world.rows('People').find((x) => x.Name === name);
    return r && r._code;
  };
  /** The person taps their invite link and presses Start. */
  world.connect = (name) => {
    world.tg.userStart(world.user(name), world.codeOf(name));
    world.tick();
  };
  world.inbox = (name) => world.tg.messages(world.user(name).id);
  world.lastMsg = (name) => world.tg.last(world.user(name).id);
  world.tap = (name, msg, action) => {
    world.tg.userTap(world.user(name), msg, action);
    world.tick();
  };

  /** Full happy-path setup: layout, bot, and people connected. */
  world.setup = (people = []) => {
    world.call('onOpen');
    world.call('tnMenuSetup');
    world.call('tnConnectBot', TOKEN);
    people.forEach((n) => world.addPerson(n));
    people.forEach((n) => world.connect(n));
    return world;
  };
  return world;
}

module.exports = { createWorld, TOKEN };
