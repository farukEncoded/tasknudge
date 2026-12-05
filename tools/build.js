/**
 * Builds install/ from src/: the files anyone can paste into the Apps Script editor
 * (TaskNudge.gs and Sidebar.html; appsscript.json is optional, see D-019).
 *
 *   npm run build            writes install/TaskNudge.gs, install/Sidebar.html, install/appsscript.json
 *   node tools/build.js --check   fails if install/ is out of date (used by the tests)
 */
'use strict';
const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..');
const SRC = path.join(ROOT, 'src');
const OUT = path.join(ROOT, 'install');

function version() {
  const m = /VERSION:\s*'([^']+)'/.exec(fs.readFileSync(path.join(SRC, 'Config.js'), 'utf8'));
  return m ? m[1] : '0.0.0';
}

function bundle() {
  const files = fs.readdirSync(SRC).filter((f) => f.endsWith('.js')).sort();
  files.splice(files.indexOf('Config.js'), 1);
  files.unshift('Config.js');
  const head = [
    '/**',
    ' * TaskNudge ' + version() + ': Telegram task reminders from a Google Sheet.',
    ' * MIT License.',
    ' *',
    ' * HOW TO INSTALL: in your Google Sheet open Extensions → Apps Script, replace everything',
    ' * in Code.gs with this whole file, add an HTML file named "Sidebar" (see Sidebar.html),',
    ' * save, reload the sheet, and use the menu 🔔 TaskNudge → Setup & status.',
    ' *',
    ' * This file is generated from src/ by "npm run build". Edit src/, not this file.',
    ' */',
    '',
  ].join('\n');
  const body = files.map((f) => {
    const code = fs.readFileSync(path.join(SRC, f), 'utf8').replace(/\r\n/g, '\n').trimEnd();
    return '/* ===== ' + f + ' ===== */\n\n' + code + '\n';
  }).join('\n');
  return head + body;
}

function outputs() {
  return {
    'TaskNudge.gs': bundle(),
    'Sidebar.html': fs.readFileSync(path.join(SRC, 'Sidebar.html'), 'utf8').replace(/\r\n/g, '\n'),
    'appsscript.json': fs.readFileSync(path.join(SRC, 'appsscript.json'), 'utf8').replace(/\r\n/g, '\n'),
  };
}

function main() {
  const check = process.argv.includes('--check');
  const files = outputs();
  const stale = [];
  if (!check && !fs.existsSync(OUT)) fs.mkdirSync(OUT);
  Object.keys(files).forEach((name) => {
    const p = path.join(OUT, name);
    const cur = fs.existsSync(p) ? fs.readFileSync(p, 'utf8').replace(/\r\n/g, '\n') : null;
    if (cur === files[name]) return;
    if (check) stale.push(name);
    else fs.writeFileSync(p, files[name]);
  });
  if (check && stale.length) {
    console.error('install/ is out of date (' + stale.join(', ') + '). Run: npm run build');
    process.exit(1);
  }
  if (!check) console.log('Built install/ for TaskNudge ' + version());
}

if (require.main === module) main();
module.exports = { outputs };
