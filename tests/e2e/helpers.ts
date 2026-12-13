import { expect, type Page } from "@playwright/test";

/** Load the OS and skip the boot with a key press. */
export async function startDesktop(page: Page, path = "/") {
  await page.goto(path);
  await expect(page.getByTestId("boot")).toBeVisible();
  await page.keyboard.press("Space");
  await expect(page.getByTestId("boot")).toHaveCount(0);
}

export const win = (page: Page, app: string) => page.locator(`[data-window-id][data-app="${app}"]`);

export async function bounds(page: Page, app: string, nth = 0) {
  const v = await win(page, app).nth(nth).getAttribute("data-bounds");
  const [x, y, w, h] = (v ?? "").split(",").map(Number);
  return { x, y, w, h };
}

/** Wait for a window's open/maximise animations to finish (geometry is stable after). */
export async function settle(page: Page, app: string) {
  await win(page, app).last().evaluate((el) => Promise.all(el.getAnimations({ subtree: false }).map((a) => a.finished)));
  await page.waitForTimeout(260); // maximise/restore CSS transition
}

export async function openFromDesktop(page: Page, app: string) {
  await page.locator(`[data-icon="${app}"]`).dblclick();
  await expect(win(page, app).last()).toBeVisible();
  await settle(page, app);
}
