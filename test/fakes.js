/**
 * Small in-memory stand-ins for the Apps Script services TaskNudge uses, and a fake
 * Telegram Bot API. Unknown methods throw, so a typo in the real code fails a test
 * instead of failing in Google.
 */
'use strict';
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');

const RealDate = Date;

/* ---------- time ---------- */

function makeClock(startMs) {
  const clock = { now: startMs };
  class FakeDate extends RealDate {
    constructor(...a) {
      if (a.length === 0) super(clock.now);
      else super(...a);
    }
    static now() { return clock.now; }
  }
  clock.Date = FakeDate;
  return clock;
}

const dtfCache = {};
function isoWithOffset(ms, tz) {
  if (!dtfCache[tz]) {
    dtfCache[tz] = new Intl.DateTimeFormat('en-US', {
      timeZone: tz, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit',
      hour: '2-digit', minute: '2-digit', second: '2-digit',
    });
  }
  const p = {};
  dtfCache[tz].formatToParts(new RealDate(ms)).forEach((x) => { p[x.type] = x.value; });
  const asUtc = RealDate.UTC(+p.year, +p.month - 1, +p.day, +p.hour, +p.minute, +p.second);
  const off = Math.round((asUtc - Math.floor(ms / 1000) * 1000) / 60000);
  const sign = off < 0 ? '-' : '+';
  const a = Math.abs(off);
  const two = (n) => String(n).padStart(2, '0');
  return `${p.year}-${p.month}-${p.day}T${p.hour}:${p.minute}:${p.second}${sign}${two(Math.floor(a / 60))}${two(a % 60)}`;
}

function makeUtilities() {
  return {
    formatDate(date, tz, pattern) {
      if (pattern !== "yyyy-MM-dd'T'HH:mm:ssZ") throw new Error('Fake Utilities.formatDate: unsupported pattern ' + pattern);
      return isoWithOffset(date.getTime(), tz);
    },
    getUuid() { return crypto.randomUUID(); },
    sleep() {},
  };
}

/* ---------- strict chainable builders ---------- */

function strictChain(name, allowed, finish) {
  const calls = [];
  const target = {};
  const proxy = new Proxy(target, {
    get(_, prop) {
      if (typeof prop === 'symbol') return undefined;
      if (prop === 'calls') return calls;
      if (finish && prop in finish) return (...a) => finish[prop](calls, ...a);
      if (allowed.includes(prop)) return (...a) => { calls.push([prop, a]); return proxy; };
      throw new Error(`Fake ${name}: unknown method ${String(prop)}`);
    },
  });
  return proxy;
}

/* ---------- Sheets ---------- */

const RANGE_FORMAT_METHODS = [
  'setFontWeight', 'setBackground', 'setFontColor', 'setVerticalAlignment', 'setHorizontalAlignment', 'setWrap',
  'setNote', 'setNumberFormat', 'setDataValidation', 'clearDataValidations', 'setFontSize', 'setFontStyle',
  'setBorder', 'setFontFamily', 'setWrapStrategy', 'setFontLine',
];

