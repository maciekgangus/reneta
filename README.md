<div align="center">

<img src="assets/icons/icon.png" width="128" height="128" alt="Logo Renety: zielone jabłko z nutą">

# Reneta

**Apple Music na Linuksie, tak jak powinno być.**

Lekki desktopowy odtwarzacz z DRM, klawiszami multimedialnymi, zasobnikiem i mini odtwarzaczem.

[![CI](https://github.com/maciekgangus/reneta/actions/workflows/ci.yml/badge.svg)](https://github.com/maciekgangus/reneta/actions/workflows/ci.yml)
[![Licencja: MIT](https://img.shields.io/badge/licencja-MIT-8fcf45)](LICENSE)
![Platforma: Linux](https://img.shields.io/badge/platforma-Linux-2a5a40?logo=linux&logoColor=white)
![Fedora, GNOME, Wayland](https://img.shields.io/badge/Fedora-GNOME%20%C2%B7%20Wayland-51a2da?logo=fedora&logoColor=white)
![Widevine DRM](https://img.shields.io/badge/DRM-Widevine-c2622a)

[Co potrafi](#co-potrafi) · [Instalacja](#instalacja) · [Mini odtwarzacz](#mini-odtwarzacz) · [Skróty](#skróty) · [Konfiguracja](#konfiguracja) · [Rozwój](#rozwój)

<br>

<img src="docs/mini-player.svg" width="560" alt="Mini odtwarzacz: okładka, tytuł, przyciski sterowania i pasek postępu">

<sub>Mini odtwarzacz (ilustracja poglądowa)</sub>

</div>

---

Reneta to okno z web playerem `music.apple.com` uruchomionym w
[Castlabs Electron](https://github.com/castlabs/electron-releases), czyli Electronie z Widevine DRM.
Dokłada to, czego przeglądarce brakuje: integrację z pulpitem przez MPRIS, ikonę w zasobniku,
mini odtwarzacz i własny arkusz CSS.

Powstała z myślą o Fedorze z GNOME na Waylandzie. Na innych dystrybucjach i środowiskach powinna
działać, ale nie była tam sprawdzana.

> [!NOTE]
> Nazwa pochodzi od renety, odmiany jabłoni.

## Co potrafi

| | |
|---|---|
| 🔐 **Odtwarzanie z DRM** | Widevine CDM pobiera się przy pierwszym starcie (potrzebna sieć). |
| 🎛️ **MPRIS** | Klawisze multimedialne, widżet GNOME i `playerctl`: play/pauza, następny/poprzedni, przewijanie, pozycja, głośność, shuffle, repeat, okładka. |
| 📥 **Zasobnik** | Zamknięcie okna chowa aplikację, muzyka gra dalej. Menu ze sterowaniem. |
| 🪟 **Mini odtwarzacz** | Małe okno z okładką, sterowaniem i paskiem postępu zamiast pełnego okna. |
| 🍎 **Sesja Apple ID** | Logujesz się raz, sesja zostaje w `~/.config/reneta`. |
| 🎨 **custom.css** | Własny wygląd przeładowywany na żywo, bez przerywania muzyki. |
| ⌨️ **Skróty** | W oknie i globalne, przez portal GlobalShortcuts. |
| 🖼️ **Okno bez ramki** | Własne przyciski okna; ramkę systemową włącza `"frame": true`. |
| 🚀 **Autostart** | Start z sesją, w ukryciu (do wyłączenia w menu zasobnika). |

> [!IMPORTANT]
> Widevine na Linuksie nie ma VMP, więc jakość jest taka jak w web playerze: AAC, bez lossless
> i Dolby Atmos. Potrzebna jest własna subskrypcja Apple Music.

## Instalacja

Paczkę RPM budujesz jednym skryptem:

```bash
git clone https://github.com/maciekgangus/reneta.git
cd reneta
scripts/build-rpm.sh
sudo dnf install ./dist/reneta-0.2.0.x86_64.rpm
```

Skrypt na Fedorze buduje natywnie (`sudo dnf install nodejs npm git rpm-build libxcrypt-compat`),
a wszędzie indziej w kontenerze Fedory przez podman lub docker. `--container` i `--native` wymuszają tryb.

Gotowy RPM z każdego przebiegu CI jest też do pobrania jako artefakt w zakładce
[Actions](https://github.com/maciekgangus/reneta/actions/workflows/ci.yml), a wydania będą trafiać do
[Releases](https://github.com/maciekgangus/reneta/releases).

### Zasobnik w GNOME

GNOME nie pokazuje ikon zasobnika bez rozszerzenia:

```bash
sudo dnf install gnome-shell-extension-appindicator
gnome-extensions enable appindicatorsupport@rgcjonas.gmail.com   # po ponownym zalogowaniu
```

Bez niego Reneta działa, ale zamknięcie okna kończy aplikację (schowane okno byłoby nie do odzyskania).

## Mini odtwarzacz

Małe okno (384 × 128) z okładką, tytułem, przyciskami poprzedni / play / następny i paskiem postępu,
którym można przewijać. Przełączasz się na nie:

- przyciskiem obok przycisków okna (pierwszy z lewej),
- skrótem `Ctrl+Shift+M` (ten sam skrót w mini odtwarzaczu wraca do pełnego okna),
- pozycją „Mini odtwarzacz” w menu zasobnika,
- skrótem globalnym (domyślnie `Ctrl+Alt+N`).

Pełne okno chowa się na ten czas, a muzyka gra dalej. Mini odtwarzacz można złapać w dowolnym miejscu
i przesunąć. Spacja to play/pauza, `Ctrl+W` zamyka go, przycisk ze strzałkami wraca do pełnego okna.

**Zawsze na wierzchu.** Pod X11 (`"ozonePlatform": "x11"`) mini odtwarzacz sam trzyma się nad innymi
oknami i pamięta położenie. Wayland nie pozwala aplikacji ani przypiąć okna, ani wybrać jego miejsca,
więc w GNOME trzeba to zrobić ręcznie: `Alt+Spacja` na mini odtwarzaczu i „Zawsze na wierzchu”.

## Skróty

| Skrót | Działanie |
|---|---|
| <kbd>Ctrl</kbd>+<kbd>R</kbd>, <kbd>F5</kbd> | przeładuj stronę |
| <kbd>Ctrl</kbd>+<kbd>Shift</kbd>+<kbd>R</kbd> | przeładuj `custom.css` |
| <kbd>Ctrl</kbd>+<kbd>Shift</kbd>+<kbd>M</kbd> | mini odtwarzacz / pełne okno |
| <kbd>Ctrl</kbd>+<kbd>W</kbd> | schowaj do zasobnika |
| <kbd>Ctrl</kbd>+<kbd>Q</kbd> | zakończ |
| <kbd>Alt</kbd>+<kbd>←</kbd> / <kbd>Alt</kbd>+<kbd>→</kbd> | wstecz / dalej |
| <kbd>Ctrl</kbd>+<kbd>+</kbd> / <kbd>Ctrl</kbd>+<kbd>-</kbd> / <kbd>Ctrl</kbd>+<kbd>0</kbd> | powiększenie |
| <kbd>Ctrl</kbd>+<kbd>Shift</kbd>+<kbd>I</kbd>, <kbd>F12</kbd> | narzędzia deweloperskie |

Klawisze multimedialne obsługuje GNOME przez MPRIS.

**Skróty globalne** (działają spoza okna) idą przez portal GlobalShortcuts. Przy pierwszym uruchomieniu
GNOME pokaże okno zgody z propozycjami, które można tam zmienić:

| Akcja | Propozycja |
|---|---|
| play/pauza | <kbd>Ctrl</kbd>+<kbd>Alt</kbd>+<kbd>P</kbd> |
| następny | <kbd>Ctrl</kbd>+<kbd>Alt</kbd>+<kbd>.</kbd> |
| poprzedni | <kbd>Ctrl</kbd>+<kbd>Alt</kbd>+<kbd>,</kbd> |
| pokaż/ukryj okno | <kbd>Ctrl</kbd>+<kbd>Alt</kbd>+<kbd>M</kbd> |
| mini odtwarzacz / pełne okno | <kbd>Ctrl</kbd>+<kbd>Alt</kbd>+<kbd>N</kbd> |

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

## Jak to działa

```mermaid
flowchart LR
    subgraph okno["Okno główne (piaskownica)"]
        strona["music.apple.com"]
        mostek["mostek MusicKit<br>src/inject/bridge.js"]
        strona --- mostek
    end
    hub(["PlayerHub<br>stan odtwarzania"])
    mostek <-- "stan / polecenia" --> hub
    hub <--> mpris["MPRIS (D-Bus)<br>GNOME, playerctl, klawisze"]
    hub <--> mini["Mini odtwarzacz"]
    hub <--> tray["Zasobnik"]
    skroty["Skróty globalne"] --> hub
```

Strona Apple Music działa w piaskownicy z izolacją kontekstu. Wstrzyknięty mostek czyta stan z MusicKit JS
i przekazuje go do procesu głównego, a ten rozsyła go do MPRIS, zasobnika i mini odtwarzacza. Polecenia
wracają tą samą drogą. W aplikacji zostają tylko adresy `https://*.apple.com`, pozostałe linki otwiera
przeglądarka systemowa.

## Rozwój

```bash
npm install
node node_modules/electron/install.js   # pobiera binarkę Castlabs Electron
npm start
npm test
```

| Ścieżka | Zawartość |
|---|---|
| `src/main/` | proces główny: okno, mini odtwarzacz, nawigacja, MPRIS, zasobnik, CSS, skróty, autostart |
| `src/preload/` | preload okna głównego (przyciski okna) i mini odtwarzacza |
| `src/mini/` | strona mini odtwarzacza |
| `src/inject/` | kod wstrzykiwany w stronę: mostek MusicKit, wbudowany CSS |
| `assets/` | szablon `custom.css`, ikony |
| `docs/` | grafiki do README |
| `scripts/` | budowanie RPM, test dymny paczki, generowanie ikon |
| `.github/` | CI i Dependabot |

### CI

Każdy push uruchamia w GitHub Actions (`.github/workflows/ci.yml`):

- testy jednostkowe i kontrolę składni,
- skany: `npm audit` zależności trafiających do paczki, gitleaks (sekrety w historii), CodeQL,
- budowę RPM w kontenerze Fedory, instalację paczki i test dymny (`scripts/smoke-test.sh`):
  aplikacja startuje bez ekranu, zgłasza się jako odtwarzacz MPRIS i czysto kończy po SIGTERM.

Zbudowany RPM jest artefaktem przebiegu. Tag `vX.Y.Z` zgodny z wersją w `package.json` publikuje
wydanie z paczką i sumą SHA-256. Całość biegnie też raz w tygodniu, żeby wyłapać nowe podatności.

## Licencja

[MIT](LICENSE) © 2026 maciekgangus

Nieoficjalny projekt, niepowiązany z Apple Inc. i przez nią niewspierany.
Apple Music jest znakiem towarowym Apple Inc. Licencja dotyczy kodu Renety; web player Apple Music
i moduł Widevine pobierany przy pierwszym starcie mają własne warunki.
