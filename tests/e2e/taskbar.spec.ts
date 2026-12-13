import { expect, test } from "@playwright/test";
import { startDesktop, win } from "./helpers";

test.use({ viewport: { width: 1440, height: 900 } });

test("the taskbar layout: Start opens apps, search hands off, windows fill the space above the bar", async ({ page }) => {
  await startDesktop(page, "/?layout=taskbar");
  await expect(page.locator('[data-shell="desktop"]')).toHaveAttribute("data-layout", "taskbar");
  await expect(page.getByTestId("system-bar")).toHaveCount(0);

  await page.getByTestId("start-button").click();
  const menu = page.getByTestId("start-menu");
  await expect(menu).toBeVisible();
  await expect(page.getByTestId("start-search")).toBeFocused();
  await menu.locator('[data-start-app="explorer"]').click();
  await expect(menu).toHaveCount(0);
  await expect(win(page, "explorer")).toBeVisible();

  await win(page, "explorer").getByTestId("win-maximize").click();
  await expect(win(page, "explorer")).toHaveAttribute("data-maximized", "true");
  await page.waitForTimeout(300);
  const box = (await win(page, "explorer").boundingBox())!;
  expect(box.y).toBe(0);
  expect(box.height).toBe(900 - 52);

  // the taskbar button minimises the focused app, like Windows
  await page.locator('[data-dock="explorer"]').click();
  await expect(win(page, "explorer")).toHaveAttribute("data-minimized", "true");

  await page.keyboard.press("Alt+KeyX");
  await expect(menu).toBeVisible();
  await page.getByTestId("start-search").pressSequentially("kup");
  await expect(page.getByTestId("search-input")).toHaveValue("kup");
  await expect(page.locator('[data-result="track:mxr-kuporona"]')).toBeVisible();
  await page.keyboard.press("Escape");

  await page.getByTestId("start-button").click();
  await page.getByTestId("start-power").click();
  await page.getByTestId("restart").click();
  await expect(page.getByTestId("boot")).toBeVisible();
});

test("the layout can be switched in Settings and is remembered", async ({ page }) => {
  await startDesktop(page);
  await page.locator('[data-dock="settings"]').click();
  await page.locator('[data-layout-option="taskbar"]').click();
  await expect(page.locator('[data-shell="desktop"]')).toHaveAttribute("data-layout", "taskbar");
  await page.reload();
  await page.keyboard.press("Space");
  await expect(page.locator('[data-shell="desktop"]')).toHaveAttribute("data-layout", "taskbar");
});