class FakeRange {
  constructor(sheet, row, col, nr, nc) {
    if (!(row >= 1 && col >= 1 && nr >= 1 && nc >= 1)) throw new Error(`Fake getRange: bad range ${row},${col},${nr},${nc}`);
    if (row + nr - 1 > sheet.maxRows || col + nc - 1 > sheet.maxCols) {
      throw new Error(`Fake getRange: ${row},${col},${nr},${nc} is outside the sheet ${sheet.maxRows}x${sheet.maxCols}`);
    }
    Object.assign(this, { sheet, row, col, nr, nc });
    return new Proxy(this, {
      get(t, prop) {
        if (prop in t) return typeof t[prop] === 'function' ? t[prop].bind(t) : t[prop];
        if (typeof prop === 'string' && RANGE_FORMAT_METHODS.includes(prop)) {
          return (...a) => { sheet.formats.push([prop, t.row, t.col, t.nr, t.nc, a]); return t.self; };
        }
        if (typeof prop === 'symbol') return undefined;
        throw new Error('Fake Range: unknown method ' + String(prop));
      },
    });
  }
  get self() { return this.sheet.getRange(this.row, this.col, this.nr, this.nc); }
  getRow() { return this.row; }
  getColumn() { return this.col; }
  getNumRows() { return this.nr; }
  getNumColumns() { return this.nc; }
  getSheet() { return this.sheet; }
  getLastRow() { return this.row + this.nr - 1; }
  getValues() {
    const out = [];
    for (let r = 0; r < this.nr; r++) {
      const row = [];
      for (let c = 0; c < this.nc; c++) row.push(this.sheet.cell(this.row + r, this.col + c));
      out.push(row);
    }
    return out;
  }
  getDisplayValues() {
    return this.getValues().map((row) => row.map((v) => {
      if (v === true) return 'TRUE';
      if (v === false) return 'FALSE';
      if (v instanceof RealDate || Object.prototype.toString.call(v) === '[object Date]') return isoWithOffset(v.getTime(), this.sheet.ss.tz).slice(0, 10);
      return String(v);
    }));
  }
  getValue() { return this.sheet.cell(this.row, this.col); }
  getDisplayValue() { return this.getDisplayValues()[0][0]; }
  setValues(values) {
    if (!Array.isArray(values) || values.length !== this.nr || values.some((r) => !Array.isArray(r) || r.length !== this.nc)) {
      throw new Error(`Fake setValues: data is ${values.length}x${values[0] && values[0].length}, range is ${this.nr}x${this.nc}`);
    }
    values.forEach((row, r) => row.forEach((v, c) => this.sheet.put(this.row + r, this.col + c, v)));
    return this.self;
  }
  setValue(v) {
    for (let r = 0; r < this.nr; r++) for (let c = 0; c < this.nc; c++) this.sheet.put(this.row + r, this.col + c, v);
    return this.self;
  }
  clearContent() { return this.setValue(''); }
  copyTo(dest, type) {
    if (type && type !== 'PASTE_NORMAL' && type !== 'PASTE_VALUES') return; // formats / validation: nothing to copy here
    const v = this.getValues();
    dest.setValues(v);
  }
  protect() {
    const sheet = this.sheet;
    const p = {
      d: '',
      setDescription(d) { this.d = d; return p; },
      setWarningOnly() { return p; },
      getDescription() { return this.d; },
      remove() { sheet.protections = sheet.protections.filter((x) => x !== p); },
    };
    sheet.protections.push(p);
    return p;
  }
  createFilter() {
    if (this.sheet.filter) throw new Error('Fake: sheet already has a filter');
    this.sheet.filter = {};
    return this.sheet.filter;
  }
}

class FakeSheet {
  constructor(ss, name) {
    this.ss = ss;
    this.name = name;
    this.data = [];
    this.maxRows = 1000;
    this.maxCols = 26;
    this.hidden = new Set();
    this.protections = [];
    this.filter = null;
    this.cf = [];
    this.formats = [];
    this.frozen = 0;
  }
  cell(r, c) {
    const row = this.data[r - 1];
    const v = row ? row[c - 1] : undefined;
    return v === undefined || v === null ? '' : v;
  }
  put(r, c, v) {
    while (this.data.length < r) this.data.push([]);
    this.data[r - 1][c - 1] = v;
  }
  getName() { return this.name; }
  getParent() { return this.ss; }
  activate() { this.ss.active = this; return this; }
  getLastRow() {
    for (let r = this.data.length; r >= 1; r--) {
      if ((this.data[r - 1] || []).some((v) => v !== '' && v !== undefined && v !== null)) return r;
    }
    return 0;
  }
  getLastColumn() {
    let last = 0;
    this.data.forEach((row) => row.forEach((v, i) => { if (v !== '' && v !== undefined && v !== null) last = Math.max(last, i + 1); }));
    return last;
  }
  getMaxRows() { return this.maxRows; }
  getMaxColumns() { return this.maxCols; }
  getRange(a, b, c, d) {
    if (typeof a !== 'number') throw new Error('Fake getRange: only numeric ranges are supported, got ' + a);
    return new FakeRange(this, a, b, c || 1, d || 1);
  }
  getDataRange() { return this.getRange(1, 1, Math.max(this.getLastRow(), 1), Math.max(this.getLastColumn(), 1)); }
  insertRowsAfter(after, n) {
    const blanks = Array.from({ length: n }, () => []);
    if (this.data.length > after) this.data.splice(after, 0, ...blanks);
    this.maxRows += n;
  }
  insertColumnsAfter(after, n) {
    this.data.forEach((row) => { if (row.length > after) row.splice(after, 0, ...new Array(n).fill('')); });
    this.maxCols += n;
  }
  deleteRows(pos, n) {
    this.data.splice(pos - 1, n);
    this.maxRows -= n;
  }
  deleteRow(pos) { this.deleteRows(pos, 1); }
  hideColumns(c, n) { for (let i = 0; i < (n || 1); i++) this.hidden.add(c + i); }
  setFrozenRows(n) { this.frozen = n; }
  setFrozenColumns() {}
  setColumnWidth() {}
  setRowHeight() {}
  setTabColor() {}
  setConditionalFormatRules(rules) {
    rules.forEach((r) => { if (!r || !r.built) throw new Error('Fake: conditional rule not built'); });
    this.cf = rules;
  }
  getConditionalFormatRules() { return this.cf.slice(); }
  getProtections() { return this.protections.slice(); }
  getFilter() { return this.filter; }
  /** Test helper: moves column `from` to position `to` (1-based). */
  moveColumn(from, to) {
    this.data.forEach((row) => {
      while (row.length < Math.max(from, to)) row.push('');
      const [v] = row.splice(from - 1, 1);
      row.splice(to - 1, 0, v);
    });
  }
}

