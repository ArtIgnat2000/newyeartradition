import { expect, test } from "@playwright/test";

test("opening and closing slides share the published presentation", async ({
  page,
}) => {
  await page.goto("/");
  await expect(page.locator(".presentation-qr")).toHaveCount(2);
  for (const layout of ["cover", "mindmap"]) {
    if (layout === "mindmap") await page.keyboard.press("End");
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
          .map((animation) => animation.finished.catch(() => {})),
      );
    });
    const placement = await link.evaluate((qr) => {
      const slide = qr.closest(".slide");
      const box = qr.getBoundingClientRect();
      const stage = slide.getBoundingClientRect();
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
    expect(placement.top).toBeCloseTo(12, 0);
    expect(placement.right).toBeCloseTo(12, 0);
    expect(placement.unchanged).toBe(true);
    const image = link.locator("img");
    await image.scrollIntoViewIfNeeded();
    await expect
      .poll(() => image.evaluate((img) => img.complete && img.naturalWidth > 0))
      .toBe(true);
  }
});
