'use strict';

const assert = require('node:assert/strict');
const { test } = require('node:test');

const { classifyUrl, ALLOWED_PERMISSIONS } = require('../src/main/navigation');

test('strony Apple zostają w aplikacji', () => {
  assert.equal(classifyUrl('https://music.apple.com/pl/library'), 'internal');
  assert.equal(classifyUrl('https://idmsa.apple.com/appleauth/auth/signin'), 'internal');
});

test('zwykłe linki idą do przeglądarki systemowej', () => {
  assert.equal(classifyUrl('https://example.com/'), 'external');
  assert.equal(classifyUrl('http://music.apple.com/'), 'external');
  assert.equal(classifyUrl('https://music.apple.com.evil.example/'), 'external');
});

test('pozostałe schematy są odrzucane', () => {
  for (const url of ['file:///etc/passwd', 'mailto:someone@example.com', 'javascript:alert(1)', 'data:text/html,x', 'smb://host/share', 'itms://x', '']) {
    assert.equal(classifyUrl(url), 'deny', url);
  }
});

test('strona nie dostaje mikrofonu, kamery, lokalizacji ani powiadomień', () => {
  for (const permission of ['media', 'geolocation', 'notifications', 'clipboard-read', 'display-capture', 'openExternal']) {
    assert.equal(ALLOWED_PERMISSIONS.has(permission), false, permission);
  }
  assert.equal(ALLOWED_PERMISSIONS.has('mediaKeySystem'), true);
});
