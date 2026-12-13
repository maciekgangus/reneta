'use strict';

const { globalShortcut } = require('electron');

/**
 * Skróty działające, gdy okno ma fokus. Obsługiwane przez before-input-event,
 * więc nie zależą od paska menu (którego okno bez ramki nie ma).
 *
 * @param {Electron.WebContents} contents
 * @param {object} actions reloadCss, hideWindow, miniPlayer, quit
 */
function attachWindowShortcuts(contents, actions) {
  contents.on('before-input-event', (event, input) => {
    if (input.type !== 'keyDown') return;
    const key = input.key.toLowerCase();
    const ctrl = input.control && !input.alt && !input.meta;
    const alt = input.alt && !input.control && !input.meta && !input.shift;
    let handler = null;

    if (ctrl && !input.shift) {
      if (key === 'r') handler = () => contents.reload();
      else if (key === 'w') handler = actions.hideWindow;
      else if (key === 'q') handler = actions.quit;
      else if (key === '=' || key === '+') handler = () => contents.setZoomLevel(contents.getZoomLevel() + 0.5);
      else if (key === '-') handler = () => contents.setZoomLevel(contents.getZoomLevel() - 0.5);
      else if (key === '0') handler = () => contents.setZoomLevel(0);
    } else if (ctrl && input.shift) {
      if (key === 'r') handler = actions.reloadCss;
      else if (key === 'm') handler = actions.miniPlayer;
      else if (key === 'i') handler = () => contents.toggleDevTools();
    } else if (alt) {
      if (key === 'arrowleft') handler = () => contents.navigationHistory.goBack();
      else if (key === 'arrowright') handler = () => contents.navigationHistory.goForward();
    } else if (!input.control && !input.alt && !input.meta && !input.shift) {
      if (key === 'f5') handler = () => contents.reload();
      else if (key === 'f12') handler = () => contents.toggleDevTools();
    }

    if (!handler) return;
    event.preventDefault();
    if (!input.isAutoRepeat) handler();
  });
}

/**
 * Skróty globalne. Na Waylandzie idą przez portal GlobalShortcuts: GNOME pokazuje
 * przy pierwszym uruchomieniu okno zgody, w którym można zmienić kombinacje.
 *
 * @param {Record<string, string>} shortcuts akcja -> akcelerator ("" wyłącza)
 * @param {Record<string, () => void>} handlers akcja -> funkcja
 */
function registerGlobalShortcuts(shortcuts, handlers) {
  for (const [action, accelerator] of Object.entries(shortcuts)) {
    if (!accelerator || !handlers[action]) continue;
    try {
      if (!globalShortcut.register(accelerator, handlers[action])) {
        console.warn(`[skróty] nie udało się zarejestrować ${accelerator} (${action})`);
      }
    } catch (error) {
      console.warn(`[skróty] błędny skrót "${accelerator}" (${action}): ${error.message}`);
    }
  }
}

module.exports = { attachWindowShortcuts, registerGlobalShortcuts };
