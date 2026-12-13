'use strict';

const { shell } = require('electron');
const { isAppleUrl } = require('./config');

// Strona może wywołać nawigację bez kliknięcia użytkownika, więc na zewnątrz
// wypuszczamy tylko zwykłe adresy WWW (bez mailto: i schematów innych aplikacji).
const EXTERNAL_PROTOCOLS = new Set(['https:', 'http:']);

/**
 * Decyduje, co zrobić z adresem:
 *  - "internal": strona Apple, zostaje w aplikacji,
 *  - "external": zwykły link, otwiera go przeglądarka systemowa,
 *  - "deny": wszystko inne (file:, javascript:, mailto:, własne schematy).
 */
function classifyUrl(value) {
  if (isAppleUrl(value)) return 'internal';
  try {
    return EXTERNAL_PROTOCOLS.has(new URL(value).protocol) ? 'external' : 'deny';
  } catch {
    return 'deny';
  }
}

function openExternal(url) {
  shell.openExternal(url).catch((error) => console.warn(`[nav] nie można otworzyć ${url}: ${error.message}`));
}

/** Podpina zasady nawigacji do każdego webContents (okno główne i popupy logowania). */
function guardWebContents(contents) {
  const onNavigate = (event, url) => {
    const verdict = classifyUrl(url);
    if (verdict === 'internal') return;
    event.preventDefault();
    if (verdict === 'external') openExternal(url);
  };
  contents.on('will-navigate', onNavigate);
  contents.on('will-redirect', (event, url) => {
    if (event.isMainFrame) onNavigate(event, url);
  });

  contents.on('will-attach-webview', (event) => event.preventDefault());

  contents.setWindowOpenHandler(({ url }) => {
    const verdict = classifyUrl(url);
    if (verdict === 'external') openExternal(url);
    if (verdict !== 'internal') return { action: 'deny' };
    return {
      action: 'allow',
      overrideBrowserWindowOptions: {
        frame: true,
        autoHideMenuBar: true,
        width: 520,
        height: 720,
        webPreferences: { contextIsolation: true, sandbox: true, nodeIntegration: false },
      },
    };
  });
}

// Uprawnienia, o które strona Apple może poprosić. Reszta (mikrofon, kamera,
// lokalizacja, powiadomienia...) jest odrzucana.
const ALLOWED_PERMISSIONS = new Set([
  'mediaKeySystem',
  'fullscreen',
  'clipboard-sanitized-write',
  'storage-access',
  'top-level-storage-access',
]);

function guardSession(session) {
  session.setPermissionRequestHandler((contents, permission, callback, details) => {
    const origin = details.requestingUrl || contents?.getURL() || '';
    callback(ALLOWED_PERMISSIONS.has(permission) && isAppleUrl(origin));
  });
}

module.exports = { classifyUrl, guardWebContents, guardSession, ALLOWED_PERMISSIONS };
