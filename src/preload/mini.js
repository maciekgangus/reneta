'use strict';

// Preload mini odtwarzacza. Lokalna strona dostaje stan odtwarzacza i może wysłać
// kilka poleceń; proces główny sprawdza nadawcę i każde polecenie.

const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('renetaMini', {
  getState: () => ipcRenderer.invoke('reneta:mini-state'),
  onState: (listener) => {
    ipcRenderer.on('reneta:mini-update', (_event, state) => listener(state));
  },
  command: (name, value) => ipcRenderer.send('reneta:mini-command', name, value),
  action: (name) => ipcRenderer.send('reneta:mini-action', name),
});
