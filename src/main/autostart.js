'use strict';

const fs = require('node:fs');
const path = require('node:path');
const { APP_ID } = require('./constants');

/** Cytuje ścieżkę dla klucza Exec zgodnie ze specyfikacją Desktop Entry. */
function quoteExec(value) {
  return `"${value.replace(/(["`$\\])/g, '\\$1').replace(/%/g, '%%')}"`;
}

function entryFor(execPath) {
  return [
    '[Desktop Entry]',
    'Type=Application',
    'Name=Reneta',
    'Comment=Reneta uruchamiana w zasobniku',
    `Exec=${quoteExec(execPath)} --hidden`,
    'Icon=reneta',
    'Terminal=false',
    'StartupNotify=false',
    'X-GNOME-Autostart-enabled=true',
    '',
  ].join('\n');
}

/**
 * Tworzy lub usuwa wpis autostartu w ~/.config/autostart.
 * @param {{enabled: boolean, configHome: string, execPath: string}} options
 */
function syncAutostart({ enabled, configHome, execPath }) {
  const file = path.join(configHome, 'autostart', `${APP_ID}.desktop`);
  try {
    if (!enabled) {
      fs.rmSync(file, { force: true });
      return;
    }
    const content = entryFor(execPath);
    let current = null;
    try {
      current = fs.readFileSync(file, 'utf8');
    } catch {
      // brak pliku
    }
    if (current === content) return;
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, content);
  } catch (error) {
    console.warn(`[autostart] ${error.message}`);
  }
}

module.exports = { syncAutostart, entryFor, quoteExec };
