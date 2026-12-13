'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { test } = require('node:test');

const config = require('../src/main/config');

test('sanitize uzupełnia brakujące pola wartościami domyślnymi', () => {
  assert.deepEqual(config.sanitize({}), {
    startUrl: 'https://music.apple.com/',
    frame: false,
    closeToTray: true,
    autostart: true,
    ozonePlatform: 'auto',
    disableGpu: false,
    globalShortcuts: {
      playPause: 'Ctrl+Alt+P',
      next: 'Ctrl+Alt+.',
      previous: 'Ctrl+Alt+,',
      toggleWindow: 'Ctrl+Alt+M',
      miniPlayer: 'Ctrl+Alt+N',
    },
  });
});

test('sanitize odrzuca błędne typy i nieznane wartości', () => {
  const result = config.sanitize({
    startUrl: 'https://evil.example/',
    frame: 'yes',
    ozonePlatform: 'windows',
    disableGpu: true,
    globalShortcuts: { playPause: '', next: 42, extra: 'Ctrl+X' },
  });
  assert.equal(result.startUrl, 'https://music.apple.com/');
  assert.equal(result.frame, false);
  assert.equal(result.ozonePlatform, 'auto');
  assert.equal(result.disableGpu, true);
  assert.equal(result.globalShortcuts.playPause, '', 'pusty napis wyłącza skrót');
  assert.equal(result.globalShortcuts.next, 'Ctrl+Alt+.');
  assert.equal('extra' in result.globalShortcuts, false);
});

test('isAppleUrl przyjmuje tylko https w domenie apple.com', () => {
  assert.equal(config.isAppleUrl('https://music.apple.com/pl/browse'), true);
  assert.equal(config.isAppleUrl('https://idmsa.apple.com/appleauth/auth'), true);
  assert.equal(config.isAppleUrl('https://apple.com/'), true);
  assert.equal(config.isAppleUrl('http://music.apple.com/'), false);
  assert.equal(config.isAppleUrl('https://music.apple.com.evil.example/'), false);
  assert.equal(config.isAppleUrl('https://notapple.com/'), false);
  assert.equal(config.isAppleUrl('https://evil.example/?x=.apple.com'), false);
  assert.equal(config.isAppleUrl('https://user@evil.example#@music.apple.com'), false);
  assert.equal(config.isAppleUrl('javascript:alert(1)'), false);
  assert.equal(config.isAppleUrl('nonsense'), false);
});

test('load tworzy brakujący plik i nie nadpisuje uszkodzonego', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'reneta-test-'));
  try {
    const file = path.join(dir, 'nested', 'config.json');
    assert.equal(config.load(file).closeToTray, true);
    assert.equal(JSON.parse(fs.readFileSync(file, 'utf8')).ozonePlatform, 'auto');

    fs.writeFileSync(file, '{ to nie jest json');
    assert.equal(config.load(file).frame, false);
    assert.equal(fs.readFileSync(file, 'utf8'), '{ to nie jest json');

    config.save(file, { ...config.sanitize({}), frame: true });
    assert.equal(config.load(file).frame, true);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('loadState ogranicza rozmiar okna i położenie mini odtwarzacza do sensownych wartości', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'reneta-test-'));
  try {
    const file = path.join(dir, 'window-state.json');
    assert.deepEqual(config.loadState(file), { width: 1200, height: 800, maximized: false, mini: null });
    fs.writeFileSync(file, JSON.stringify({ width: 10, height: 999999, maximized: true, mini: { x: '5', y: 2 } }));
    assert.deepEqual(config.loadState(file), { width: 1200, height: 800, maximized: true, mini: null });
    config.saveState(file, { width: 900, height: 700, maximized: false, mini: { x: 1500, y: -20 } });
    assert.deepEqual(config.loadState(file), { width: 900, height: 700, maximized: false, mini: { x: 1500, y: -20 } });
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});
