'use strict';

const assert = require('node:assert/strict');
const { test } = require('node:test');

const { sanitizeState, changedKeys, emptyState } = require('../src/main/player-state');
const { metadataOf } = require('../src/main/mpris');
const { entryFor, quoteExec } = require('../src/main/autostart');

test('sanitizeState przepuszcza poprawny stan', () => {
  const state = sanitizeState({
    status: 'playing',
    trackId: '123',
    title: 'Tytuł',
    artist: 'Artysta',
    album: 'Album',
    artUrl: 'https://is1-ssl.mzstatic.com/a/512x512bb.jpg',
    url: 'https://music.apple.com/pl/album/x/1?i=123',
    durationMs: 200000,
    positionMs: 1500.4,
    volume: 0.5,
    shuffle: true,
    repeat: 'all',
    canNext: true,
    canPrevious: true,
  });
  assert.equal(state.status, 'playing');
  assert.equal(state.positionMs, 1500);
  assert.equal(state.repeat, 'all');
  assert.equal(state.shuffle, true);
});

test('sanitizeState nie ufa danym ze strony', () => {
  const state = sanitizeState({
    status: 'exploding',
    trackId: { toString: () => 'x' },
    title: 'a'.repeat(5000),
    artUrl: 'file:///etc/passwd',
    url: 'javascript:alert(1)',
    durationMs: Infinity,
    positionMs: -5,
    volume: 7,
    shuffle: 'yes',
    repeat: 'forever',
  });
  assert.equal(state.status, 'stopped');
  assert.equal(state.trackId, '');
  assert.equal(state.title.length, 512);
  assert.equal(state.artUrl, '');
  assert.equal(state.url, '');
  assert.equal(state.durationMs, 0);
  assert.equal(state.positionMs, 0);
  assert.equal(state.volume, 1);
  assert.equal(state.shuffle, false);
  assert.equal(state.repeat, 'none');
  assert.deepEqual(sanitizeState(null), emptyState());
  assert.deepEqual(sanitizeState('tekst'), emptyState());
});

test('pozycja nie wychodzi poza długość utworu', () => {
  assert.equal(sanitizeState({ durationMs: 1000, positionMs: 5000 }).positionMs, 1000);
});

test('changedKeys pomija pozycję', () => {
  const a = emptyState();
  const b = { ...a, positionMs: 5000 };
  assert.equal(changedKeys(a, b).size, 0);
  assert.deepEqual([...changedKeys(a, { ...b, status: 'playing', title: 'X' })].sort(), ['status', 'title']);
});

test('metadataOf buduje poprawną ścieżkę obiektu D-Bus', () => {
  const mpris = { objectPath: (sub) => `/org/node/mediaplayer/reneta/${sub}` };
  const metadata = metadataOf(mpris, { ...emptyState(), trackId: 'pl.u-AB/12', title: 'T', artist: 'A', durationMs: 1000 });
  assert.equal(metadata['mpris:trackid'], '/org/node/mediaplayer/reneta/track/pl_u_AB_12');
  assert.equal(metadata['mpris:length'], 1000000);
  assert.deepEqual(metadata['xesam:artist'], ['A']);
  assert.equal('mpris:artUrl' in metadata, false);
  assert.deepEqual(metadataOf(mpris, emptyState()), { 'mpris:trackid': '/org/mpris/MediaPlayer2/TrackList/NoTrack' });
});

test('wpis autostartu cytuje ścieżkę i startuje w ukryciu', () => {
  assert.equal(quoteExec('/opt/Reneta/reneta'), '"/opt/Reneta/reneta"');
  assert.equal(quoteExec('/opt/My "App" $1/100%'), '"/opt/My \\"App\\" \\$1/100%%"');
  const entry = entryFor('/opt/Reneta/reneta');
  assert.match(entry, /^Exec="\/opt\/Reneta\/reneta" --hidden$/m);
  assert.match(entry, /^Type=Application$/m);
});
