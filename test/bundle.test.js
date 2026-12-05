'use strict';
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const { outputs } = require('../tools/build');

test('install/ matches src/ (run "npm run build" after changing src/)', () => {
  const files = outputs();
  Object.keys(files).forEach((name) => {
    const p = path.join(__dirname, '..', 'install', name);
    assert.ok(fs.existsSync(p), 'missing install/' + name);
    assert.equal(fs.readFileSync(p, 'utf8').replace(/\r\n/g, '\n'), files[name], 'install/' + name + ' is out of date');
  });
});

test('the one-file bundle loads and has every entry point', () => {
  const ctx = vm.createContext({ console });
  vm.runInContext(outputs()['TaskNudge.gs'], ctx, { filename: 'TaskNudge.gs' });
  ['onOpen', 'handleEdit', 'tick', 'tnMenuSetup', 'tnGetStatus', 'tnConnectBot', 'tnSaveBasics'].forEach((fn) => {
    assert.equal(typeof ctx[fn], 'function', fn);
  });
  // Lets the 2-file paste install (no appsscript.json) keep "this spreadsheet only" (D-019).
  assert.match(outputs()['TaskNudge.gs'], /\/\*\* @OnlyCurrentDoc \*\//);
  const manifest = JSON.parse(outputs()['appsscript.json']);
  assert.equal(manifest.runtimeVersion, 'V8');
  assert.equal(manifest.oauthScopes.length, 4);
});
