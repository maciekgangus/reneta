'use strict';

const { EventEmitter } = require('node:events');
const { ipcMain } = require('electron');
const { isAppleUrl } = require('./config');
const { COMMANDS, emptyState, sanitizeState, changedKeys } = require('./player-state');

// Skok pozycji większy niż tyle względem przewidywanej traktujemy jako przewinięcie.
const SEEK_TOLERANCE_MS = 1500;

/**
 * Stan odtwarzacza po stronie procesu głównego.
 * Zdarzenia: "change" (Set zmienionych kluczy), "seeked" (pozycja w ms).
 */
class PlayerHub extends EventEmitter {
  constructor() {
    super();
    this.state = emptyState();
    this.positionAt = Date.now();
    this.contents = null;

    ipcMain.on('reneta:player-state', (event, payload) => {
      if (!this.contents || event.sender !== this.contents) return;
      const frame = event.senderFrame;
      if (!frame || frame !== this.contents.mainFrame || !isAppleUrl(frame.url)) return;
      this.update(payload);
    });
  }

  /** Wiąże hub z webContents okna głównego i wstrzykuje mostek MusicKit. */
  attach(contents, bridgeSource) {
    this.contents = contents;
    contents.on('dom-ready', () => {
      if (!isAppleUrl(contents.getURL())) return;
      contents.executeJavaScript(bridgeSource).catch((error) => {
        console.warn(`[player] nie można wstrzyknąć mostka: ${error.message}`);
      });
    });
    // Pełne przeładowanie strony zeruje odtwarzacz.
    contents.on('did-start-navigation', (details) => {
      if (details.isMainFrame && !details.isSameDocument) this.update(emptyState());
    });
    contents.on('render-process-gone', () => this.update(emptyState()));
  }

  update(raw) {
    const next = sanitizeState(raw);
    const previous = this.state;
    const expected = this.position();
    const changed = changedKeys(previous, next);

    this.state = next;
    this.positionAt = Date.now();

    if (changed.size > 0) this.emit('change', changed);
    if (changed.has('trackId') || Math.abs(next.positionMs - expected) > SEEK_TOLERANCE_MS) {
      this.emit('seeked', next.positionMs);
    }
  }

  /** Bieżąca pozycja w ms, ekstrapolowana między aktualizacjami ze strony. */
  position() {
    const { status, positionMs, durationMs } = this.state;
    if (status !== 'playing') return positionMs;
    const estimate = positionMs + (Date.now() - this.positionAt);
    return durationMs > 0 ? Math.min(estimate, durationMs) : estimate;
  }

  command(name, value) {
    if (!COMMANDS.has(name) || !this.contents || this.contents.isDestroyed()) return;
    const call = `window.__renetaControl && window.__renetaControl(${JSON.stringify(name)}, ${JSON.stringify(value ?? null)})`;
    // userGesture = true, żeby "play" z MPRIS nie odbił się od zasad autoodtwarzania.
    this.contents.executeJavaScript(call, true).catch((error) => {
      console.warn(`[player] polecenie ${name} nie powiodło się: ${error.message}`);
    });
  }
}

module.exports = { PlayerHub };
