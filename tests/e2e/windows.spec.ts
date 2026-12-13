import { expect, test } from "@playwright/test";
import { bounds, openFromDesktop, settle, startDesktop, win } from "./helpers";

const AREA = { x: 0, y: 28, w: 1440, h: 900 - 28 - 72 };

test.beforeEach(async ({ page }) => startDesktop(page));

test("double-click opens an app; single click only selects", async ({ page }) => {
  await page.locator('[data-icon="photoshop"]').click();
  await expect(page.locator('[data-icon="photoshop"]')).toHaveAttribute("aria-selected", "true");
  await expect(win(page, "photoshop")).toHaveCount(0);
  await openFromDesktop(page, "photoshop");
  await expect(win(page, "photoshop")).toHaveAttribute("data-focused", "true");
  await expect(win(page, "photoshop")).toContainText("Not affiliated with or endorsed by Adobe");
});

test("close removes the window", async ({ page }) => {
  await openFromDesktop(page, "test-pattern");
  await win(page, "test-pattern").getByTestId("win-close").click();
  await expect(win(page, "test-pattern")).toHaveCount(0);
});

test("minimise keeps state; the dock restores it", async ({ page }) => {
  await openFromDesktop(page, "test-pattern");
  const w = win(page, "test-pattern");
  await w.getByTestId("win-minimize").click();
  await expect(w).toHaveAttribute("data-state", "minimized");
  await expect(w).toBeHidden();
  await page.locator('[data-dock="test-pattern"]').click();
  await expect(w).toHaveAttribute("data-state", "normal");
  await expect(w).toBeVisible();
  await expect(w).toHaveAttribute("data-focused", "true");
});

test("maximise fills the work area without covering the bars; restore returns the old bounds", async ({ page }) => {
  await openFromDesktop(page, "test-pattern");
  const before = await bounds(page, "test-pattern");
  await win(page, "test-pattern").getByTestId("win-maximize").click();
  await expect(win(page, "test-pattern")).toHaveAttribute("data-state", "maximized");
  expect(await bounds(page, "test-pattern")).toEqual(AREA);
  await win(page, "test-pattern").getByTestId("win-maximize").click();
  expect(await bounds(page, "test-pattern")).toEqual(before);
});

test("double-clicking the title bar maximises", async ({ page }) => {
  await openFromDesktop(page, "test-pattern");
  await win(page, "test-pattern").getByTestId("titlebar").dblclick({ position: { x: 200, y: 16 } });
  await expect(win(page, "test-pattern")).toHaveAttribute("data-state", "maximized");
});

test("dragging the title bar moves the window", async ({ page }) => {
  await openFromDesktop(page, "test-pattern");
  const b = await bounds(page, "test-pattern");
  await page.mouse.move(b.x + 200, b.y + 16);
  await page.mouse.down();
  await page.mouse.move(b.x + 300, b.y + 116, { steps: 8 });
  await page.mouse.up();
  const after = await bounds(page, "test-pattern");
  expect(after.x).toBe(b.x + 100);
  expect(after.y).toBe(b.y + 100);
  expect(after.w).toBe(b.w);
});

test("dragging a maximised window restores it under the pointer", async ({ page }) => {
  await openFromDesktop(page, "test-pattern");
  await win(page, "test-pattern").getByTestId("win-maximize").click();
  await settle(page, "test-pattern");
  await page.mouse.move(700, 44);
  await page.mouse.down();
  await page.mouse.move(700, 300, { steps: 8 });
  await page.mouse.up();
  await expect(win(page, "test-pattern")).toHaveAttribute("data-state", "normal");
  const b = await bounds(page, "test-pattern");
  expect(b.w).toBe(620);
});

test("resizing from the corner changes the size and respects the minimum", async ({ page }) => {
  await openFromDesktop(page, "test-pattern");
  const b = await bounds(page, "test-pattern");
  const corner = win(page, "test-pattern").locator('[data-edge="se"]');
  const box = (await corner.boundingBox())!;
  await page.mouse.move(box.x + 4, box.y + 4);
  await page.mouse.down();
  await page.mouse.move(box.x + 84, box.y + 64, { steps: 6 });
  await page.mouse.up();
  let a = await bounds(page, "test-pattern");
  expect(a.w).toBe(b.w + 80);
  expect(a.h).toBe(b.h + 60);
  await page.mouse.move(box.x + 84, box.y + 64);
  await page.mouse.down();
  await page.mouse.move(box.x - 900, box.y - 900, { steps: 6 });
  await page.mouse.up();
  a = await bounds(page, "test-pattern");
  expect(a.w).toBe(380);
  expect(a.h).toBe(300);
});

