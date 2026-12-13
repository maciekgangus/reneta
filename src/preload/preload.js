'use strict';

// Preload działa w izolowanym świecie (contextIsolation + sandbox). Strona dostaje
// tylko jedną funkcję: renetaHost.publish(stan). Proces główny i tak waliduje
// wszystko, co nią przyjdzie.

const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('renetaHost', {
  publish: (state) => ipcRenderer.send('reneta:player-state', state),
});

const ICONS = {
  mini: 'M2.5 3.5h11v9h-11zM8.5 8.5h3v2h-3z',
  minimize: 'M3 8h10',
  maximize: 'M3.5 3.5h9v9h-9z',
  close: 'M3.5 3.5l9 9M12.5 3.5l-9 9',
};
const LABELS = { mini: 'Mini odtwarzacz', minimize: 'Minimalizuj', maximize: 'Maksymalizuj', close: 'Zamknij' };

function button(action) {
  const element = document.createElement('button');
  element.type = 'button';
  element.className = `reneta-window-button reneta-window-button--${action}`;
  element.title = LABELS[action];
  element.setAttribute('aria-label', LABELS[action]);
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('viewBox', '0 0 16 16');
  svg.setAttribute('aria-hidden', 'true');
  const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
  path.setAttribute('d', ICONS[action]);
  svg.append(path);
  element.append(svg);
  element.addEventListener('click', () => ipcRenderer.send('reneta:window', action));
  return element;
}

function mountControls() {
  const root = document.documentElement;
  root.classList.add('reneta-frameless');

  // Pasek do przeciągania okna i przyciski żyją poza <body>, żeby aplikacja
  // strony ich nie usunęła przy przerysowaniu.
  const dragbar = document.createElement('div');
  dragbar.id = 'reneta-dragbar';

  const controls = document.createElement('div');
  controls.id = 'reneta-window-controls';
  controls.append(button('mini'), button('minimize'), button('maximize'), button('close'));

  const mount = () => {
    if (!dragbar.isConnected) root.append(dragbar);
    if (!controls.isConnected) root.append(controls);
  };
  mount();
  new MutationObserver(mount).observe(root, { childList: true });
}

ipcRenderer
  .invoke('reneta:init')
  .then(({ controls }) => {
    if (!controls) return;
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', mountControls, { once: true });
    else mountControls();
  })
  .catch(() => {});
