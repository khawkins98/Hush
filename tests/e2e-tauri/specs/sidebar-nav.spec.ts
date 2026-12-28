import { browser, expect, $ } from "@wdio/globals";

declare global {
  interface Window {
    __TAURI_INTERNALS__: {
      invoke(command: "get_first_run_completed"): Promise<boolean>;
    };
  }
}

describe("native sidebar navigation", () => {
  it("opens a fresh profile and loads empty history through IPC", async () => {
    const dictation = await $('[data-testid="sidebar-nav-dictation"]');
    await dictation.waitForDisplayed({ timeout: 30_000 });
    await expect(dictation).toHaveAttribute("aria-current", "page");

    // Only the Linux driver has a private profile. Never complete the
    // wizard against a developer's existing settings on another platform.
    if (process.platform === "linux") {
      const wizard = await $('[data-testid="wizard-continue-permissions"]');
      await wizard.waitForDisplayed({ timeout: 15_000 });
      await wizard.click();
      await $('[data-testid="wizard-finish"]').click();
      await $('[data-testid="wizard-finish"]').waitForDisplayed({ reverse: true });

      // The modal hides before mark_first_run_completed finishes. Read
      // back the SQLite-backed flag through the WebView's IPC bridge.
      await browser.waitUntil(
        () => browser.execute(() =>
          window.__TAURI_INTERNALS__.invoke("get_first_run_completed"),
        ),
        { timeout: 10_000, timeoutMsg: "Onboarding was not persisted" },
      );
    }

    const history = await $('[data-testid="sidebar-nav-history"]');
    await history.click();
    await expect(history).toHaveAttribute("aria-current", "page");
    await expect(dictation).not.toHaveAttribute("aria-current", "page");

    // The History panel shows an error instead of this text if IPC fails.
    await expect($(".empty-history .empty-text")).toHaveText("Nothing here yet.");
    await dictation.click();
    await expect(dictation).toHaveAttribute("aria-current", "page");
    await expect(history).not.toHaveAttribute("aria-current", "page");
  });
});
