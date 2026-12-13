'use strict';

const { BrowserWindow, ipcMain, nativeTheme } = require('electron');
const { isAppleUrl } = require('./config');
const { ICON, PRELOAD } = require('./constants');

const WINDOW_ACTIONS = new Set(['mini', 'minimize', 'maximize', 'close']);
const ERR_ABORTED = -3; // nawigacja przerwana przez kolejną, to nie błąd sieci
const RETRY_MIN_MS = 3000;
const RETRY_MAX_MS = 60000;

/**
 * Tworzy okno główne.
 *
 * @param {object} options
 * @param {object} options.config
 * @param {{width: number, height: number, maximized: boolean}} options.state
 * @param {boolean} options.hidden start bez pokazywania okna (autostart)
 * @param {(state: object) => void} options.onStateChange zapis rozmiaru okna
 * @param {() => boolean} options.shouldClose false = zamknięcie ma tylko schować okno
 * @param {() => void} options.onCloseRequest wywoływane zamiast zamknięcia
 */
function createMainWindow({ config, state, hidden, onStateChange, shouldClose, onCloseRequest }) {
  const win = new BrowserWindow({
    width: state.width,
    height: state.height,
    minWidth: 480,
    minHeight: 400,
    show: false,
    // Przy starcie w ukryciu strona ma od razu wiedzieć, że jest niewidoczna
    // (nie rysuje się na darmo). Kosztem jest brak zdarzenia ready-to-show,
    // którego w tym trybie i tak nie potrzebujemy.
    paintWhenInitiallyHidden: !hidden,
    frame: config.frame,
    autoHideMenuBar: true,
    title: 'Reneta',
    icon: ICON,
    backgroundColor: nativeTheme.shouldUseDarkColors ? '#1f1f1f' : '#ffffff',
    webPreferences: {
      preload: PRELOAD,
      contextIsolation: true,
      sandbox: true,
      nodeIntegration: false,
      webviewTag: false,
      spellcheck: false,
    },
  });

  // maximize() pokazuje okno, więc przy starcie w ukryciu czeka na pierwsze pokazanie.
  const wasMaximized = state.maximized;
  if (hidden) {
    win.once('show', () => {
      if (wasMaximized) win.maximize();
    });
  } else {
    win.once('ready-to-show', () => {
      if (wasMaximized) win.maximize();
      win.show();
    });
  }

  let saveTimer = null;
  const saveState = () => {
    clearTimeout(saveTimer);
    saveTimer = setTimeout(() => {
      if (win.isDestroyed()) return;
      const maximized = win.isMaximized();
      const [width, height] = maximized ? [state.width, state.height] : win.getSize();
      state = { width, height, maximized };
      onStateChange(state);
    }, 400);
  };
  win.on('resize', saveState);
  win.on('maximize', saveState);
  win.on('unmaximize', saveState);

  win.on('close', (event) => {
    if (shouldClose()) return;
    event.preventDefault();
    onCloseRequest();
  });
  win.on('closed', () => {
    clearTimeout(saveTimer);
    clearTimeout(retryTimer);
  });

  // Brak sieci przy starcie (typowe przy autostarcie, zanim połączy się Wi-Fi)
  // zostawiłby puste okno, więc ładowanie jest ponawiane z rosnącym odstępem.
  let retryDelay = RETRY_MIN_MS;
  let retryTimer = null;
  let loadFailed = false;
  win.webContents.on('did-start-loading', () => {
    loadFailed = false;
  });
  win.webContents.on('did-fail-load', (_event, errorCode, errorDescription, validatedUrl, isMainFrame) => {
    if (!isMainFrame || errorCode === ERR_ABORTED) return;
    loadFailed = true;
    console.warn(`[okno] ładowanie nie powiodło się (${errorDescription}), ponowienie za ${retryDelay / 1000} s`);
    clearTimeout(retryTimer);
    retryTimer = setTimeout(() => {
      if (win.isDestroyed()) return;
      win.webContents.loadURL(isAppleUrl(validatedUrl) ? validatedUrl : config.startUrl).catch(() => {});
    }, retryDelay);
    retryDelay = Math.min(retryDelay * 2, RETRY_MAX_MS);
  });
  // did-finish-load przychodzi także po nieudanym ładowaniu, stąd flaga.
  win.webContents.on('did-finish-load', () => {
    if (!loadFailed) retryDelay = RETRY_MIN_MS;
  });

  // Strona potrafi blokować zamknięcie przez beforeunload (np. w trakcie odtwarzania).
  // Electron nie pokazuje wtedy żadnego pytania, tylko po cichu anuluje zamknięcie,
  // więc "Zakończ" i przeładowanie strony przestałyby działać.
  win.webContents.on('will-prevent-unload', (event) => event.preventDefault());

  // Tytuł okna zostaje "Reneta" niezależnie od tytułu strony.
  win.on('page-title-updated', (event) => event.preventDefault());

  return win;
}

/** Obsługa przycisków okna rysowanych przez preload (tylko okno główne bez ramki). */
function registerWindowIpc(getMainWindow, config, onMini) {
  const fromMain = (event) => {
    const win = getMainWindow();
    return win && !win.isDestroyed() && event.sender === win.webContents && event.senderFrame === win.webContents.mainFrame
      ? win
      : null;
  };

  ipcMain.handle('reneta:init', (event) => ({ controls: Boolean(fromMain(event)) && !config.frame }));

  ipcMain.on('reneta:window', (event, action) => {
    const win = fromMain(event);
    if (!win || !WINDOW_ACTIONS.has(action)) return;
    if (action === 'mini') onMini();
    else if (action === 'minimize') win.minimize();
    else if (action === 'close') win.close();
    else if (win.isMaximized()) win.unmaximize();
    else win.maximize();
  });
}

function showWindow(win) {
  if (!win || win.isDestroyed()) return;
  if (win.isMinimized()) win.restore();
  win.show();
  win.focus();
}

function toggleWindow(win) {
  if (!win || win.isDestroyed()) return;
  if (win.isVisible() && !win.isMinimized()) win.hide();
  else showWindow(win);
}

module.exports = { createMainWindow, registerWindowIpc, showWindow, toggleWindow };
