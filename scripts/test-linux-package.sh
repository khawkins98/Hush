#!/usr/bin/env bash
# Inspect a locally built Hush Debian package and launch its extracted app.
set -euo pipefail

if [[ $# != 1 || ! -f $1 ]]; then
  echo "Usage: $0 path/to/Hush.deb" >&2
  exit 2
fi

package=$(realpath "$1")
cd "$(dirname "$0")/.."
expected=$(node -p "require('./src-tauri/tauri.conf.json').version")
actual=$(dpkg-deb --field "$package" Version)
if [[ $actual != "$expected" ]]; then
  echo "Expected Hush $expected, found $actual" >&2
  exit 1
fi

root=$(mktemp -d)
trap 'rm -r -- "$root"' EXIT
dpkg-deb --extract "$package" "$root"
export HUSH_TEST_BINARY="$root/usr/bin/hush"
if [[ ! -x $HUSH_TEST_BINARY ]]; then
  echo "Package missing executable /usr/bin/hush" >&2
  exit 1
fi

dbus-run-session -- xvfb-run -a npm run test:e2e:tauri