test("several windows: clicking raises and focuses; dock and Alt+` switch", async ({ page }) => {
  await openFromDesktop(page, "test-pattern");
  await openFromDesktop(page, "documents");
  const tp = win(page, "test-pattern");
  const docs = win(page, "documents");
  await expect(docs).toHaveAttribute("data-focused", "true");
  await page.locator('[data-dock="test-pattern"]').click();
  await expect(tp).toHaveAttribute("data-focused", "true");
  const z = async (l: typeof tp) => Number(await l.evaluate((el) => getComputedStyle(el).zIndex));
  expect(await z(tp)).toBeGreaterThan(await z(docs));
  await page.keyboard.press("Alt+Backquote");
  await expect(docs).toHaveAttribute("data-focused", "true");
});

test("clicking the dock icon of the focused app minimises it", async ({ page }) => {
  await openFromDesktop(page, "music");
  await page.locator('[data-dock="music"]').click();
  await expect(win(page, "music")).toHaveAttribute("data-state", "minimized");
});

test("non-single-instance apps open several windows; single-instance apps reuse theirs", async ({ page }) => {
  await openFromDesktop(page, "test-pattern");
  await win(page, "test-pattern").getByRole("button", { name: "Open another" }).click();
  await expect(win(page, "test-pattern")).toHaveCount(2);
  await openFromDesktop(page, "premiere");
  await page.locator('[data-icon="premiere"]').dblclick({ force: true }).catch(() => {});
  await page.locator('[data-dock="premiere"]').click(); // focused → minimises, never duplicates
  await expect(win(page, "premiere")).toHaveCount(1);
});

test("keyboard: Alt+M minimises, Alt+ArrowUp maximises, Alt+W closes, Alt+D shows the desktop", async ({ page }) => {
  await openFromDesktop(page, "test-pattern");
  const w = win(page, "test-pattern");
  await page.keyboard.press("Alt+ArrowUp");
  await expect(w).toHaveAttribute("data-state", "maximized");
  await page.keyboard.press("Alt+M");
  await expect(w).toHaveAttribute("data-state", "minimized");
  await page.locator('[data-dock="test-pattern"]').click();
  await page.keyboard.press("Alt+D");
  await expect(w).toHaveAttribute("data-state", "minimized");
  await page.locator('[data-dock="test-pattern"]').click();
  await page.keyboard.press("Alt+W");
  await expect(w).toHaveCount(0);
});

test("keyboard: arrows move the desktop selection and Enter opens", async ({ page }) => {
  await page.locator('[data-icon="after-effects"]').click();
  await page.keyboard.press("ArrowDown");
  await expect(page.locator('[data-icon="premiere"]')).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(win(page, "premiere")).toBeVisible();
  await expect(win(page, "premiere")).toBeFocused();
});

test("title bar keyboard control moves the window", async ({ page }) => {
  await openFromDesktop(page, "test-pattern");
  const b = await bounds(page, "test-pattern");
  await win(page, "test-pattern").locator("h2").focus();
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("Shift+ArrowDown");
  const a = await bounds(page, "test-pattern");
  expect(a.x).toBe(b.x + 16);
  expect(a.h).toBe(b.h + 16);
});

test("right-click opens the desktop menu and Escape closes it", async ({ page }) => {
  await page.locator("[data-desktop]").click({ button: "right", position: { x: 700, y: 400 } });
  await expect(page.getByTestId("context-menu")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByTestId("context-menu")).toHaveCount(0);
});

test("the system bar menus work and list open windows", async ({ page }) => {
  await openFromDesktop(page, "test-pattern");
  await page.locator('[data-menu="window"]').dispatchEvent("pointerdown");
  const menu = page.getByRole("menu", { name: "Window" });
  await expect(menu).toContainText("Test Pattern");
  await menu.getByRole("menuitem", { name: /Minimise/ }).click();
  await expect(win(page, "test-pattern")).toHaveAttribute("data-state", "minimized");
});

test("a smaller screen pulls windows back inside the work area", async ({ page }) => {
  await openFromDesktop(page, "test-pattern");
  const b = await bounds(page, "test-pattern");
  await page.mouse.move(b.x + 200, b.y + 16);
  await page.mouse.down();
  await page.mouse.move(1300, 700, { steps: 6 });
  await page.mouse.up();
  await page.setViewportSize({ width: 900, height: 700 });
  await expect.poll(async () => (await bounds(page, "test-pattern")).x).toBeLessThanOrEqual(900 - 96);
  const a = await bounds(page, "test-pattern");
  expect(a.y).toBeLessThanOrEqual(28 + (700 - 28 - 72) - 32);
});

test("five windows open without errors", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  for (const app of ["after-effects", "premiere", "photoshop", "documents", "test-pattern"]) await page.locator(`[data-dock="${app}"]`).click();
  await expect(page.locator("[data-window-id]")).toHaveCount(5);
  expect(errors).toEqual([]);
});
