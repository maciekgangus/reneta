/** Reneta: okno z web playerem Apple Music i obsługą Widevine. */
const { app, BrowserWindow, components, shell } = require('electron');

const START_URL = 'https://music.apple.com/';

/** Czy adres należy do Apple i może zostać otwarty wewnątrz aplikacji. */
function isAppleUrl(url) {
  try {
    const { protocol, hostname } = new URL(url);
    return protocol === 'https:' && (hostname === 'apple.com' || hostname.endsWith('.apple.com'));
  } catch {
    return false;
  }
}

/** Tworzy główne okno aplikacji. */
function createWindow() {
  const win = new BrowserWindow({
    width: 1280,
    height: 800,
    title: 'Reneta',
    autoHideMenuBar: true,
    backgroundColor: '#1f1f1f',
  });

  // Logowanie otwiera popup Apple; inne linki trafiają do przeglądarki.
  win.webContents.setWindowOpenHandler(({ url }) => {
    if (isAppleUrl(url)) return { action: 'allow' };
    if (url.startsWith('https://')) shell.openExternal(url);
    return { action: 'deny' };
  });

  win.webContents.on('did-finish-load', () => console.log('loaded', win.webContents.getURL()));
  win.loadURL(START_URL);
}

if (!app.requestSingleInstanceLock()) {
  app.quit();
} else {
  app.on('second-instance', () => BrowserWindow.getAllWindows()[0]?.focus());

  app.whenReady().then(async () => {
    try {
      await components.whenReady();
      console.log('widevine', JSON.stringify(components.status()));
    } catch (error) {
      console.error('Widevine niedostępne, odtwarzanie nie zadziała:', error);
    }
    // Bez nazwy aplikacji i Electrona w User-Agent strona traktuje nas jak Chrome.
    app.userAgentFallback = app.userAgentFallback.replace(/ (reneta|Electron)\/\S+/gi, '');
    createWindow();
  });

  app.on('window-all-closed', () => app.quit());
}
