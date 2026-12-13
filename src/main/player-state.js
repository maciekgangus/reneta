'use strict';

// Czyste funkcje do walidacji stanu odtwarzacza przysyłanego przez stronę.
// Strona jest treścią zdalną, więc niczemu, co stamtąd przychodzi, nie ufamy.

const STATUSES = ['playing', 'paused', 'stopped'];
const REPEAT_MODES = ['none', 'one', 'all'];
const COMMANDS = new Set([
  'play',
  'pause',
  'playPause',
  'stop',
  'next',
  'previous',
  'seekTo',
  'seekBy',
  'setVolume',
  'setShuffle',
  'setRepeat',
]);

function emptyState() {
  return {
    status: 'stopped',
    trackId: '',
    title: '',
    artist: '',
    album: '',
    artUrl: '',
    url: '',
    durationMs: 0,
    positionMs: 0,
    volume: 1,
    shuffle: false,
    repeat: 'none',
    canNext: false,
    canPrevious: false,
  };
}

function text(value, max = 512) {
  return typeof value === 'string' ? value.slice(0, max) : '';
}

function httpsUrl(value) {
  if (typeof value !== 'string' || value.length > 2048) return '';
  try {
    return new URL(value).protocol === 'https:' ? value : '';
  } catch {
    return '';
  }
}

function number(value, min, max, fallback) {
  return typeof value === 'number' && Number.isFinite(value) ? Math.min(max, Math.max(min, value)) : fallback;
}

const DAY_MS = 24 * 60 * 60 * 1000;

function sanitizeState(raw) {
  const input = raw && typeof raw === 'object' ? raw : {};
  const base = emptyState();
  const durationMs = Math.round(number(input.durationMs, 0, DAY_MS, 0));
  return {
    status: STATUSES.includes(input.status) ? input.status : base.status,
    trackId: text(input.trackId, 128),
    title: text(input.title),
    artist: text(input.artist),
    album: text(input.album),
    artUrl: httpsUrl(input.artUrl),
    url: httpsUrl(input.url),
    durationMs,
    positionMs: Math.round(number(input.positionMs, 0, durationMs || DAY_MS, 0)),
    volume: number(input.volume, 0, 1, base.volume),
    shuffle: input.shuffle === true,
    repeat: REPEAT_MODES.includes(input.repeat) ? input.repeat : base.repeat,
    canNext: input.canNext === true,
    canPrevious: input.canPrevious === true,
  };
}

/** Klucze, które różnią się między stanami (bez pozycji, ta zmienia się stale). */
function changedKeys(previous, next) {
  const changed = new Set();
  for (const key of Object.keys(next)) {
    if (key !== 'positionMs' && previous[key] !== next[key]) changed.add(key);
  }
  return changed;
}

module.exports = { STATUSES, REPEAT_MODES, COMMANDS, emptyState, sanitizeState, changedKeys };
