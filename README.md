# Reneta

Lekki desktopowy klient Apple Music na Linuksa: okno z web playerem `music.apple.com`
w [Castlabs Electron](https://github.com/castlabs/electron-releases) (Electron z Widevine DRM),
z MPRIS, ikoną w zasobniku i własnym arkuszem CSS.

> Nazwa od renety, odmiany jabłoni.

Cel: Fedora z GNOME na Waylandzie. Powinna działać też na innych dystrybucjach i środowiskach,
ale tam nie była sprawdzana.

## Co potrafi

- **Odtwarzanie z DRM**: Widevine CDM pobiera się przy pierwszym starcie (potrzebna sieć).
- **MPRIS** (`org.mpris.MediaPlayer2.reneta`): klawisze multimedialne, widżet GNOME, `playerctl`.
  Play/pauza, następny/poprzedni, przewijanie, pozycja, głośność, shuffle, repeat, okładka.
- **Zasobnik**: zamknięcie okna chowa aplikację, muzyka gra dalej. Menu ze sterowaniem.
- **Sesja Apple ID** zapisana między uruchomieniami (`~/.config/reneta`).
- **custom.css** przeładowywany na żywo, bez przerywania muzyki.
- **Okno bez ramki** z własnymi przyciskami; ramkę systemową włącza `"frame": true`.
- **Autostart** w ukryciu (do wyłączenia w menu zasobnika).

Ograniczenie platformy: Widevine na Linuksie nie ma VMP, więc jakość jest taka jak w web playerze
(AAC, bez lossless i Dolby Atmos).

## Instalacja

```bash
scripts/build-rpm.sh
sudo dnf install ./dist/reneta-0.1.0.x86_64.rpm
```

Skrypt na Fedorze buduje natywnie (`sudo dnf install nodejs npm git rpm-build libxcrypt-compat`),
a wszędzie indziej w kontenerze Fedory przez podman lub docker. `--container` i `--native` wymuszają tryb.

### Zasobnik w GNOME

GNOME nie pokazuje ikon zasobnika bez rozszerzenia:

```bash
sudo dnf install gnome-shell-extension-appindicator
gnome-extensions enable appindicatorsupport@rgcjonas.gmail.com   # po ponownym zalogowaniu
```

Bez niego Reneta działa, ale zamknięcie okna kończy aplikację (schowane okno byłoby nie do odzyskania).

## Skróty

| Skrót | Działanie |
|---|---|
| `Ctrl+R`, `F5` | przeładuj stronę |
| `Ctrl+Shift+R` | przeładuj `custom.css` |
| `Ctrl+W` | schowaj do zasobnika |
| `Ctrl+Q` | zakończ |
| `Alt+←` / `Alt+→` | wstecz / dalej |
| `Ctrl++` / `Ctrl+-` / `Ctrl+0` | powiększenie |
| `Ctrl+Shift+I`, `F12` | narzędzia deweloperskie |

Klawisze multimedialne obsługuje GNOME przez MPRIS.

**Skróty globalne** (działają spoza okna) idą przez portal GlobalShortcuts. Przy pierwszym uruchomieniu
GNOME pokaże okno zgody z propozycjami, które można tam zmienić:

| Akcja | Propozycja |
|---|---|
| play/pauza | `Ctrl+Alt+P` |
| następny | `Ctrl+Alt+.` |
| poprzedni | `Ctrl+Alt+,` |
| pokaż/ukryj okno | `Ctrl+Alt+M` |

Działają tylko w zainstalowanej paczce: portal rozpoznaje aplikację po pliku
`io.github.maciekgangus.reneta.desktop`.

## custom.css

Plik `~/.config/reneta/custom.css` powstaje przy pierwszym starcie. Zapis od razu zmienia wygląd.
Domyślnie ukrywa banery: zachętę do subskrypcji, wybór kraju i przycisk „Open in Music”.
W pliku są zakomentowane przykłady (stopka, Radio, wygląd przycisków okna).

Selektory najlepiej opierać na atrybutach `data-testid`. Klasy w rodzaju `svelte-1ab2c3` zmieniają się
przy aktualizacjach strony. Wnętrze paska odtwarzacza jest w shadow DOM i zwykły CSS tam nie sięga.

## Konfiguracja

`~/.config/reneta/config.json` (zmiany działają po ponownym uruchomieniu):

| Pole | Domyślnie | Znaczenie |
|---|---|---|
| `startUrl` | `https://music.apple.com/` | strona startowa (tylko domena apple.com) |
| `frame` | `false` | `true` = systemowa ramka okna zamiast własnych przycisków |
| `closeToTray` | `true` | zamknięcie okna chowa do zasobnika |
| `autostart` | `true` | start z sesją, ukryty w zasobniku |
| `ozonePlatform` | `auto` | `auto`, `wayland` lub `x11` (XWayland) |
| `disableGpu` | `false` | wyłącza akcelerację GPU |
| `globalShortcuts` | jak wyżej | pusty napis wyłącza skrót |

## Rozwiązywanie problemów

Uruchom `reneta` z terminala, żeby zobaczyć log (`[start]`, `[widevine]`, `[mpris]`, `[okno]`).

- **Migotanie, czarne okno, artefakty (NVIDIA)**: ustaw `"ozonePlatform": "x11"`, a jeśli to nie pomoże,
  dodatkowo `"disableGpu": true`. Jednorazowo: `RENETA_OZONE=x11 reneta`.
- **Muzyka nie gra**: sprawdź w logu wiersz `[widevine]`. Pierwszy start wymaga sieci, żeby pobrać CDM.
- **Brak ikony w zasobniku**: patrz „Zasobnik w GNOME”.
- **Okno bez ramki źle się zachowuje**: ustaw `"frame": true`.
- **MPRIS lub banery przestały działać**: Apple zmieniło stronę. MPRIS korzysta z MusicKit JS
  (`src/inject/bridge.js`), a banery z selektorów w `custom.css`.

## Rozwój

```bash
npm install
node node_modules/electron/install.js   # pobiera binarkę Castlabs Electron
npm start
npm test
```

| Ścieżka | Zawartość |
|---|---|
| `src/main/` | proces główny: okno, nawigacja, MPRIS, zasobnik, CSS, skróty, autostart |
| `src/preload/` | preload: przyciski okna, wąski kanał do procesu głównego |
| `src/inject/` | kod wstrzykiwany w stronę: mostek MusicKit, wbudowany CSS |
| `assets/` | szablon `custom.css`, ikony |
| `scripts/` | budowanie RPM, generowanie ikon |

Strona działa w piaskownicy z izolacją kontekstu. W aplikacji zostają tylko adresy `https://*.apple.com`,
pozostałe linki otwiera przeglądarka systemowa.

## Uwaga

Nieoficjalny projekt, niepowiązany z Apple Inc. i przez nią niewspierany.
Apple Music jest znakiem towarowym Apple Inc. Wymagana jest własna subskrypcja.