class FakeSpreadsheet {
  constructor({ id = 'sheet-1', name = 'Team Tasks', tz = 'Asia/Dhaka' } = {}) {
    Object.assign(this, { id, name, tz });
    this.sheets = [new FakeSheet(this, 'Sheet1')];
    this.active = this.sheets[0];
    this.activeRange = null;
    this.toasts = [];
  }
  getId() { return this.id; }
  getName() { return this.name; }
  getSpreadsheetTimeZone() { return this.tz; }
  getSheetByName(n) { return this.sheets.find((s) => s.name === n) || null; }
  getSheets() { return this.sheets.slice(); }
  insertSheet(name, index) {
    if (this.getSheetByName(name)) throw new Error('Fake: a sheet named ' + name + ' exists');
    const sh = new FakeSheet(this, name);
    this.sheets.splice(index == null ? this.sheets.length : index, 0, sh);
    this.active = sh;
    return sh;
  }
  deleteSheet(sh) { this.sheets = this.sheets.filter((s) => s !== sh); }
  getActiveSheet() { return this.active; }
  setActiveSheet(sh) { this.active = sh; return sh; }
  toast(msg) { this.toasts.push(String(msg)); }
}

function makeSpreadsheetApp(world) {
  const ui = {
    alerts: [],
    nextAnswer: 'YES',
    sidebar: null,
    menus: [],
    ButtonSet: { OK: 'OK', YES_NO: 'YES_NO', OK_CANCEL: 'OK_CANCEL' },
    Button: { OK: 'OK', YES: 'YES', NO: 'NO', CANCEL: 'CANCEL', CLOSE: 'CLOSE' },
    createMenu(name) {
      const items = [];
      const menu = {
        addItem(label, fn) {
          if (typeof world.context[fn] !== 'function' || /_$/.test(fn)) throw new Error('Fake menu: no public function ' + fn);
          items.push([label, fn]);
          return menu;
        },
        addSeparator() { return menu; },
        addToUi() { ui.menus.push({ name, items }); },
      };
      return menu;
    },
    alert(title, msg, buttons) {
      ui.alerts.push({ title, msg, buttons });
      return buttons === 'YES_NO' ? ui.nextAnswer : 'OK';
    },
    showSidebar(html) { ui.sidebar = html; },
  };
  return {
    ui,
    getActive: () => world.ss,
    getActiveSpreadsheet: () => world.ss,
    getActiveRange: () => world.ss.activeRange,
    getUi: () => ui,
    flush() {},
    newDataValidation: () => strictChain('DataValidationBuilder',
      ['requireValueInList', 'requireValueInRange', 'requireCheckbox', 'requireDate', 'requireNumberBetween', 'setAllowInvalid', 'setHelpText'],
      { build: (calls) => ({ built: true, calls }) }),
    newConditionalFormatRule: () => strictChain('ConditionalFormatRuleBuilder',
      ['whenFormulaSatisfied', 'whenTextEqualTo', 'whenTextStartsWith', 'whenTextContains', 'setBackground', 'setFontColor',
        'setStrikethrough', 'setBold', 'setItalic', 'setRanges'],
      { build: (calls) => ({ built: true, calls }) }),
    CopyPasteType: { PASTE_FORMAT: 'PASTE_FORMAT', PASTE_DATA_VALIDATION: 'PASTE_DATA_VALIDATION', PASTE_NORMAL: 'PASTE_NORMAL', PASTE_VALUES: 'PASTE_VALUES' },
    ProtectionType: { RANGE: 'RANGE', SHEET: 'SHEET' },
  };
}

