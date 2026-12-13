'use strict';

const fs = require('node:fs');
const path = require('node:path');
const { app, components, dialog, globalShortcut, Menu, session, shell } = require('electron');

const configStore = require('./config');
const { BRIDGE, CHROME_CSS, CUSTOM_CSS_TEMPLATE } = require('./constants');
const { guardSession, guardWebContents } = require('./navigation');
const { PlayerHub } = require('./player');
const { createMpris } = require('./mpris');
const { createTray, hasTrayHost } = require('./tray');
const { createCssManager } = require('./css');
const { createMiniPlayer } = require('./mini');
const { syncAutostart } = require('./autostart');
const { attachWindowShortcuts, registerGlobalShortcuts } = require('./shortcuts');
const { createMainWindow, registerWindowIpc, showWindow, toggleWindow } = require('./window');

// Dane aplikacji (sesja Apple ID, config, custom.css) w ~/.config/reneta.
const configHome = app.getPath('appData');
const userData = path.join(configHome, 'reneta');
app.setPath('userData', userData);

const CONFIG_FILE = path.join(userData, 'config.json');
const STATE_FILE = path.join(userData, 'window-state.json');
const CUSTOM_CSS = path.join(userData, 'custom.css');

const config = configStore.load(CONFIG_FILE);
const windowState = configStore.loadState(STATE_FILE);
const startHidden = process.argv.includes('--hidden');

let mainWindow = null;
let quitting = false;

/**
 * Platformę Ozone trzeba podać w wierszu poleceń, zanim Chromium wystartuje.
 * Gdy config wymusza inną niż wybrana automatycznie, aplikacja uruchamia się
 * ponownie z flagą. Zmienna środowiskowa pilnuje, żeby zrobić to najwyżej raz.
 */
function relaunchForOzone() {
  const wanted = configStore.OZONE_PLATFORMS.includes(process.env.RENETA_OZONE)
    ? process.env.RENETA_OZONE
    : config.ozonePlatform;
  const current = app.commandLine.getSwitchValue('ozone-platform');
  if (wanted === 'auto' || wanted === current || process.env.RENETA_OZONE_APPLIED) return false;
  process.env.RENETA_OZONE_APPLIED = '1';
  const args = process.argv.slice(1).filter((arg) => !arg.startsWith('--ozone-platform='));
  app.relaunch({ args: [...args, `--ozone-platform=${wanted}`] });
  app.exit(0);
  return true;
}

function quit() {
  quitting = true;
  app.quit();
}

/** Zwraca opis błędu, jeśli modułu Widevine nie ma i nie udało się go pobrać. */
async function installWidevine() {
  const cdm = () => components.status()[components.WIDEVINE_CDM_ID];
  try {
    await components.whenReady();
    const status = cdm();
    console.log(`[widevine] CDM ${status ? `${status.version} (${status.status})` : 'brak danych'}`);
    return null;
  } catch (error) {
    const details = Array.isArray(error.errors) ? error.errors.map((item) => item.message || String(item)).join('; ') : '';
    const status = cdm();
    if (status && status.version) {
      // Nie udało się tylko sprawdzenie aktualizacji (np. brak sieci); zainstalowany moduł działa.
      console.warn(`[widevine] CDM ${status.version}, bez sprawdzenia aktualizacji: ${error.message} ${details}`);
      return null;
    }
    console.error(`[widevine] instalacja CDM nie powiodła się: ${error.message} ${details}`);
    return `${error.message}${details ? `\n${details}` : ''}`;
  }
}

