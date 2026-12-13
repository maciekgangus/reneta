'use strict';

// Strona mini odtwarzacza. Stan przychodzi z procesu głównego (window.renetaMini),
// a pozycja w utworze jest między aktualizacjami doliczana lokalnie.

(() => {
  const host = window.renetaMini;
  const byId = (id) => document.getElementById(id);
  const backdrop = byId('backdrop');
  const cover = byId('cover');
  const title = byId('title');
  const subtitle = byId('subtitle');
  const previous = byId('previous');
  const play = byId('play');
  const next = byId('next');
  const elapsed = byId('elapsed');
  const remaining = byId('remaining');
  const seek = byId('seek');

  const SEEK_STEPS = Number(seek.max);
  const TICK_MS = 500;

  let state = null;
  let basePosition = 0;
  let baseAt = 0;
  let dragging = false;
  let timer = null;

  function format(ms) {
    const total = Math.max(0, Math.floor(ms / 1000));
    const hours = Math.floor(total / 3600);
    const minutes = Math.floor((total % 3600) / 60);
    const seconds = String(total % 60).padStart(2, '0');
    return hours > 0 ? `${hours}:${String(minutes).padStart(2, '0')}:${seconds}` : `${minutes}:${seconds}`;
  }

  function position() {
    if (!state) return 0;
    if (state.status !== 'playing') return basePosition;
    const estimate = basePosition + (performance.now() - baseAt);
    return state.durationMs > 0 ? Math.min(estimate, state.durationMs) : estimate;
  }

  /** Pozycja wskazana suwakiem, w ms. */
  function seekPosition() {
    return (Number(seek.value) / SEEK_STEPS) * state.durationMs;
  }

  function renderTime(ms) {
    const duration = state.durationMs;
    elapsed.textContent = format(ms);
    remaining.textContent = duration > 0 ? `-${format(duration - ms)}` : '';
    if (!dragging) seek.value = String(duration > 0 ? Math.round((ms / duration) * SEEK_STEPS) : 0);
    seek.style.setProperty('--fill', `${(Number(seek.value) / SEEK_STEPS) * 100}%`);
  }

  function setArtwork(url) {
    if (typeof url === 'string' && url.startsWith('https://')) {
      cover.src = url;
      backdrop.src = url;
    } else {
      for (const image of [cover, backdrop]) {
        image.hidden = true;
        image.removeAttribute('src');
      }
    }
  }
  for (const image of [cover, backdrop]) {
    image.addEventListener('load', () => {
      image.hidden = false;
    });
    image.addEventListener('error', () => {
      image.hidden = true;
    });
  }

  function schedule() {
    const running = Boolean(state) && state.status === 'playing' && !document.hidden;
    if (running && !timer) {
      timer = setInterval(() => {
        if (!dragging) renderTime(position());
      }, TICK_MS);
    } else if (!running && timer) {
      clearInterval(timer);
      timer = null;
    }
  }

  function apply(nextState) {
    if (!nextState) return;
    const artChanged = !state || state.artUrl !== nextState.artUrl;
    state = nextState;
    basePosition = nextState.positionMs;
    baseAt = performance.now();

    const loaded = Boolean(state.title);
    const playing = state.status === 'playing';
    document.body.classList.toggle('is-playing', playing);

    title.textContent = loaded ? state.title : 'Nic nie gra';
    subtitle.textContent = loaded
      ? [state.artist, state.album].filter(Boolean).join(' — ')
      : 'Wybierz muzykę w pełnym oknie';
    if (artChanged) setArtwork(state.artUrl);

    play.disabled = !loaded;
    play.title = playing ? 'Pauza' : 'Odtwarzaj';
    play.setAttribute('aria-label', play.title);
    previous.disabled = !state.canPrevious;
    next.disabled = !state.canNext;

    seek.disabled = !(state.durationMs > 0);
    if (seek.disabled) dragging = false;
    if (!dragging) renderTime(position());
    schedule();
  }

  previous.addEventListener('click', () => host.command('previous'));
  play.addEventListener('click', () => host.command('playPause'));
  next.addEventListener('click', () => host.command('next'));
  byId('expand').addEventListener('click', () => host.action('expand'));
  byId('close').addEventListener('click', () => host.action('close'));

  // Podczas przeciągania suwak pokazuje wskazany czas; przewinięcie idzie po puszczeniu.
  seek.addEventListener('input', () => {
    if (!state) return;
    dragging = true;
    renderTime(seekPosition());
  });
  seek.addEventListener('change', () => {
    if (!state) return;
    dragging = false;
    basePosition = seekPosition();
    baseAt = performance.now();
    host.command('seekTo', basePosition / 1000);
    renderTime(basePosition);
  });
  seek.addEventListener('blur', () => {
    dragging = false;
  });

  document.addEventListener('keydown', (event) => {
    if (event.key !== ' ' || event.ctrlKey || event.altKey || event.metaKey) return;
    if (event.target instanceof HTMLButtonElement) return;
    event.preventDefault();
    if (!event.repeat && !play.disabled) host.command('playPause');
  });

  // Po powrocie z tła pozycja mogła się rozjechać, więc stan jest pobierany od nowa.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) schedule();
    else host.getState().then(apply);
  });

  host.onState(apply);
  host.getState().then(apply);
})();
