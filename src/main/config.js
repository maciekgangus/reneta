'use strict';

const fs = require('node:fs');
const path = require('node:path');

const OZONE_PLATFORMS = ['auto', 'wayland', 'x11'];

const DEFAULTS = Object.freeze({
  // Strona startowa. Musi być w domenie apple.com.
  startUrl: 'https://music.apple.com/',
  // false = okno bez ramki z własnymi przyciskami, true = ramka systemowa.
  frame: false,
  // Zamknięcie okna chowa aplikację do zasobnika zamiast ją kończyć.
  closeToTray: true,
  // Uruchamianie z sesją, ukryte w zasobniku (tylko zainstalowana paczka).
  autostart: true,
  // auto | wayland | x11. "x11" wymusza XWayland (awaryjnie, np. NVIDIA).
  ozonePlatform: 'auto',
  // Wyłącza akcelerację GPU (awaryjnie przy migotaniu lub czarnym oknie).
  disableGpu: false,
  // Skróty globalne. Pusty napis wyłącza dany skrót.
  globalShortcuts: Object.freeze({
    playPause: 'Ctrl+Alt+P',
    next: 'Ctrl+Alt+.',
    previous: 'Ctrl+Alt+,',
    toggleWindow: 'Ctrl+Alt+M',
    miniPlayer: 'Ctrl+Alt+N',
  }),
});

function isAppleUrl(value) {
  try {
    const url = new URL(value);
    return url.protocol === 'https:' && (url.hostname === 'apple.com' || url.hostname.endsWith('.apple.com'));
  } catch {
    return false;
  }
}

/** Zwraca kompletną konfigurację; nieznane lub błędne pola zastępuje domyślnymi. */
function sanitize(raw) {
  const input = raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : {};
  const bool = (key) => (typeof input[key] === 'boolean' ? input[key] : DEFAULTS[key]);

  const shortcuts = {};
  const rawShortcuts =
    input.globalShortcuts && typeof input.globalShortcuts === 'object' ? input.globalShortcuts : {};
  for (const [action, fallback] of Object.entries(DEFAULTS.globalShortcuts)) {
    const value = rawShortcuts[action];
    shortcuts[action] = typeof value === 'string' && value.length <= 64 ? value.trim() : fallback;
  }

  return {
    startUrl: isAppleUrl(input.startUrl) ? input.startUrl : DEFAULTS.startUrl,
    frame: bool('frame'),
    closeToTray: bool('closeToTray'),
    autostart: bool('autostart'),
    ozonePlatform: OZONE_PLATFORMS.includes(input.ozonePlatform) ? input.ozonePlatform : DEFAULTS.ozonePlatform,
    disableGpu: bool('disableGpu'),
    globalShortcuts: shortcuts,
  };
}

function writeJson(file, data) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  const tmp = `${file}.tmp`;
  fs.writeFileSync(tmp, `${JSON.stringify(data, null, 2)}\n`);
  fs.renameSync(tmp, file);
}

/**
 * Wczytuje config.json. Brakujący plik tworzy z wartościami domyślnymi,
 * a uszkodzonego nie nadpisuje (użytkownik może go poprawić).
 */
function load(file) {
  let text;
  try {
    text = fs.readFileSync(file, 'utf8');
  } catch (error) {
    if (error.code !== 'ENOENT') console.warn(`[config] nie można odczytać ${file}: ${error.message}`);
    const config = sanitize({});
    if (error.code === 'ENOENT') {
      try {
        writeJson(file, config);
      } catch (writeError) {
        console.warn(`[config] nie można utworzyć ${file}: ${writeError.message}`);
      }
    }
    return config;
  }
  try {
    return sanitize(JSON.parse(text));
  } catch (error) {
    console.warn(`[config] błąd składni w ${file}, używam ustawień domyślnych: ${error.message}`);
    return sanitize({});
  }
}

function save(file, config) {
  try {
    writeJson(file, sanitize(config));
  } catch (error) {
    console.warn(`[config] nie można zapisać ${file}: ${error.message}`);
  }
}

/** Mały plik stanu (rozmiar okna, położenie mini odtwarzacza), osobny od ręcznie edytowanego configu. */
function loadState(file) {
  try {
    const raw = JSON.parse(fs.readFileSync(file, 'utf8'));
    const size = (value, min, fallback) =>
      Number.isInteger(value) && value >= min && value <= 16384 ? value : fallback;
    return {
      width: size(raw.width, 480, 1200),
      height: size(raw.height, 400, 800),
      maximized: raw.maximized === true,
      mini:
        raw.mini && Number.isInteger(raw.mini.x) && Number.isInteger(raw.mini.y)
          ? { x: raw.mini.x, y: raw.mini.y }
          : null,
    };
  } catch {
    return { width: 1200, height: 800, maximized: false, mini: null };
  }
}

function saveState(file, state) {
  try {
    writeJson(file, state);
  } catch (error) {
    console.warn(`[config] nie można zapisać ${file}: ${error.message}`);
  }
}

module.exports = { DEFAULTS, OZONE_PLATFORMS, isAppleUrl, sanitize, load, save, loadState, saveState };
