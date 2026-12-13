import { expect, test, type Page } from "@playwright/test";
import { openFromDesktop, startDesktop, win } from "./helpers";

async function maximize(page: Page, app: string) {
  await win(page, app).getByTestId("titlebar").dblclick();
  await expect(win(page, app)).toHaveAttribute("data-maximized", "true");
}

test("Music plays an owned track, scrubs, and keeps playing when minimised", async ({ page }) => {
  await startDesktop(page);
  await openFromDesktop(page, "music");
  await page.getByTestId("track-mxr-another-land").click();
  const audio = page.getByTestId("music-audio");
  await expect(page.getByTestId("music")).toHaveAttribute("data-playing", "true");
  await expect.poll(() => audio.evaluate((a: HTMLAudioElement) => a.currentTime)).toBeGreaterThan(0.3);
  const box = (await page.getByTestId("music-scrubber").boundingBox())!;
  await page.mouse.click(box.x + box.width * 0.5, box.y + box.height / 2);
  await expect.poll(() => audio.evaluate((a: HTMLAudioElement) => a.currentTime)).toBeGreaterThan(15);
  await win(page, "music").getByTestId("win-minimize").click();
  await expect(win(page, "music")).toHaveAttribute("data-minimized", "true");
  const t = await audio.evaluate((a: HTMLAudioElement) => a.currentTime);
  await expect.poll(() => audio.evaluate((a: HTMLAudioElement) => a.currentTime)).toBeGreaterThan(t + 0.5);
  expect(await audio.evaluate((a: HTMLAudioElement) => a.paused)).toBe(false);
});

test("Documents opens a page and steps through a slide deck", async ({ page }) => {
  await startDesktop(page);
  await openFromDesktop(page, "documents");
  await page.getByTestId("doc-read-me").click();
  await expect(page.getByTestId("doc-reader")).toContainText("This is a working computer in your browser");
  await page.getByTestId("doc-archive-guide").click();
  const deck = page.getByTestId("doc-deck");
  await expect(deck).toHaveAttribute("data-slide", "1");
  await page.getByRole("button", { name: "Next slide" }).click();
  await expect(deck).toHaveAttribute("data-slide", "2");
});

test("Illustrator shows SVG layers that hide, select and switch to outline", async ({ page }) => {
  await startDesktop(page);
  await openFromDesktop(page, "illustrator");
  await maximize(page, "illustrator");
  const layers = page.getByTestId("ai-layers");
  await expect(layers.locator('[data-layer="X"]')).toBeVisible();
  const mark = page.locator('[data-ai-layer="1:X"]');
  await expect(mark).toBeVisible();
  await page.getByRole("button", { name: "Hide X", exact: true }).click();
  await expect(mark).toBeHidden();
  await page.getByRole("button", { name: "Show X", exact: true }).click();
  await mark.click({ force: true });
  await expect(page.getByTestId("ai-selection")).toBeVisible();
  await page.getByRole("button", { name: "Outline", exact: true }).click();
  await expect(page.getByTestId("illustrator")).toHaveAttribute("data-outline", "true");
});

test("About This Computer shows the system and profile", async ({ page }) => {
  await startDesktop(page);
  await openFromDesktop(page, "about");
  await expect(page.getByTestId("about-overview")).toContainText("Registered to");
  await expect(page.getByTestId("about-overview")).toContainText("Kelvin 6500");
  await page.getByRole("button", { name: "Credits & legal" }).click();
  await expect(page.getByTestId("about-legal")).toContainText("Not affiliated with or endorsed by Adobe");
});

test("Experiments opens a piece in the viewer and closes with Escape", async ({ page }) => {
  await startDesktop(page);
  await openFromDesktop(page, "experiments");
  await page.getByTestId("exp-sample-motion").click();
  await expect(page.getByTestId("exp-viewer")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByTestId("exp-viewer")).toHaveCount(0);
});

test.describe("phone (390 × 844)", () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
  test("Phase 03 apps open in compact layouts", async ({ page }) => {
    await startDesktop(page);
    for (const app of ["illustrator", "documents", "music", "about", "experiments"]) {
      await page.getByTestId("home-grid").locator(`[data-icon="${app}"]`).tap();
      await expect(page.locator(`[data-testid="${app}"][data-layout="compact"]`)).toBeVisible();
      await win(page, app).getByTestId("mobile-home").tap();
    }
  });
});

test("About shows the portrait and photos; Music credits a refix's original artist", async ({ page }) => {
  await startDesktop(page);
  await openFromDesktop(page, "about");
  await page.getByRole("button", { name: "Profile" }).click();
  await expect(page.getByTestId("about-portrait")).toBeVisible();
  await expect.poll(() => page.getByTestId("about-portrait").evaluate((i: HTMLImageElement) => i.naturalWidth)).toBeGreaterThan(0);
  await expect(page.getByTestId("about-photos").locator("img")).toHaveCount(6);
  await openFromDesktop(page, "music");
  await page.getByRole("button", { name: /Remixes/ }).click();
  await expect(page.getByTestId("track-mxr-stay-soul-refix")).toContainText("original by Rihanna");
});
