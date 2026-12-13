import { expect, test, type Page } from "@playwright/test";
import { openFromDesktop, startDesktop, win } from "./helpers";

async function reboot(page: Page) {
  await page.reload();
  await expect(page.getByTestId("boot")).toBeVisible();
  await page.keyboard.press("Space");
  await expect(page.getByTestId("boot")).toHaveCount(0);
}

test("Search finds a track from the keyboard and opens it in Music", async ({ page }) => {
  await startDesktop(page);
  await page.keyboard.press("Alt+KeyS");
  const input = page.getByTestId("search-input");
  await expect(input).toBeFocused();
  await input.fill("rihanna");
  await expect(page.locator('[data-result="track:mxr-stay-soul-refix"]')).toBeVisible();
  await page.keyboard.press("Enter");
  await expect(page.getByTestId("search-overlay")).toHaveCount(0);
  await expect(win(page, "music")).toBeVisible();
  await expect(page.getByTestId("music")).toContainText("Stay (MXR Soul ReFix)");
  // "/" opens it too, Esc closes
  await page.locator("body").click({ position: { x: 600, y: 300 } });
  await page.getByTestId("search-button").click();
  await page.getByTestId("search-input").fill("zzqx");
  await expect(page.getByTestId("search-results")).toContainText("Nothing matches");
  await page.keyboard.press("Escape");
  await expect(page.getByTestId("search-overlay")).toHaveCount(0);
});

test("Files browses folders, opens a work in its app, and deletes and restores through the Recycle Bin", async ({ page }) => {
  await startDesktop(page);
  await openFromDesktop(page, "explorer");
  const ex = page.getByTestId("explorer");
  await expect(ex).toHaveAttribute("data-folder", "computer");
  await page.getByTestId("explorer-items").locator('[data-node="archive"]').dblclick();
  await expect(ex).toHaveAttribute("data-folder", "archive");
  await page.locator('[data-node="archive/personal-projects"]').dblclick();
  await expect(page.getByTestId("explorer-path")).toContainText("Personal Projects");
  await page.getByRole("button", { name: "Back (Alt+Left)" }).click();
  await expect(ex).toHaveAttribute("data-folder", "archive");
  await page.getByRole("button", { name: "Forward (Alt+Right)" }).click();

  const art = page.locator('[data-node="archive/personal-projects/mxr-release-artwork"]');
  await art.dblclick();
  await expect(win(page, "photoshop")).toBeVisible();
  await expect(win(page, "photoshop")).toContainText("mxr-release-artwork");

  await page.keyboard.press("Alt+KeyW"); // close Photoshop, Files is on top again
  await art.click();
  await page.keyboard.press("Delete");
  await expect(art).toHaveCount(0);
  await expect(page.getByTestId("explorer-bin")).toContainText("1");

  await page.getByTestId("explorer-bin").click();
  const bin = page.getByTestId("recycle-bin");
  await expect(bin).toHaveAttribute("data-count", "1");
  await bin.locator('[data-binned="archive/personal-projects/mxr-release-artwork"]').click();
  await page.getByTestId("bin-restore").click();
  await expect(bin).toHaveAttribute("data-count", "0");
  await expect(art).toHaveCount(1);
});

test("emptying the bin keeps files hidden after a reload; Settings reset brings them back", async ({ page }) => {
  await startDesktop(page);
  await openFromDesktop(page, "terminal");
  const input = page.getByTestId("terminal-input");
  await input.fill("rm /archive/personal-projects/mxr-logo.ai");
  await input.press("Enter");
  await expect(page.getByTestId("terminal-output")).toContainText("Moved MXR Logo to the Recycle Bin");
  await openFromDesktop(page, "recycle-bin");
  await page.getByTestId("bin-empty").click();
  await page.getByTestId("bin-confirm-empty").click();
  await expect(page.getByTestId("recycle-bin")).toHaveAttribute("data-count", "0");

  await reboot(page);
  await page.keyboard.press("Alt+KeyS");
  await page.getByTestId("search-input").fill("mxr logo");
  await expect(page.getByTestId("search-results")).toContainText("Nothing matches");
  await page.keyboard.press("Escape");

  await page.locator('[data-dock="settings"]').click();
  await expect(win(page, "settings")).toBeVisible();
  await page.getByRole("button", { name: "System" }).click();
  await page.getByTestId("settings-reset").click();
  await page.getByTestId("settings-reset-confirm").click();
  await expect(page.getByTestId("boot")).toBeVisible();
  await page.keyboard.press("Space");
  await expect(page.getByTestId("boot")).toHaveCount(0);
  await page.keyboard.press("Alt+KeyS");
  await page.getByTestId("search-input").fill("mxr logo");
  await expect(page.locator('[data-result="work:mxr-logo"]')).toBeVisible();
});

test("Terminal navigates, completes, recalls history and opens files", async ({ page }) => {
  await startDesktop(page);
  await openFromDesktop(page, "terminal");
  const t = page.getByTestId("terminal");
  const input = page.getByTestId("terminal-input");
  await expect(input).toBeFocused();
  await input.fill("cd arc");
  await input.press("Tab");
  await expect(input).toHaveValue("cd archive/");
  await input.press("Enter");
  await expect(t).toHaveAttribute("data-cwd", "archive");
  await input.fill("ls");
  await input.press("Enter");
  await expect(page.getByTestId("terminal-output")).toContainText("commercial-work/");
  await input.press("ArrowUp");
  await expect(input).toHaveValue("ls");
  await input.fill("nope");
  await input.press("Enter");
  await expect(page.getByTestId("terminal-output")).toContainText("command not found");
  await input.fill("open /music/productions/mxr-kuporona.wav");
  await input.press("Enter");
  await expect(win(page, "music")).toBeVisible();
  await expect(page.getByTestId("music")).toContainText("Kuporona");
  await page.keyboard.press("Alt+KeyW");
  await input.fill("clear");
  await input.press("Enter");
  await expect(page.getByTestId("terminal-output")).not.toContainText("command not found");
});

test("Settings changes the wallpaper and sound, and they persist", async ({ page }) => {
  await startDesktop(page);
  await page.getByRole("menuitem", { name: /menu$/ }).first().click();
  await page.getByRole("menuitem", { name: "Settings…" }).click();
  await expect(win(page, "settings")).toBeVisible();
  await page.locator('[data-wallpaper-option="graphite"]').click();
  await expect(page.locator('[data-shell] > [data-wallpaper]')).toHaveAttribute("data-wallpaper", "graphite");
  await page.getByRole("button", { name: "Sound" }).click();
  await page.getByTestId("settings-sound-toggle").uncheck();
  await page.getByRole("button", { name: "Keyboard" }).click();
  await expect(page.getByTestId("settings-shortcuts")).toContainText("Search");
  await reboot(page);
  await expect(page.locator('[data-shell] > [data-wallpaper]')).toHaveAttribute("data-wallpaper", "graphite");
  const prefs = await page.evaluate(() => JSON.parse(localStorage.getItem("os:prefs:v1") ?? "{}"));
  expect(prefs.sound).toBe(false);
});
