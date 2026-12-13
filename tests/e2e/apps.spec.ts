import { expect, test, type Page } from "@playwright/test";
import { openFromDesktop, startDesktop, win } from "./helpers";

const tcFrames = (tc: string) => {
  const [h, m, s, f] = tc.split(":").map(Number);
  return ((h * 60 + m) * 60 + s) * 25 + f;
};

async function maximize(page: Page, app: string) {
  await win(page, app).getByTestId("titlebar").dblclick();
  await expect(win(page, app)).toHaveAttribute("data-maximized", "true");
}

test.describe("Premiere Pro", () => {
  test.beforeEach(async ({ page }) => {
    await startDesktop(page);
    await openFromDesktop(page, "premiere");
    await maximize(page, "premiere");
  });

  test("opens a sequence of real media with video and audio clips", async ({ page }) => {
    const pr = page.getByTestId("premiere");
    await expect(pr).toHaveAttribute("data-sequence", /.+/);
    await expect(pr.locator("[data-clip]").first()).toBeVisible();
    await expect(pr.getByTestId("work-info")).toBeVisible();
    await expect(pr).toContainText("Not affiliated with or endorsed by Adobe");
  });

  test("clicking the timeline seeks the real video; frame steps move one frame", async ({ page }) => {
    await page.getByTestId("pr-seq-vodacom-brand-manifesto").click();
    await expect(page.getByTestId("premiere")).toHaveAttribute("data-sequence", "vodacom-brand-manifesto");
    await expect(win(page, "premiere").getByTestId("titlebar")).toContainText("Brand Manifesto");
    const box = (await page.getByTestId("pr-timeline-scroll").boundingBox())!;
    await page.mouse.click(box.x + box.width * 0.4, box.y + 60);
    const video = page.getByTestId("pr-video");
    await expect.poll(() => video.evaluate((v: HTMLVideoElement) => v.currentTime)).toBeGreaterThan(20);
    const before = tcFrames((await page.getByTestId("pr-monitor-tc").textContent())!);
    await page.keyboard.press("ArrowRight");
    await page.keyboard.press("ArrowRight");
    const after = tcFrames((await page.getByTestId("pr-monitor-tc").textContent())!);
    expect(after - before).toBe(2);
    await page.keyboard.press("Home");
    await expect(page.getByTestId("pr-monitor-tc")).toHaveText("00:00:00:00");
  });

  test("space plays and pauses; the playhead follows playback", async ({ page }) => {
    await page.getByTestId("pr-seq-vodacom-brand-manifesto").click();
    await page.getByTestId("premiere").focus();
    await page.keyboard.press("Space");
    await expect.poll(async () => tcFrames((await page.getByTestId("pr-timeline-tc").textContent())!), { timeout: 8000 }).toBeGreaterThan(10);
    await page.keyboard.press("Space");
    const t1 = await page.getByTestId("pr-timeline-tc").textContent();
    await page.waitForTimeout(400);
    await expect(page.getByTestId("pr-timeline-tc")).toHaveText(t1!);
  });

  test("zoom keys change the timeline scale and backslash fits it again", async ({ page }) => {
    const scroll = page.getByTestId("pr-timeline-scroll");
    await page.getByTestId("premiere").focus();
    await page.keyboard.press("\\");
    await page.waitForTimeout(300);
    const fit = Number(await scroll.getAttribute("data-pps"));
    await page.keyboard.press("=");
    await expect.poll(async () => Number(await scroll.getAttribute("data-pps"))).toBeGreaterThan(fit);
    await page.keyboard.press("\\");
    await expect.poll(async () => Number(await scroll.getAttribute("data-pps"))).toBeCloseTo(fit, 2);
  });
});

test.describe("After Effects", () => {
  test("eye and solo switches change what the viewer plays", async ({ page }) => {
    await startDesktop(page);
    await openFromDesktop(page, "after-effects");
    await maximize(page, "after-effects");
    await page.getByTestId("ae-comp-kfc-add-hope").click();
    const viewer = page.getByTestId("ae-viewer");
    await expect(viewer).toHaveAttribute("data-layer", "preview.mp4");
    await page.getByRole("button", { name: "Hide layer 1" }).click();
    await expect(viewer).toHaveAttribute("data-layer", "stats-1.mp4");
    await page.getByRole("button", { name: "Solo layer 3" }).click();
    await expect(viewer).toHaveAttribute("data-layer", "stats-2.mp4");
    const g = (await page.getByTestId("ae-graph").boundingBox())!;
    await page.mouse.click(g.x + g.width / 2, g.y + 40);
    await expect.poll(() => page.getByTestId("ae-video").evaluate((v: HTMLVideoElement) => v.currentTime)).toBeGreaterThan(5);
  });
});

test.describe("Photoshop", () => {
  test("opens a document, samples real pixels, hides layers and zooms", async ({ page }) => {
    await startDesktop(page);
    await openFromDesktop(page, "photoshop");
    await maximize(page, "photoshop");
    await page.getByTestId("ps-open-nike-af1-product-reveal").click();
    await expect(page.getByTestId("photoshop")).toHaveAttribute("data-doc", "nike-af1-product-reveal");
    const canvas = page.getByTestId("ps-canvas");
    await expect(page.getByTestId("ps-zoom")).toHaveText(/\d+%/);
    const z0 = Number(await canvas.getAttribute("data-zoom"));

    await page.getByRole("button", { name: "Eyedropper tool (I)" }).click();
    const box = (await canvas.boundingBox())!;
    await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
    await expect(page.getByTestId("ps-sample")).toContainText(/#[0-9A-F]{6}/);

    const top = page.getByTestId("ps-layers").getByRole("option").first();
    const name = await top.getAttribute("data-layer");
    await page.getByRole("button", { name: `Hide ${name}` }).click();
    await expect(canvas.locator(`img[data-layer="${name}"]`)).toHaveCSS("opacity", "0");

    await page.getByRole("button", { name: /Zoom tool/ }).click();
    await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
    await expect.poll(async () => Number(await canvas.getAttribute("data-zoom"))).toBeGreaterThan(z0);
  });
});

test.describe("phone (390 × 844)", () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });

  test("creative apps use their compact layouts", async ({ page }) => {
    await startDesktop(page);
    for (const app of ["premiere", "after-effects", "photoshop"]) {
      await page.getByTestId("home-grid").locator(`[data-icon="${app}"]`).tap();
      await expect(page.locator(`[data-testid="${app}"][data-layout="compact"]`)).toBeVisible();
      await win(page, app).getByTestId("mobile-home").tap();
    }
  });
});
