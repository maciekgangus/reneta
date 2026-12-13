'use strict';

const { BrowserWindow, ipcMain, nativeTheme, screen } = require('electron');
const { ICON, MINI_PAGE, MINI_PRELOAD } = require('./constants');

const WIDTH = 384;
const HEIGHT = 128;
const EDGE_MARGIN = 24;

// Mini odtwarzacz steruje tylko tym, do czego ma przyciski.
const MINI_COMMANDS = new Set(['playPause', 'next', 'previous', 'seekTo']);
const MINI_ACTIONS = new Set(['expand', 'close']);

/**
 * Położenie okna: zapisane, jeśli nadal mieści się na którymś ekranie, inaczej
 * prawy dolny róg ekranu głównego. Na Waylandzie o położeniu decyduje kompozytor
 * i ta wartość jest ignorowana.
 */
function initialPosition(saved) {
  if (saved) {
    const area = screen.getDisplayMatching({ x: saved.x, y: saved.y, width: WIDTH, height: HEIGHT }).workArea;
    const fits =
      saved.x >= area.x &&
      saved.y >= area.y &&
      saved.x + WIDTH <= area.x + area.width &&
      saved.y + HEIGHT <= area.y + area.height;
    if (fits) return saved;
  }
  const area = screen.getPrimaryDisplay().workArea;
  return {
    x: area.x + area.width - WIDTH - EDGE_MARGIN,
    y: area.y + area.height - HEIGHT - EDGE_MARGIN,
  };
}

/**
 * Mini odtwarzacz: małe okno z okładką i sterowaniem. Rysuje je lokalna strona
 * (src/mini), więc nie zależy od wyglądu strony Apple; stan bierze z PlayerHub.
 * Okno powstaje przy otwarciu i jest niszczone przy zamknięciu.
 *
 * @param {import('./player').PlayerHub} hub
 * @param {object} options
 * @param {() => ({x: number, y: number} | null)} options.loadPosition
 * @param {(position: {x: number, y: number}) => void} options.savePosition
 * @param {() => void} options.onExpand powrót do pełnego okna
 * @param {() => void} options.onChange po otwarciu i po zamknięciu okna
 * @param {() => void} options.quit
 */
function createMiniPlayer(hub, { loadPosition, savePosition, onExpand, onChange, quit }) {
  let win = null;
  let moveTimer = null;

  const isOpen = () => Boolean(win) && !win.isDestroyed();
  const snapshot = () => ({ ...hub.state, positionMs: hub.position() });
  const push = () => {
    if (isOpen()) win.webContents.send('reneta:mini-update', snapshot());
  };
  const fromMini = (event) =>
    isOpen() && event.sender === win.webContents && event.senderFrame === win.webContents.mainFrame;

  const close = () => {
    if (isOpen()) win.close();
  };

  hub.on('change', push);
  hub.on('seeked', push);

  ipcMain.handle('reneta:mini-state', (event) => (fromMini(event) ? snapshot() : null));
  ipcMain.on('reneta:mini-command', (event, name, value) => {
    if (!fromMini(event) || !MINI_COMMANDS.has(name)) return;
    if (name !== 'seekTo') hub.command(name);
    else if (Number.isFinite(value)) hub.command(name, value);
  });
  ipcMain.on('reneta:mini-action', (event, action) => {
    if (!fromMini(event) || !MINI_ACTIONS.has(action)) return;
    if (action === 'expand') onExpand();
    else close();
  });

  function open() {
    if (isOpen()) {
      win.show();
      win.focus();
      return;
    }

    win = new BrowserWindow({
      ...initialPosition(loadPosition()),
      width: WIDTH,
      height: HEIGHT,
      useContentSize: true,
      resizable: false,
      maximizable: false,
      fullscreenable: false,
      frame: false,
      // Działa pod X11. Wayland nie pozwala aplikacji przypiąć okna na wierzchu,
      // tam robi to użytkownik z menu okna (Alt+Spacja w GNOME).
      alwaysOnTop: true,
      show: false,
      title: 'Reneta – mini odtwarzacz',
      icon: ICON,
      backgroundColor: nativeTheme.shouldUseDarkColors ? '#1f1f1f' : '#ffffff',
      webPreferences: {
        preload: MINI_PRELOAD,
        contextIsolation: true,
        sandbox: true,
        nodeIntegration: false,
        webviewTag: false,
        spellcheck: false,
      },
    });
    const contents = win.webContents;

    win.once('ready-to-show', () => win.show());
    win.on('move', () => {
      clearTimeout(moveTimer);
      moveTimer = setTimeout(() => {
        if (!isOpen()) return;
        const [x, y] = win.getPosition();
        // Wayland nie ujawnia położenia okna (zawsze 0, 0), więc nie ma czego zapisywać.
        if (x !== 0 || y !== 0) savePosition({ x, y });
      }, 400);
    });
    win.on('closed', () => {
      clearTimeout(moveTimer);
      win = null;
      onChange();
    });

    contents.on('before-input-event', (event, input) => {
      if (input.type !== 'keyDown' || !input.control || input.alt || input.meta) return;
      const key = input.key.toLowerCase();
      let handler = null;
      if (!input.shift && key === 'w') handler = close;
      else if (!input.shift && key === 'q') handler = quit;
      else if (input.shift && key === 'm') handler = onExpand;
      else if (input.shift && key === 'i') handler = () => contents.openDevTools({ mode: 'detach' });
      if (!handler) return;
      event.preventDefault();
      if (!input.isAutoRepeat) handler();
    });

    win.loadFile(MINI_PAGE).catch((error) => {
      console.error(`[mini] nie można załadować okna: ${error.message}`);
    });
    onChange();
  }

  return { open, close, isOpen };
}

module.exports = { createMiniPlayer };
