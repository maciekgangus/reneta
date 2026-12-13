'use strict';

const fs = require('node:fs');
const path = require('node:path');
const { isAppleUrl } = require('./config');

const DEBOUNCE_MS = 150;

/**
 * Wstrzykuje do strony dwa arkusze: wbudowany (przyciski okna, obszar przeciągania)
 * i custom.css użytkownika. Plik użytkownika jest obserwowany, a jego zmiana
 * podmienia style bez przeładowania strony, więc muzyka gra dalej.
 */
function createCssManager(contents, { builtinCss, userCssPath, templatePath }) {
  let userKey = null;
  let queue = Promise.resolve();
  let timer = null;
  let watcher = null;

  function ensureUserFile() {
    if (fs.existsSync(userCssPath)) return;
    try {
      fs.mkdirSync(path.dirname(userCssPath), { recursive: true });
      fs.copyFileSync(templatePath, userCssPath);
    } catch (error) {
      console.warn(`[css] nie można utworzyć ${userCssPath}: ${error.message}`);
    }
  }

  function readUserCss() {
    try {
      return fs.readFileSync(userCssPath, 'utf8');
    } catch (error) {
      if (error.code !== 'ENOENT') console.warn(`[css] nie można odczytać ${userCssPath}: ${error.message}`);
      return '';
    }
  }

  const usable = () => !contents.isDestroyed() && isAppleUrl(contents.getURL());

  // Operacje idą po kolei, żeby szybkie zapisy pliku nie zostawiły dwóch kopii stylu.
  function enqueue(task) {
    queue = queue.then(task).catch((error) => console.warn(`[css] ${error.message}`));
    return queue;
  }

  async function applyUser() {
    if (!usable()) return;
    const previous = userKey;
    // Najpierw nowy arkusz, potem usunięcie starego: bez mignięcia niestylowanej strony.
    userKey = await contents.insertCSS(readUserCss());
    if (previous) await contents.removeInsertedCSS(previous);
  }

  function reload() {
    return enqueue(applyUser);
  }

  contents.on('dom-ready', () => {
    enqueue(async () => {
      userKey = null; // nowy dokument nie ma starych arkuszy
      if (!usable()) return;
      await contents.insertCSS(builtinCss);
      await applyUser();
    });
  });

  ensureUserFile();
  try {
    // Obserwujemy katalog, nie plik: edytory zapisują przez podmianę pliku.
    watcher = fs.watch(path.dirname(userCssPath), (_event, filename) => {
      if (filename !== path.basename(userCssPath)) return;
      clearTimeout(timer);
      timer = setTimeout(reload, DEBOUNCE_MS);
    });
    watcher.on('error', (error) => console.warn(`[css] obserwator: ${error.message}`));
  } catch (error) {
    console.warn(`[css] przeładowanie na żywo niedostępne: ${error.message}`);
  }

  return {
    reload,
    path: userCssPath,
    dispose() {
      clearTimeout(timer);
      if (watcher) watcher.close();
    },
  };
}

module.exports = { createCssManager };
