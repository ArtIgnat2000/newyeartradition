import { expect, test } from "@playwright/test";

test("all thirteen content slides play their own narration from the toolbar", async ({
  page,
}) => {
  // Capture playback requests without depending on an audio device or codec.
  await page.addInitScript(() => {
    window.playedAudio = [];
    HTMLMediaElement.prototype.play = function () {
      const url = new URL(this.src);
      window.playedAudio.push(url.pathname + url.search);
      return Promise.resolve();
    };
  });
  await page.goto("/");
  const voice = page.locator("#voiceControl");
  for (let index = 0; index < 13; index += 1) {
    await page.locator("#progress .progress-seg").nth(index).click();
    await expect(voice).toBeEnabled();
    await expect(voice).toHaveAttribute("data-audio-id", String(index + 1));
    const path =
      index === 9
        ? "/audio/volga-chuvashia.mp3"
        : `/audio/narration-${String(index + 1).padStart(2, "0")}.mp3${index === 12 ? "?v=1.1.11" : index >= 6 && index <= 8 ? "?v=1.1.9" : ""}`;
    await voice.click();
    await expect
      .poll(() => page.evaluate(() => window.playedAudio.at(-1)))
      .toBe(path);
    expect((await page.request.get(path)).ok()).toBe(true);
  }
  // Regional selections must retain their specific recordings.
  await page.locator("#progress .progress-seg").nth(9).click();
  await page
    .locator('.volga-region-choice[data-audio="audio/volga-mari-el.mp3"]')
    .click();
  await voice.click();
  await expect
    .poll(() => page.evaluate(() => window.playedAudio.at(-1)))
    .toBe("/audio/volga-mari-el.mp3");
  await page.keyboard.press("End");
  await expect(voice).toBeDisabled();
});
