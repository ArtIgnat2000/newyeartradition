import { expect, test } from "@playwright/test";

test("every slide anchors its QR to the artwork", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator(".presentation-qr")).toHaveCount(14);
  const layouts = await page
    .locator(".slide")
    .evaluateAll((slides) => slides.map((slide) => slide.dataset.layout));
  for (const [index, layout] of layouts.entries()) {
    await page.locator("#progress .progress-seg").nth(index).click();
    const link = page.locator(
      `.slide.active[data-layout="${layout}"] .presentation-qr`,
    );
    await expect(link).toBeVisible();
    await expect(link).toHaveAttribute(
      "href",
      "https://artignat2000.github.io/newyeartradition/",
    );
    await page.evaluate(async () => {
      await document.fonts.ready;
      await Promise.all(
        document
          .getAnimations()
          .filter(
            (animation) =>
              animation.effect?.getTiming().iterations !== Infinity,
          )
          .map((animation) => animation.finished.catch(() => {})),
      );
    });
    const placement = await link.evaluate((qr) => {
      const slide = qr.closest(".slide");
      const box = qr.getBoundingClientRect();
      const visual = slide.querySelector(
        ".cover-visual > img, .globe-stage, .wow-visual > img, .city-preview-grid, .mindmap-board",
      );
      const stage = visual.getBoundingClientRect();
      const height = slide.scrollHeight;
      qr.style.display = "none";
      const unchanged = slide.scrollHeight === height;
      qr.style.display = "";
      return {
        position: getComputedStyle(qr).position,
        top: box.top - stage.top,
        right: stage.right - box.right,
        unchanged,
      };
    });
    expect(placement.position).toBe("absolute");
    expect(Math.abs(placement.top)).toBeLessThanOrEqual(1.5);
    expect(Math.abs(placement.right)).toBeLessThanOrEqual(1.5);
    expect(placement.unchanged).toBe(true);
    const image = link.locator("img");
    await image.scrollIntoViewIfNeeded();
    await expect
      .poll(() => image.evaluate((img) => img.complete && img.naturalWidth > 0))
      .toBe(true);
  }
});
