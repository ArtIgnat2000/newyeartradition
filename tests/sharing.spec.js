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
    const image = link.locator("img");
    await image.scrollIntoViewIfNeeded();
    await expect
      .poll(() => image.evaluate((img) => img.complete && img.naturalWidth > 0))
      .toBe(true);
  }
});
