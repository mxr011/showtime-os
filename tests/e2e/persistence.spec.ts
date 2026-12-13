import { expect, test } from "@playwright/test";
import { openFromDesktop, startDesktop, win } from "./helpers";

test("wallpaper choice persists across visits", async ({ page }) => {
  await startDesktop(page);
  await page.locator("[data-desktop]").click({ button: "right", position: { x: 700, y: 400 } });
  await page.getByTestId("wallpaper-graphite").click();
  await expect(page.locator('[data-wallpaper="graphite"]')).toHaveCount(1);
  await page.reload();
  await expect(page.locator('[data-wallpaper="graphite"]')).toHaveCount(1);
});

test("identity choice persists and sets the tokens", async ({ page }) => {
  await startDesktop(page, "/?identity=slate");
  await expect(page.locator("html")).toHaveAttribute("data-identity", "slate");
  await page.goto("/");
  await expect(page.locator("html")).toHaveAttribute("data-identity", "slate");
});

test("volume and sound preferences are read from storage", async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem("os:prefs:v1", JSON.stringify({ booted: true, volume: 0.25, sound: false })));
  await page.goto("/");
  const read = () => page.evaluate(() => (window as unknown as { __os: { sys: { getState: () => { ready: boolean; prefs: { volume: number; sound: boolean } } } } }).__os.sys.getState());
  await expect.poll(async () => (await read()).ready).toBe(true);
  const { prefs } = await read();
  expect(prefs.volume).toBe(0.25);
  expect(prefs.sound).toBe(false);
});

test("open windows survive a reload in the same tab", async ({ page }) => {
  await startDesktop(page);
  await openFromDesktop(page, "test-pattern");
  await openFromDesktop(page, "documents");
  await win(page, "documents").getByTestId("win-minimize").click();
  await page.waitForTimeout(400); // session write is debounced
  await page.reload();
  await expect(win(page, "test-pattern")).toBeVisible();
  await expect(win(page, "documents")).toHaveAttribute("data-state", "minimized");
});
