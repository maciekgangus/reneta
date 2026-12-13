#!/usr/bin/env bash
# Test dymny zainstalowanej paczki: uruchamia Renetę bez ekranu, czeka, aż zgłosi się
# na szynie D-Bus jako odtwarzacz MPRIS, i sprawdza, czy po SIGTERM kończy się czysto.
#
#   scripts/smoke-test.sh [argumenty dla reneta...]
#
# Wymaga: xorg-x11-server-Xvfb dbus-daemon dbus-tools. Uruchamiać jako zwykły użytkownik
# (Chromium nie startuje z konta root).
set -euo pipefail

if [[ -z "${RENETA_SMOKE_INNER:-}" ]]; then
  exec env RENETA_SMOKE_INNER=1 dbus-run-session -- xvfb-run -a -s '-screen 0 1280x800x24' "$0" "$@"
fi

NAME=org.mpris.MediaPlayer2.reneta
TIMEOUT=90
log="$(mktemp)"

fail() {
  echo "BŁĄD: $1" >&2
  echo "--- log aplikacji" >&2
  cat "$log" >&2
  exit 1
}

has_name() {
  dbus-send --session --print-reply --dest=org.freedesktop.DBus / \
    org.freedesktop.DBus.NameHasOwner "string:$NAME" 2>/dev/null | grep -q 'boolean true'
}

reneta "$@" >"$log" 2>&1 &
pid=$!

for ((i = 0; i < TIMEOUT; i++)); do
  if has_name; then break; fi
  kill -0 "$pid" 2>/dev/null || fail "aplikacja zakończyła się przed rejestracją MPRIS"
  sleep 1
done
has_name || fail "brak $NAME na szynie po ${TIMEOUT} s"

identity="$(dbus-send --session --print-reply --dest="$NAME" /org/mpris/MediaPlayer2 \
  org.freedesktop.DBus.Properties.Get string:org.mpris.MediaPlayer2 string:Identity)"
grep -q '"Reneta"' <<<"$identity" || fail "nieoczekiwana tożsamość MPRIS: $identity"
echo "MPRIS: $NAME, Identity = Reneta"
grep -E '^\[(start|widevine)\]' "$log" || true

kill -TERM "$pid"
code=0
wait "$pid" || code=$?
[[ "$code" -eq 0 ]] || fail "kod wyjścia po SIGTERM: $code"
echo "Zakończenie po SIGTERM: kod 0"
