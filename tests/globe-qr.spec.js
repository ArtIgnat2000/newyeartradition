import { expect, test } from "@playwright/test";

test("globe controls remain clickable below the QR overlay", async ({
  page,
}) => {
  await page.goto("/");
  await page.locator("#progress .progress-seg").nth(1).click();
  const stage = page.locator('.slide[data-layout="russia"] .globe-stage');
  const qr = stage.locator(".presentation-qr");
  await expect(qr).toBeVisible();
  const controls = stage.locator(".globe-controls");
  await expect(controls.locator("button")).toHaveCount(3);
  await expect
    .poll(async () => {
      const qrBox = await qr.boundingBox();
      const controlsBox = await controls.boundingBox();
      return controlsBox.y - (qrBox.y + qrBox.height);
    })
    .toBeGreaterThanOrEqual(11);
  for (const button of await controls.locator("button").all()) {
    await expect(button).toBeInViewport();
    // Trial click checks pointer hit testing, without requiring WebGL to load.
    await button.click({ trial: true });
  }
});
