// Mostek do MusicKit JS. Działa w świecie strony music.apple.com (nie w preloadzie),
// bo tylko stąd widać window.MusicKit. Stan wysyła przez window.renetaHost.publish(),
// polecenia przyjmuje przez window.__renetaControl().
(() => {
  'use strict';
  if (window.__renetaBridge) return;
  window.__renetaBridge = true;

  const host = window.renetaHost;
  if (!host || typeof host.publish !== 'function') return;

  const TIME_INTERVAL_MS = 1000;
  const TRANSIENT = ['loading', 'seeking', 'waiting', 'stalled'];
  const REPEAT = ['none', 'one', 'all'];

  let music = null;
  let lastStatus = 'stopped';
  let lastTimePublish = 0;
  let scheduled = false;

  function statusOf(instance) {
    const states = window.MusicKit.PlaybackStates || {};
    const name = states[instance.playbackState];
    if (name === 'playing') return 'playing';
    if (name === 'paused') return 'paused';
    // Stany przejściowe (buforowanie, przewijanie) nie zmieniają statusu.
    if (TRANSIENT.includes(name)) return lastStatus === 'stopped' ? 'paused' : lastStatus;
    return 'stopped';
  }

  function artworkUrl(item) {
    const artwork = item.artwork || (item.attributes && item.attributes.artwork);
    if (!artwork || typeof artwork.url !== 'string') return '';
    return artwork.url.replace('{w}', '512').replace('{h}', '512').replace('{f}', 'jpg').replace('{c}', 'bb');
  }

  function snapshot() {
    const item = music.nowPlayingItem;
    const status = item ? statusOf(music) : 'stopped';
    lastStatus = status;
    const attributes = (item && item.attributes) || {};
    const durationMs =
      (item && item.playbackDuration) || attributes.durationInMillis || (music.currentPlaybackDuration || 0) * 1000;
    return {
      status,
      trackId: item ? String(item.id || '') : '',
      title: item ? item.title || attributes.name || '' : '',
      artist: item ? item.artistName || attributes.artistName || '' : '',
      album: item ? item.albumName || attributes.albumName || '' : '',
      artUrl: item ? artworkUrl(item) : '',
      url: typeof attributes.url === 'string' ? attributes.url : '',
      durationMs: Number(durationMs) || 0,
      positionMs: (Number(music.currentPlaybackTime) || 0) * 1000,
      volume: Number(music.volume),
      shuffle: Number(music.shuffleMode) !== 0,
      repeat: REPEAT[Number(music.repeatMode)] || 'none',
      canNext: Boolean(item),
      canPrevious: Boolean(item),
    };
  }

  function publishNow() {
    scheduled = false;
    lastTimePublish = Date.now();
    try {
      host.publish(snapshot());
    } catch (error) {
      console.warn('[reneta] publish failed', error);
    }
  }

  // Kilka zdarzeń naraz (np. zmiana utworu) składa się w jedną wiadomość.
  function publishSoon() {
    if (scheduled) return;
    scheduled = true;
    queueMicrotask(publishNow);
  }

  function onTime() {
    if (Date.now() - lastTimePublish >= TIME_INTERVAL_MS) publishSoon();
  }

  function attach(instance) {
    music = instance;
    const immediate = [
      'playbackStateDidChange',
      'nowPlayingItemDidChange',
      'playbackDurationDidChange',
      'playbackVolumeDidChange',
      'shuffleModeDidChange',
      'repeatModeDidChange',
      'queueItemsDidChange',
      'queuePositionDidChange',
    ];
    for (const name of immediate) music.addEventListener(name, publishSoon);
    music.addEventListener('playbackTimeDidChange', onTime);
    publishSoon();
  }

  function tryAttach() {
    if (music) return true;
    try {
      const kit = window.MusicKit;
      const instance = kit && typeof kit.getInstance === 'function' ? kit.getInstance() : null;
      if (!instance || typeof instance.addEventListener !== 'function') return false;
      attach(instance);
      return true;
    } catch {
      return false; // MusicKit jeszcze nieskonfigurowany
    }
  }

  if (!tryAttach()) {
    document.addEventListener('musickitloaded', () => tryAttach());
    const timer = setInterval(() => {
      if (tryAttach()) clearInterval(timer);
    }, 1000);
  }

  const clamp = (value, min, max) => Math.min(max, Math.max(min, Number(value) || 0));
  const quiet = (result) => {
    if (result && typeof result.catch === 'function') result.catch(() => {});
  };

  window.__renetaControl = (command, value) => {
    if (!music) return;
    const duration = Number(music.currentPlaybackDuration) || 0;
    try {
      switch (command) {
        case 'play':
          return quiet(music.play());
        case 'pause':
          return quiet(music.pause());
        case 'playPause':
          return quiet(music.isPlaying ? music.pause() : music.play());
        case 'stop':
          return quiet(music.stop());
        case 'next':
          return quiet(music.skipToNextItem());
        case 'previous':
          return quiet(music.skipToPreviousItem());
        case 'seekTo':
          return quiet(music.seekToTime(clamp(value, 0, duration)));
        case 'seekBy':
          return quiet(music.seekToTime(clamp((Number(music.currentPlaybackTime) || 0) + Number(value), 0, duration)));
        case 'setVolume':
          music.volume = clamp(value, 0, 1);
          return;
        case 'setShuffle':
          music.shuffleMode = value ? 1 : 0;
          return;
        case 'setRepeat':
          music.repeatMode = Math.max(0, REPEAT.indexOf(value));
          return;
      }
    } catch (error) {
      console.warn('[reneta] command failed', command, error);
    }
  };
})();
