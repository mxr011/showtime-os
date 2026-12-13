import { expect, test } from "@playwright/test";
import { openFromDesktop, startDesktop, win } from "./helpers";

test("desktop (1440): desktop shell", async ({ page }) => {
  await startDesktop(page);
  await expect(page.locator('[data-shell="desktop"]')).toBeVisible();
});

test("tablet (1024 × 768): desktop shell and windows fit the screen", async ({ page }) => {
  await page.setViewportSize({ width: 1024, height: 768 });
  await startDesktop(page);
  await expect(page.locator('[data-shell="desktop"]')).toBeVisible();
  await openFromDesktop(page, "premiere");
  const v = (await win(page, "premiere").getAttribute("data-bounds"))!.split(",").map(Number);
  expect(v[0] + v[2]).toBeLessThanOrEqual(1024);
  expect(v[3]).toBeLessThanOrEqual(768 - 28 - 72);
});

test.describe("phone (390 × 844)", () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });

  test("home grid, full-screen apps, home and the app switcher", async ({ page }) => {
    await startDesktop(page);
    await expect(page.locator('[data-shell="mobile"]')).toBeVisible();
    await page.getByTestId("home-grid").locator('[data-icon="test-pattern"]').tap();
    const sheet = win(page, "test-pattern");
    await expect(sheet).toBeVisible();
    const box = (await sheet.boundingBox())!;
    expect(box.width).toBe(390);
    await page.getByTestId("mobile-home").tap();
    await expect(sheet).toHaveAttribute("data-state", "minimized");
    await page.getByTestId("home-grid").locator('[data-icon="music"]').tap();
    await page.getByTestId("mobile-switcher").tap();
    await page.getByRole("dialog", { name: "Open apps" }).getByRole("button", { name: "Test Pattern", exact: true }).tap();
    await expect(sheet).toHaveAttribute("data-state", "normal");
  });
});
