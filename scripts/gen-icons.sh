#!/usr/bin/env bash
# Generuje ikony PNG z assets/icons/icon.svg. Wymaga rsvg-convert (dnf install librsvg2-tools).
# Wynik jest w repozytorium, więc uruchamiaj tylko po zmianie pliku SVG.
set -euo pipefail
cd "$(dirname "$0")/.."

src=assets/icons/icon.svg
mkdir -p build/icons

for size in 16 24 32 48 64 128 256 512; do
  rsvg-convert -w "$size" -h "$size" "$src" -o "build/icons/${size}x${size}.png"
done
rsvg-convert -w 256 -h 256 "$src" -o assets/icons/icon.png
rsvg-convert -w 48 -h 48 "$src" -o assets/icons/tray.png
echo "Ikony zapisane w build/icons i assets/icons"
