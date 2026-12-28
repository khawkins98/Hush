// Native WebdriverIO smoke. See tests/e2e-tauri/README.md for prerequisites.
import { spawn, type ChildProcess } from "node:child_process";
import { existsSync, mkdtempSync, rmSync } from "node:fs";
import { once } from "node:events";
import { tmpdir } from "node:os";
import { resolve } from "node:path";

declare global {
  namespace WebdriverIO {
    interface Capabilities {
      "tauri:options"?: { application: string };
    }
  }
}

// Default to a local debug build. The package smoke supplies the extracted binary.
const platform = process.platform;
const projectRoot = import.meta.dirname;
const targetDir = resolve(projectRoot, "src-tauri/target/debug");

function resolveAppPath(): string {
  if (platform === "darwin") {
    return resolve(targetDir, "bundle/macos/Hush.app/Contents/MacOS/hush");
  }
  if (platform === "win32") {
    return resolve(targetDir, "hush.exe");
  }
  // Linux: tauri-driver expects the unbundled binary, not the
  // .deb / .AppImage. The bundler still produces the binary at
  // `target/debug/hush` regardless of which bundle format it
  // wraps it into.
  return resolve(targetDir, "hush");
}

const appPath = process.env.HUSH_TEST_BINARY || resolveAppPath();
let profile: string | undefined;

// Track the tauri-driver child so the WDIO `onComplete` hook can
// shut it down. Without this the driver lingers until the next
// `npm run test:e2e:tauri` invocation hits a port collision.
let tauriDriver: ChildProcess | undefined;

export const config: WebdriverIO.Config = {
  runner: "local",

  tsConfigPath: "./tests/e2e-tauri/tsconfig.json",

  specs: ["./tests/e2e-tauri/specs/**/*.spec.ts"],

  maxInstances: 1, // tauri-driver is a single-binary driver

  // tauri-driver listens on 4444 by default; the WDIO host config
  // matches that. The capabilities object is "the standard
  // WebDriver shape, with Tauri-specific bits passed through the
  // `tauri:options` namespace" per the upstream docs.
  hostname: "127.0.0.1",
  port: 4444,
  capabilities: [
    {
      "wdio:enforceWebDriverClassic": true,
      "tauri:options": {
        application: appPath,
      },
    },
  ],

  logLevel: "info",
  outputDir: resolve(projectRoot, "tests/e2e-tauri/.wdio-logs"),

  framework: "mocha",
  reporters: ["spec"],
  mochaOpts: {
    ui: "bdd",
    timeout: 60_000,
  },

  // Spawn `tauri-driver` before the first session opens. The
  // driver itself is a Rust binary the user installs via
  // `cargo install tauri-driver --locked` (see
  // `tests/e2e-tauri/README.md` for the prereq list).
  async onPrepare() {
    if (!existsSync(appPath)) {
      throw new Error(
        `tauri-driver: app binary not found at ${appPath}. ` +
          `Did you forget to \`npm run tauri build -- --debug\` first?`,
      );
    }
    // WebKitWebDriver launches the real app. Without isolation it can
    // open or migrate the developer's database and reuse onboarding state.
    const env = { ...process.env };
    if (platform === "linux") {
      profile = mkdtempSync(resolve(tmpdir(), "hush-wdio-"));
      env.HOME = profile;
      env.XDG_DATA_HOME = resolve(profile, "data");
      env.XDG_CONFIG_HOME = resolve(profile, "config");
      env.XDG_CACHE_HOME = resolve(profile, "cache");
      env.XDG_STATE_HOME = resolve(profile, "state");
    }
    tauriDriver = spawn("tauri-driver", [], {
      env,
      stdio: ["ignore", "inherit", "inherit"],
    });
    await once(tauriDriver, "spawn");
  },

  async onComplete() {
    if (tauriDriver?.exitCode === null && !tauriDriver.signalCode) {
      const exited = once(tauriDriver, "exit");
      if (tauriDriver.kill("SIGTERM")) await exited;
    }
    if (profile) rmSync(profile, { recursive: true, force: true });
  },
};