async function start() {
  // Bez dopisków Electrona w User-Agent strona traktuje nas jak zwykłego Chrome'a.
  app.userAgentFallback = app.userAgentFallback.replace(/\s(?:Electron|reneta|Reneta)\/\S+/g, '');
  Menu.setApplicationMenu(null);
  guardSession(session.defaultSession);

  console.log(`[start] ozone-platform=${app.commandLine.getSwitchValue('ozone-platform') || 'domyślna'}`);
  const widevineError = await installWidevine();

  const hub = new PlayerHub();
  const saveWindowState = () => configStore.saveState(STATE_FILE, windowState);
  registerWindowIpc(() => mainWindow, config, () => toggleMini());

  mainWindow = createMainWindow({
    config,
    state: windowState,
    hidden: startHidden,
    onStateChange: (state) => {
      Object.assign(windowState, state);
      saveWindowState();
    },
    shouldClose: () => quitting || !config.closeToTray,
    onCloseRequest: async () => {
      // Schowane okno da się odzyskać z zasobnika albo z mini odtwarzacza.
      // Gdy nie ma żadnego z nich, zamknięcie kończy aplikację.
      if (mini.isOpen() || (await hasTrayHost())) mainWindow.hide();
      else quit();
    },
  });
  // Okno główne niesie odtwarzacz, więc bez niego aplikacja nie ma po co działać
  // (dochodzi tu przy closeToTray = false, także gdy mini odtwarzacz jest otwarty).
  mainWindow.on('closed', () => app.quit());
  const contents = mainWindow.webContents;

  hub.attach(contents, fs.readFileSync(BRIDGE, 'utf8'));
  const css = createCssManager(contents, {
    builtinCss: fs.readFileSync(CHROME_CSS, 'utf8'),
    userCssPath: CUSTOM_CSS,
    templatePath: CUSTOM_CSS_TEMPLATE,
  });

  const show = () => showWindow(mainWindow);
  const toggle = () => toggleWindow(mainWindow);
  const setAutostart = (enabled) => {
    config.autostart = enabled;
    configStore.save(CONFIG_FILE, config);
    if (app.isPackaged) syncAutostart({ enabled, configHome, execPath: process.execPath });
  };

  const mini = createMiniPlayer(hub, {
    loadPosition: () => windowState.mini,
    savePosition: (position) => {
      windowState.mini = position;
      saveWindowState();
    },
    onExpand: () => {
      show();
      mini.close();
    },
    onChange: async () => {
      rebuildTray();
      // Zamknięty mini odtwarzacz przy schowanym oknie i bez zasobnika zostawiłby
      // aplikację bez żadnego uchwytu, więc wtedy wraca pełne okno.
      if (mini.isOpen() || quitting || mainWindow.isDestroyed() || mainWindow.isVisible()) return;
      if (!(await hasTrayHost())) show();
    },
    quit,
  });
  // Przełącza między pełnym oknem a mini odtwarzaczem.
  const toggleMini = () => {
    if (mini.isOpen()) {
      show();
      mini.close();
    } else {
      mini.open();
      mainWindow.hide();
    }
  };

  createMpris(hub, { onRaise: show, onQuit: quit });

  const { rebuild: rebuildTray } = createTray(hub, {
    toggleWindow: toggle,
    isWindowVisible: () => !mainWindow.isDestroyed() && mainWindow.isVisible() && !mainWindow.isMinimized(),
    toggleMini,
    isMiniOpen: () => mini.isOpen(),
    reloadCss: () => css.reload(),
    openCss: () => shell.openPath(CUSTOM_CSS),
    openConfig: () => shell.openPath(CONFIG_FILE),
    goHome: () => {
      contents.loadURL(config.startUrl);
      show();
    },
    isAutostart: () => config.autostart,
    setAutostart,
    quit,
  });
  for (const event of ['show', 'hide', 'minimize', 'restore']) mainWindow.on(event, rebuildTray);

  attachWindowShortcuts(contents, {
    reloadCss: () => css.reload(),
    hideWindow: () => mainWindow.close(),
    miniPlayer: toggleMini,
    quit,
  });
  registerGlobalShortcuts(config.globalShortcuts, {
    playPause: () => hub.command('playPause'),
    next: () => hub.command('next'),
    previous: () => hub.command('previous'),
    toggleWindow: toggle,
    miniPlayer: toggleMini,
  });

  // Wpis autostartu ma sens tylko dla zainstalowanej paczki.
  if (app.isPackaged) syncAutostart({ enabled: config.autostart, configHome, execPath: process.execPath });

  app.on('second-instance', (_event, argv) => {
    if (!argv.includes('--hidden')) show();
  });
  app.on('will-quit', () => {
    globalShortcut.unregisterAll();
    css.dispose();
  });

  contents.loadURL(config.startUrl).catch((error) => {
    console.error(`[okno] nie można załadować ${config.startUrl}: ${error.message}`);
  });

  if (widevineError) {
    dialog.showMessageBox(mainWindow, {
      type: 'warning',
      title: 'Reneta',
      message: 'Nie udało się zainstalować modułu Widevine',
      detail: `Bez niego Apple Music nie odtworzy muzyki. Sprawdź połączenie z siecią i uruchom aplikację ponownie.\n\n${widevineError}`,
    });
  }
}

if (!relaunchForOzone()) {
  if (!app.requestSingleInstanceLock()) {
    app.quit();
  } else {
    if (config.disableGpu) app.disableHardwareAcceleration();
    // Własna usługa MPRIS zastępuje wbudowaną w Chromium (inaczej GNOME widzi dwa odtwarzacze).
    app.commandLine.appendSwitch('disable-features', 'MediaSessionService,HardwareMediaKeyHandling');
    // Pozwala wznowić odtwarzanie z MPRIS lub zasobnika bez kliknięcia w oknie.
    app.commandLine.appendSwitch('autoplay-policy', 'no-user-gesture-required');

    app.on('web-contents-created', (_event, contents) => guardWebContents(contents));
    app.on('before-quit', () => {
      quitting = true;
    });
    app.on('window-all-closed', () => app.quit());

    app.whenReady().then(start).catch((error) => {
      console.error(error);
      app.exit(1);
    });
  }
}
