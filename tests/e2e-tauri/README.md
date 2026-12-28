# Native Linux package smoke

The WebdriverIO test runs a real Hush binary through tauri-driver and
WebKitWebDriver. It completes first-run onboarding, reads the saved flag
through IPC, checks which sidebar item is active, opens History through
the real SQLite stack, then returns to Transcribe. The Playwright suite uses mocked IPC.

## Run on Ubuntu 24.04

Install Node 24, stable Rust and the [Linux build dependencies](../../.github/workflows/linux-package.yml).
The headless test also needs WebKitWebDriver, a virtual display and a
private D-Bus session.

```sh
sudo apt-get install webkit2gtk-driver xvfb xauth dbus-x11
cargo install tauri-driver --version 2.2.0 --locked
npm ci
npx tsc --noEmit -p tests/e2e-tauri
npm run tauri build -- --debug --bundles deb
bash scripts/test-linux-package.sh src-tauri/target/debug/bundle/deb/*.deb
```

Pass exactly one locally built package. The script checks the version,
extracts the package without installing it and launches its executable.
The Linux driver gets a temporary home and XDG directories. Close other
Hush instances before running a headed test to avoid single-instance
activation. On a desktop, `npm run test:e2e:tauri` uses the unbundled
debug binary by default. Only Linux isolates the profile and completes
onboarding. Use a disposable account for manual tests on other platforms.
Driver logs go to `tests/e2e-tauri/.wdio-logs/`.

The Linux package workflow runs on PRs touching the release workflow,
bundle configuration, build script or native smoke tooling. It uses a
debug Debian build and read-only repository access. It does not publish
artifacts or exercise signing, AppImage, macOS, Windows, model downloads
or audio devices.
