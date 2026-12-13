import { expect, test } from "@playwright/test";
import { startDesktop } from "./helpers";

test("first visit boots with the identity, credit line and a skip", async ({ page }) => {
  await page.goto("/");
  const boot = page.getByTestId("boot");
  await expect(boot).toBeVisible();
  await expect(boot).toContainText("Registered to");
  await page.keyboard.press("Enter");
  await expect(boot).toHaveCount(0);
  await expect(page.getByTestId("dock")).toBeVisible();
  await expect(page.getByTestId("notifications")).toContainText("Welcome");
});

test("first boot completes on its own in about 3.6 s", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByTestId("boot")).toBeVisible();
  await expect(page.getByTestId("boot")).toHaveCount(0, { timeout: 5000 });
  await expect(page.getByTestId("start-button")).toBeVisible();
});

test("returning visitors get the short boot", async ({ page }) => {
  await startDesktop(page);
  await page.reload();
  const t0 = Date.now();
  await expect(page.getByTestId("boot")).toHaveCount(0, { timeout: 3000 });
  expect(Date.now() - t0).toBeLessThan(2000);
  await expect(page.getByTestId("notifications")).not.toContainText("Welcome");
});

test("reduced motion shows a still boot and still reaches the desktop", async ({ browser }) => {
  const ctx = await browser.newContext({ reducedMotion: "reduce", viewport: { width: 1440, height: 900 } });
  const page = await ctx.newPage();
  await page.goto("/");
  await expect(page.getByTestId("boot")).toHaveCount(0, { timeout: 2000 });
  await expect(page.getByTestId("dock")).toBeVisible();
  await ctx.close();
});

test("restart replays the boot", async ({ page }) => {
  await startDesktop(page);
  await page.getByTestId("start-button").click();
  await page.getByTestId("start-power").click();
  await page.getByTestId("restart").click();
  await expect(page.getByTestId("boot")).toBeVisible();
});
