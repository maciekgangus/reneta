'use strict';

const path = require('node:path');

// Identyfikator aplikacji w notacji odwróconej domeny. Musi zgadzać się z nazwą
// zainstalowanego pliku .desktop (pole desktopName w package.json), bo GNOME
// po nim rozpoznaje okno, ikonę i skróty globalne z portalu.
const APP_ID = 'io.github.maciekgangus.reneta';

const ROOT = path.join(__dirname, '..', '..');

module.exports = {
  APP_ID,
  PRELOAD: path.join(ROOT, 'src', 'preload', 'preload.js'),
  MINI_PRELOAD: path.join(ROOT, 'src', 'preload', 'mini.js'),
  MINI_PAGE: path.join(ROOT, 'src', 'mini', 'index.html'),
  BRIDGE: path.join(ROOT, 'src', 'inject', 'bridge.js'),
  CHROME_CSS: path.join(ROOT, 'src', 'inject', 'chrome.css'),
  CUSTOM_CSS_TEMPLATE: path.join(ROOT, 'assets', 'custom.default.css'),
  ICON: path.join(ROOT, 'assets', 'icons', 'icon.png'),
  TRAY_ICON: path.join(ROOT, 'assets', 'icons', 'tray.png'),
};
