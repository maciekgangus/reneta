'use strict';

const { Menu, Tray, nativeImage } = require('electron');
const { TRAY_ICON } = require('./constants');

const WATCHER = 'org.kde.StatusNotifierWatcher';

/**
 * Sprawdza, czy w sesji działa zasobnik StatusNotifierItem. W GNOME dostarcza go
 * dopiero rozszerzenie AppIndicator; bez niego ikona nie ma gdzie się pokazać.
 */
async function hasTrayHost() {
  let bus;
  try {
    const dbus = require('@jellybrick/dbus-next');
    bus = dbus.sessionBus();
    bus.on('error', () => {});
    const reply = await bus.call(
      new dbus.Message({
        destination: 'org.freedesktop.DBus',
        path: '/org/freedesktop/DBus',
        interface: 'org.freedesktop.DBus',
        member: 'NameHasOwner',
        signature: 's',
        body: [WATCHER],
      }),
    );
    return reply.body[0] === true;
  } catch {
    return false;
  } finally {
    try {
      if (bus) bus.disconnect();
    } catch {
      // szyna już zamknięta
    }
  }
}

function nowPlayingLabel(state) {
  if (!state.title) return 'Nic nie gra';
  const label = state.artist ? `${state.title} — ${state.artist}` : state.title;
  return label.length > 60 ? `${label.slice(0, 59)}…` : label;
}

/**
 * @param {import('./player').PlayerHub} hub
 * @param {object} actions toggleWindow, isWindowVisible, toggleMini, isMiniOpen, reloadCss,
 *                         openCss, openConfig, goHome, isAutostart, setAutostart, quit
 */
function createTray(hub, actions) {
  const tray = new Tray(nativeImage.createFromPath(TRAY_ICON));
  tray.setToolTip('Reneta');

  const rebuild = () => {
    const state = hub.state;
    const loaded = Boolean(state.title);
    tray.setContextMenu(
      Menu.buildFromTemplate([
        { label: actions.isWindowVisible() ? 'Ukryj okno' : 'Pokaż okno', click: actions.toggleWindow },
        { label: 'Mini odtwarzacz', type: 'checkbox', checked: actions.isMiniOpen(), click: actions.toggleMini },
        { type: 'separator' },
        { label: nowPlayingLabel(state), enabled: false },
        {
          label: state.status === 'playing' ? 'Pauza' : 'Odtwarzaj',
          enabled: loaded,
          click: () => hub.command('playPause'),
        },
        { label: 'Następny', enabled: state.canNext, click: () => hub.command('next') },
        { label: 'Poprzedni', enabled: state.canPrevious, click: () => hub.command('previous') },
        { type: 'separator' },
        { label: 'Strona główna', click: actions.goHome },
        { label: 'Przeładuj custom.css', click: actions.reloadCss },
        { label: 'Otwórz custom.css', click: actions.openCss },
        { label: 'Otwórz config.json', click: actions.openConfig },
        {
          label: 'Uruchamiaj z systemem',
          type: 'checkbox',
          checked: actions.isAutostart(),
          click: (item) => actions.setAutostart(item.checked),
        },
        { type: 'separator' },
        { label: 'Zakończ', click: actions.quit },
      ]),
    );
    tray.setToolTip(loaded ? `Reneta: ${nowPlayingLabel(state)}` : 'Reneta');
  };

  // Aktywacja ikony (w zależności od środowiska: klik lub dwuklik).
  tray.on('click', actions.toggleWindow);

  hub.on('change', (changed) => {
    if (['title', 'artist', 'status', 'canNext', 'canPrevious'].some((key) => changed.has(key))) rebuild();
  });
  rebuild();

  return { tray, rebuild };
}

module.exports = { createTray, hasTrayHost, nowPlayingLabel };
