import { expect, test } from "@playwright/test";

/**
 * iPad-проверки: панель управления и верхняя навигация не должны
 * перекрывать содержимое, кнопки — оставаться доступными пальцу.
 */
test("iPad: нижняя панель не перекрывает слайд и не даёт горизонтальной прокрутки", async ({
  page,
}) => {
  await page.goto("/");
  await expect(page.locator(".slide.active h1")).toBeVisible();

  const metrics = await page.evaluate(() => {
    const toolbar = document.querySelector(".toolbar");
    const header = document.querySelector(".top");
    const progress = document.querySelector(".progress");
    const deck = document.getElementById("deck");
    const slide = document.querySelector(".slide.active");
    const toolbarBox = toolbar.getBoundingClientRect();
    const headerBox = header.getBoundingClientRect();
    const progressBox = progress.getBoundingClientRect();
    const style = getComputedStyle(deck);
    return {
      headerTop: headerBox.top,
      progressTop: progressBox.top,
      headerBottom: headerBox.bottom,
      toolbarTop: toolbarBox.top,
      toolbarBottom: toolbarBox.bottom,
      viewportHeight: window.innerHeight,
      viewportWidth: window.innerWidth,
      deckTopPadding: parseFloat(style.paddingTop),
      deckBottomPadding: parseFloat(style.paddingBottom),
      slideBottom: slide.getBoundingClientRect().bottom,
      toolbarOverflow: toolbarBox.height <= 0,
      noHorizontalOverflow:
        document.documentElement.scrollWidth <= window.innerWidth,
      scrollable: deck.scrollHeight >= deck.clientHeight,
    };
  });

  expect(metrics.headerTop).toBe(0);
  expect(Math.abs(metrics.progressTop - metrics.headerBottom)).toBeLessThan(2);
  expect(metrics.toolbarBottom).toBeLessThanOrEqual(metrics.viewportHeight);
  expect(metrics.toolbarTop).toBeLessThan(metrics.viewportHeight);
  expect(metrics.toolbarOverflow).toBe(false);
  // Контент начинается ниже шапки и заканчивается выше панели
  expect(metrics.deckTopPadding).toBeGreaterThanOrEqual(
    metrics.headerBottom + 10,
  );
  expect(metrics.deckBottomPadding).toBeGreaterThanOrEqual(
    metrics.viewportHeight - metrics.toolbarTop + 10,
  );
  expect(metrics.noHorizontalOverflow).toBe(true);
});

test("iPad: кнопки панели достаточно крупные для касания", async ({ page }) => {
  await page.goto("/");
  const sizes = await page.evaluate(() => {
    const read = (selector) => {
      const el = document.querySelector(selector);
      if (!el) return null;
      const box = el.getBoundingClientRect();
      return { width: box.width, height: box.height };
    };
    return {
      prev: read("#previousSlide"),
      next: read("#nextSlide"),
      voice: read("#voiceButton"),
      fullscreen: read(".control.fullscreen"),
    };
  });
  for (const [name, size] of Object.entries(sizes)) {
    expect(size, `${name} должен существовать`).not.toBeNull();
    if (name === "voice") {
      expect(size.height, `${name} высота`).toBeGreaterThanOrEqual(44);
      expect(size.width, `${name} ширина`).toBeGreaterThanOrEqual(44);
    } else {
      expect(size.width, `${name} ширина`).toBeGreaterThanOrEqual(44);
      expect(size.height, `${name} высота`).toBeGreaterThanOrEqual(44);
    }
  }
});

test("верхняя навигация переключает слайды и показывает прогресс", async ({
  page,
}) => {
  await page.goto("/");
  const segments = page.locator(".progress-seg");
  await expect(segments).toHaveCount(13);
  const target = page.getByRole("button", {
    name: /слайду 6: Бурятия — Сагаалган/,
  });
  await target.click();
  await expect(page.locator(".progress-seg.now")).toHaveAttribute(
    "aria-label",
    /слайду 6: Бурятия — Сагаалган/,
  );
  await expect(page.locator("#counter")).toHaveText("6 / 13");
  await expect(target).toHaveAttribute("aria-current", "step");
});

test("кнопка озвучки и глобус живут в нижней панели и следуют за слайдом", async ({
  page,
}) => {
  await page.goto("/");
  const voice = page.locator("#voiceButton");
  const globe = page.locator("#globeButton");
  await expect(voice).toBeVisible();
  await expect(globe).toBeHidden();

  await page.getByRole("button", { name: /слайду 4: Якутия/ }).click();
  await expect(globe).toBeVisible();
  await expect(globe).toHaveAttribute("data-region-key", "yakutia");
  await expect(voice).toHaveAttribute("data-audio-id", "4");

  await page.getByRole("button", { name: /слайду 10: Поволжье/ }).click();
  await expect(voice).toHaveAttribute("data-action", "play-volga-narration");
  await expect(globe).toHaveAttribute("data-region-key", "volga");

  await page
    .getByRole("button", { name: /слайду 13: Новый год объединяет/ })
    .click();
  await expect(globe).toBeHidden();
});
