# Reneta

Desktopowy odtwarzacz Apple Music na Linuxa.

> Nazwa od renety, odmiany jabłoni.

**Status:** szkielet: okno z web playerem.

## Uruchomienie

```sh
npm install
npm start
```

## Stack (propozycja)

Electron w wersji [castLabs](https://github.com/castlabs/electron-releases) z obsługą Widevine,
a w nim web player Apple Music (`music.apple.com`).

Strumienie Apple Music są chronione DRM, więc potrzebny jest silnik z Widevine.
WebKitGTK (Tauri, pywebview) go nie ma.

## Plan

- [ ] Okno z web playerem i logowaniem
- [ ] MPRIS (klawisze multimedialne, widżety w pulpicie)
- [ ] Ikona w trayu i odtwarzanie w tle
- [ ] Paczka Flatpak / RPM

## Uwaga

Nieoficjalny projekt, niepowiązany z Apple Inc. i przez nią niewspierany.
Apple Music jest znakiem towarowym Apple Inc. Wymagana jest własna subskrypcja.
