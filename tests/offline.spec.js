import { expect, test } from "@playwright/test";

test("presentation, speaker notes, media, and standalone speech work offline", async ({
  page,
  context,
}) => {
  await page.goto("/");

  // Wait until the service worker finishes caching both core and media assets.
  await page.locator("#openNotes").click();
  await expect(page.locator("#notesOfflineStatus")).toHaveAttribute(
    "data-state",
    "ready",
    { timeout: 30_000 },
  );
  await expect(page.locator("#notesOfflineLabel")).toContainText(
    "Готово без интернета",
  );
  await expect(page.locator("#openNotes")).toHaveClass(/is-offline-ready/);

  // Toggle "Весь текст" to verify all 14 slide notes appear together.
  await page.locator("#notesAllToggle").click();
  await expect(page.locator(".notes-all-slide")).toHaveCount(14);
  await page.locator("#notesAllToggle").click();
  await expect(page.locator(".notes-all-slide")).toHaveCount(0);

  // Switch the browser context offline and reload.
  await context.setOffline(true);
  await page.reload();
  await expect(page.locator("#counter")).toHaveText("1 / 14");

  const coverOk = await page
    .locator('.slide.active img[src$="cover-ded-moroz-proportioned.jpg"]')
    .evaluate((img) => img.complete && img.naturalWidth > 0);
  expect(coverOk).toBe(true);

  // Verify speaker notes open offline for every slide.
  await page.locator("#openNotes").click();
  await expect(page.locator("#notesOfflineLabel")).toContainText(
    "Без интернета",
  );
  await page.locator("#notesAllToggle").click();
  await expect(page.locator(".notes-all-slide")).toHaveCount(14);
  await page.keyboard.press("Escape");

  // Non-initial slide image must be served from the offline cache.
  await page.locator("#progress .progress-seg").nth(3).click();
  const ysyakhImage = page.locator(
    '.slide.active img[src$="ysyakh-summer-storybook.jpg"]',
  );
  await expect
    .poll(() =>
      ysyakhImage.evaluate((img) => img.complete && img.naturalWidth > 0),
    )
    .toBe(true);

  // Audio HTTP Range request must return 206 Partial Content offline (required on iOS Safari).
  const rangeResult = await page.evaluate(async () => {
    const response = await fetch("audio/narration-04.mp3", {
      headers: { Range: "bytes=0-63" },
    });
    const bytes = await response.arrayBuffer();
    return {
      status: response.status,
      contentRange: response.headers.get("Content-Range"),
      byteLength: bytes.byteLength,
    };
  });
  expect(rangeResult.status).toBe(206);
  expect(rangeResult.contentRange).toMatch(/^bytes 0-63\/\d+$/);
  expect(rangeResult.byteLength).toBe(64);

  // Standalone speech HTML page must also open offline with all 14 slides.
  await page.goto("/tekst-vystupleniya.html");
  await expect(page.locator(".slide-note")).toHaveCount(14);
  await expect(page.locator("h1")).toHaveText("Текст выступления");
  await context.setOffline(false);
});

test("manifest and ?notes=1 shortcut open speaker notes directly", async ({
  page,
}) => {
  const response = await page.request.get("/manifest.webmanifest");
  expect(response.ok()).toBe(true);
  const manifest = await response.json();
  expect(manifest.start_url).toBe("./quest.html");
  expect(manifest.icons.length).toBeGreaterThanOrEqual(2);
  for (const icon of manifest.icons) {
    expect((await page.request.get(`/${icon.src}`)).ok()).toBe(true);
  }

  await page.goto("/quest.html?notes=1");
  await expect(page.locator("#speakerNotes")).toBeVisible();
  await expect(page.locator("#speakerNotesTitle")).toHaveText(
    "Волшебное путешествие",
  );
});
