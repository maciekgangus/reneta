#!/usr/bin/env bash
# Buduje paczkę RPM Renety do katalogu dist/.
#
#   scripts/build-rpm.sh              na Fedorze buduje natywnie, gdzie indziej w kontenerze
#   scripts/build-rpm.sh --container  wymusza budowanie w kontenerze Fedory (podman lub docker)
#   scripts/build-rpm.sh --native     wymusza budowanie natywne
#
# Budowanie natywne wymaga: sudo dnf install nodejs npm git rpm-build libxcrypt-compat
set -euo pipefail
cd "$(dirname "$0")/.."

mode="${1:-auto}"
if [[ "$mode" == auto ]]; then
  if command -v rpmbuild >/dev/null 2>&1; then mode=--native; else mode=--container; fi
fi

build_native() {
  for tool in node npm rpmbuild; do
    command -v "$tool" >/dev/null 2>&1 || { echo "Brak polecenia: $tool" >&2; exit 1; }
  done
  npm ci --no-audit --no-fund
  # Castlabs Electron pobiera binarkę dopiero przy pierwszym użyciu, a paczka jej potrzebuje.
  node node_modules/electron/install.js
  npm test
  npx electron-builder --linux rpm --publish never
}

build_container() {
  local engine
  engine="$(command -v podman || command -v docker || true)"
  [[ -n "$engine" ]] || { echo "Potrzebny podman albo docker (albo rpmbuild do budowania natywnego)." >&2; exit 1; }

  local image=reneta-build
  "$engine" build -q -t "$image" -f scripts/Containerfile scripts >/dev/null

  # Pliki wynikowe mają należeć do bieżącego użytkownika, nie do roota.
  local -a user_args
  if [[ "$(basename "$engine")" == podman ]]; then
    user_args=(--userns=keep-id)
  else
    user_args=(--user "$(id -u):$(id -g)")
  fi

  "$engine" run --rm "${user_args[@]}" \
    -e HOME=/tmp/home \
    -v "$PWD":/work:Z \
    "$image" scripts/build-rpm.sh --native
}

case "$mode" in
  --native) build_native ;;
  --container) build_container ;;
  *) echo "Nieznana opcja: $mode" >&2; exit 2 ;;
esac

if [[ "$mode" == --native ]]; then
  echo
  echo "Gotowe:"
  ls -1 dist/*.rpm
  echo "Instalacja: sudo dnf install ./dist/$(basename "$(ls -1t dist/*.rpm | head -1)")"
fi