/* ---------- other services ---------- */

function makeProperties() {
  const store = {};
  const p = {
    store,
    getProperty: (k) => (k in store ? store[k] : null),
    setProperty: (k, v) => { store[k] = String(v); return p; },
    deleteProperty: (k) => { delete store[k]; return p; },
    getProperties: () => Object.assign({}, store),
    setProperties: (obj, deleteOthers) => {
      if (deleteOthers) Object.keys(store).forEach((k) => delete store[k]);
      Object.keys(obj).forEach((k) => { store[k] = String(obj[k]); });
      return p;
    },
  };
  return { getScriptProperties: () => p, store };
}

function makeLock() {
  const lock = {
    held: false,
    tryLock() { if (lock.held) return false; lock.held = true; return true; },
    waitLock() { if (lock.held) throw new Error('Fake lock: timed out'); lock.held = true; },
    releaseLock() { lock.held = false; },
    hasLock() { return lock.held; },
  };
  return { getScriptLock: () => lock, lock };
}

function makeScriptApp(world) {
  const triggers = [];
  let uid = 1;
  const check = (fn) => {
    if (typeof world.context[fn] !== 'function') throw new Error('Fake trigger: no function ' + fn);
  };
  const add = (fn, type, extra) => {
    const t = Object.assign({ fn, type, id: String(uid++) }, extra);
    t.getHandlerFunction = () => t.fn;
    t.getUniqueId = () => t.id;
    t.getEventType = () => t.type;
    triggers.push(t);
    return t;
  };
  return {
    triggers,
    getProjectTriggers: () => triggers.slice(),
    deleteTrigger: (t) => { const i = triggers.indexOf(t); if (i >= 0) triggers.splice(i, 1); },
    newTrigger(fn) {
      check(fn);
      return {
        forSpreadsheet(ss) {
          if (ss !== world.ss) throw new Error('Fake trigger: wrong spreadsheet');
          return { onEdit: () => ({ create: () => add(fn, 'ON_EDIT') }), onOpen: () => ({ create: () => add(fn, 'ON_OPEN') }) };
        },
        timeBased() {
          return {
            everyMinutes(n) {
              if (![1, 5, 10, 15, 30].includes(n)) throw new Error('Fake trigger: everyMinutes(' + n + ') is not allowed');
              return { create: () => add(fn, 'CLOCK', { minutes: n }) };
            },
          };
        },
      };
    },
  };
}

function makeHtmlService(srcDir) {
  return {
    createHtmlOutputFromFile(name) {
      const file = path.join(srcDir, name + '.html');
      if (!fs.existsSync(file)) throw new Error('Fake HtmlService: no file ' + name + '.html');
      const out = {
        title: '',
        setTitle(t) { out.title = t; return out; },
        setWidth() { return out; },
        setHeight() { return out; },
        getContent: () => fs.readFileSync(file, 'utf8'),
      };
      return out;
    },
  };
}

/* ---------- Telegram ---------- */

