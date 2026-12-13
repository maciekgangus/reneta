'use strict';

const { APP_ID } = require('./constants');

const LOOP_TO_REPEAT = { None: 'none', Track: 'one', Playlist: 'all' };
const REPEAT_TO_LOOP = { none: 'None', one: 'Track', all: 'Playlist' };
const STATUS = { playing: 'Playing', paused: 'Paused', stopped: 'Stopped' };
const NO_TRACK = '/org/mpris/MediaPlayer2/TrackList/NoTrack';

function metadataOf(mpris, state) {
  if (!state.trackId && !state.title) return { 'mpris:trackid': NO_TRACK };
  const metadata = {
    'mpris:trackid': mpris.objectPath(`track/${state.trackId.replace(/[^A-Za-z0-9_]/g, '_') || '0'}`),
    'mpris:length': state.durationMs * 1000,
    'xesam:title': state.title,
    'xesam:artist': state.artist ? [state.artist] : [],
    'xesam:album': state.album,
  };
  if (state.artUrl) metadata['mpris:artUrl'] = state.artUrl;
  if (state.url) metadata['xesam:url'] = state.url;
  return metadata;
}

/**
 * Wystawia odtwarzacz na szynie sesji jako org.mpris.MediaPlayer2.reneta.
 * Zwraca null, gdy szyna D-Bus jest niedostępna (aplikacja działa wtedy bez MPRIS).
 */
function createMpris(hub, { onRaise, onQuit }) {
  let mpris;
  try {
    // Pakiet eksportuje klasę Player bezpośrednio (module.exports = Player).
    const Player = require('@jellybrick/mpris-service');
    mpris = new Player({
      name: 'reneta',
      identity: 'Reneta',
      desktopEntry: APP_ID,
      supportedUriSchemes: [],
      supportedMimeTypes: [],
      supportedInterfaces: ['player'],
    });
  } catch (error) {
    console.warn(`[mpris] wyłączone: ${error.message}`);
    return null;
  }

  mpris.on('error', (error) => console.warn(`[mpris] ${error && error.message ? error.message : error}`));

  mpris.canRaise = true;
  mpris.canQuit = true;
  mpris.canControl = true;
  mpris.minimumRate = 1;
  mpris.maximumRate = 1;
  mpris.getPosition = () => Math.round(hub.position() * 1000);

  mpris.on('raise', onRaise);
  mpris.on('quit', onQuit);
  mpris.on('play', () => hub.command('play'));
  mpris.on('pause', () => hub.command('pause'));
  mpris.on('playpause', () => hub.command('playPause'));
  mpris.on('stop', () => hub.command('stop'));
  mpris.on('next', () => hub.command('next'));
  mpris.on('previous', () => hub.command('previous'));
  // MPRIS liczy czas w mikrosekundach, strona w sekundach.
  mpris.on('seek', (offset) => hub.command('seekBy', Number(offset) / 1e6));
  mpris.on('position', ({ trackId, position }) => {
    // Żądanie dla utworu, który już się zmienił, jest nieaktualne (wymóg specyfikacji MPRIS).
    if (trackId !== metadataOf(mpris, hub.state)['mpris:trackid']) return;
    hub.command('seekTo', Number(position) / 1e6);
  });
  mpris.on('volume', (volume) => hub.command('setVolume', volume));
  mpris.on('shuffle', (shuffle) => hub.command('setShuffle', Boolean(shuffle)));
  mpris.on('loopStatus', (loop) => hub.command('setRepeat', LOOP_TO_REPEAT[loop] || 'none'));

  const sync = (changed) => {
    const state = hub.state;
    const has = (...keys) => !changed || keys.some((key) => changed.has(key));
    if (has('trackId', 'title', 'artist', 'album', 'artUrl', 'url', 'durationMs')) {
      mpris.metadata = metadataOf(mpris, state);
    }
    if (has('status')) mpris.playbackStatus = STATUS[state.status];
    if (has('volume')) mpris.volume = state.volume;
    if (has('shuffle')) mpris.shuffle = state.shuffle;
    if (has('repeat')) mpris.loopStatus = REPEAT_TO_LOOP[state.repeat];
    if (has('trackId', 'canNext', 'canPrevious', 'durationMs')) {
      const loaded = Boolean(state.trackId || state.title);
      mpris.canPlay = loaded;
      mpris.canPause = loaded;
      mpris.canSeek = loaded && state.durationMs > 0;
      mpris.canGoNext = state.canNext;
      mpris.canGoPrevious = state.canPrevious;
    }
  };

  sync(null);
  hub.on('change', sync);
  hub.on('seeked', (positionMs) => mpris.seeked(Math.round(positionMs * 1000)));
  return mpris;
}

module.exports = { createMpris, metadataOf };