class FakeTelegram {
  constructor() {
    this.bots = {};
    this.updates = [];
    this.updateId = 5000;
    this.msgId = 100;
    this.chats = {};
    this.errors = {};
    this.calls = [];
    this.answers = [];
  }
  addBot(token, username) { this.bots[token] = { username, id: 777000 + Object.keys(this.bots).length }; }
  reply(code, body) {
    const text = JSON.stringify(body);
    return { getResponseCode: () => code, getContentText: () => text };
  }
  fetch(url, opts) {
    const m = /^https:\/\/api\.telegram\.org\/bot([^/]+)\/(\w+)$/.exec(url);
    if (!m) throw new Error('Fake UrlFetchApp: unexpected URL ' + url);
    if (!opts || opts.method !== 'post' || opts.muteHttpExceptions !== true) throw new Error('Fake UrlFetchApp: expected a muted POST');
    const [, token, method] = m;
    const p = JSON.parse(opts.payload || '{}');
    this.calls.push({ method, p });
    const bot = this.bots[token];
    if (!bot) return this.reply(401, { ok: false, error_code: 401, description: 'Unauthorized' });
    const ok = (result) => this.reply(200, { ok: true, result });
    switch (method) {
      case 'getMe': return ok({ id: bot.id, is_bot: true, first_name: 'Bot', username: bot.username });
      case 'deleteWebhook': if (p.drop_pending_updates) this.updates = []; return ok(true);
      case 'setMyCommands': return ok(true);
      case 'getUpdates': {
        if (p.offset) this.updates = this.updates.filter((u) => u.update_id >= p.offset);
        return ok(this.updates.slice(0, p.limit || 100));
      }
      case 'sendMessage': {
        const err = this.errors[String(p.chat_id)];
        if (err) return this.reply(err.code, { ok: false, error_code: err.code, description: err.description, parameters: err.parameters });
        if (typeof p.text !== 'string' || !p.text) return this.reply(400, { ok: false, error_code: 400, description: 'Bad Request: message text is empty' });
        checkHtml(p.text);
        const msg = { message_id: ++this.msgId, chat: { id: p.chat_id }, text: p.text, reply_markup: p.reply_markup || null, edits: 0 };
        (this.chats[String(p.chat_id)] = this.chats[String(p.chat_id)] || []).push(msg);
        return ok({ message_id: msg.message_id, chat: { id: p.chat_id }, text: p.text });
      }
      case 'editMessageText': {
        const msg = (this.chats[String(p.chat_id)] || []).find((x) => x.message_id === p.message_id);
        if (!msg) return this.reply(400, { ok: false, error_code: 400, description: 'Bad Request: message to edit not found' });
        checkHtml(p.text);
        Object.assign(msg, { text: p.text, reply_markup: p.reply_markup, edits: msg.edits + 1 });
        return ok(true);
      }
      case 'editMessageReplyMarkup': {
        const msg = (this.chats[String(p.chat_id)] || []).find((x) => x.message_id === p.message_id);
        if (msg) msg.reply_markup = p.reply_markup;
        return ok(true);
      }
      case 'answerCallbackQuery': this.answers.push(p); return ok(true);
      default: return this.reply(404, { ok: false, error_code: 404, description: 'Not Found' });
    }
  }
  push(update) { update.update_id = ++this.updateId; this.updates.push(update); }
  userStart(user, code) {
    this.push({ message: { message_id: ++this.msgId, from: user, chat: { id: user.id, type: 'private' }, date: 0, text: code ? '/start ' + code : '/start' } });
  }
  userSay(user, text) {
    this.push({ message: { message_id: ++this.msgId, from: user, chat: { id: user.id, type: 'private' }, date: 0, text } });
  }
  userTap(user, msg, action) {
    const btn = msg.reply_markup.inline_keyboard.flat().find((b) => b.callback_data.split('|')[1] === action);
    if (!btn) throw new Error('No button ' + action + ' on message ' + msg.message_id);
    this.push({ callback_query: { id: 'cb' + (++this.msgId), from: user, message: { message_id: msg.message_id, chat: { id: user.id, type: 'private' }, text: msg.text }, data: btn.callback_data } });
  }
  messages(chatId) { return this.chats[String(chatId)] || []; }
  last(chatId) { const m = this.messages(chatId); return m[m.length - 1]; }
}

/** Telegram rejects badly nested or unknown HTML tags; check the few we use. */
function checkHtml(text) {
  const stack = [];
  const re = /<\/?([a-z-]+)[^>]*>/g;
  let m;
  while ((m = re.exec(text))) {
    const tag = m[1];
    if (!['b', 'i', 'u', 's', 'a', 'code', 'pre'].includes(tag)) throw new Error('Telegram would reject tag <' + tag + '>');
    if (m[0][1] === '/') {
      if (stack.pop() !== tag) throw new Error('Badly nested HTML in: ' + text);
    } else stack.push(tag);
  }
  if (stack.length) throw new Error('Unclosed HTML in: ' + text);
  if (/&(?!amp;|lt;|gt;|quot;)/.test(text)) throw new Error('Unescaped & in: ' + text);
}

module.exports = {
  makeClock, makeUtilities, makeSpreadsheetApp, makeProperties, makeLock, makeScriptApp, makeHtmlService,
  FakeSpreadsheet, FakeSheet, FakeTelegram, isoWithOffset, RealDate,
};
