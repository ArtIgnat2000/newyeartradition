import { expect, test } from "@playwright/test";

// Кнопка «Текст» в нижней панели открывает текст выступления текущего слайда.
// Докладчик читает его с телефона, пока слайд показывается на проекторе.

test("every slide opens its own speaker note from the toolbar button", async ({
  page,
}) => {
  await page.goto("/");
  const trigger = page.locator("#openNotes");
  const dialog = page.locator("#speakerNotes");
  const title = page.locator("#speakerNotesTitle");
  const step = page.locator("#speakerNotesStep");
  const body = page.locator("#speakerNotesBody");
  const segments = page.locator("#progress .progress-seg");

  await expect(trigger).toBeVisible();
  await expect(segments).toHaveCount(14);

  for (let index = 0; index < 14; index += 1) {
    await segments.nth(index).click();
    const slideTitle = await page
      .locator(".slide.active")
      .getAttribute("data-title");

    await expect(dialog).toBeHidden();
    await expect(trigger).toBeEnabled();
    await expect(trigger).toHaveAttribute(
      "aria-label",
      `Текст выступления: ${slideTitle}`,
    );

    await trigger.click();
    await expect(dialog).toBeVisible();
    await expect(title).toHaveText(slideTitle);
    await expect(step).toHaveText(`Слайд ${index + 1} из 14`);
    expect((await body.innerText()).trim().length).toBeGreaterThan(40);

    await page.keyboard.press("Escape");
    await expect(dialog).toBeHidden();
    await expect(trigger).toBeFocused();
  }
});

test("speaker notes move between slides and keep the chosen text size", async ({
  page,
}) => {
  await page.goto("/");
  await page.locator("#openNotes").click();
  const dialog = page.locator("#speakerNotes");
  const previous = dialog.getByRole("button", { name: "Предыдущий слайд" });
  const next = dialog.getByRole("button", { name: "Следующий слайд" });
  const title = page.locator("#speakerNotesTitle");
  const step = page.locator("#speakerNotesStep");
  const body = page.locator("#speakerNotesBody");

  await expect(title).toHaveText("Волшебное путешествие");
  await expect(previous).toBeDisabled();
  await next.click();
  await expect(title).toHaveText("Россия");
  await expect(step).toHaveText("Слайд 2 из 14");
  await expect(body).toContainText("одиннадцать часовых поясов");
  await expect(previous).toBeEnabled();
  await previous.click();
  await expect(title).toHaveText("Волшебное путешествие");

  const initialSize = await body.evaluate((element) =>
    parseFloat(getComputedStyle(element).fontSize),
  );
  await dialog.getByRole("button", { name: "Увеличить текст" }).click();
  const biggerSize = await body.evaluate((element) =>
    parseFloat(getComputedStyle(element).fontSize),
  );
  expect(biggerSize).toBeGreaterThan(initialSize);

  await page.keyboard.press("Escape");
  await page.locator("#openNotes").click();
  await expect(body).toHaveCSS("font-size", `${biggerSize}px`);

  await dialog.getByRole("button", { name: "Уменьшить текст" }).click();
  await expect(body).toHaveCSS("font-size", `${initialSize}px`);
});

test("the Volga note highlights the region chosen on the slide", async ({
  page,
}) => {
  await page.goto("/");
  await page
    .getByRole("button", {
      name: "Перейти к слайду 10: Поволжье — Новый год",
    })
    .click();
  await page.locator(".volga-region-choice").nth(1).click();
  await page.locator("#openNotes").click();

  const blocks = page.locator("#speakerNotesBody .notes-block");
  await expect(blocks).toHaveCount(3);
  await expect(blocks.nth(1)).toHaveClass(/is-current/);
  await expect(blocks.nth(1)).toContainText("Шорыкйол");
  await expect(page.locator("#speakerNotesBody")).toContainText("Сурхури");
});

test("the note panel fills the screen and stays readable on a phone", async ({
  page,
}) => {
  await page.goto("/");
  await page.locator("#openNotes").click();

  const metrics = await page.evaluate(() => {
    const panel = document.getElementById("speakerNotes");
    const body = document.getElementById("speakerNotesBody");
    const panelRect = panel.getBoundingClientRect();
    const closeRect = panel
      .querySelector(".notes-close")
      .getBoundingClientRect();
    return {
      coversViewport:
        panelRect.top <= 0.5 &&
        panelRect.left <= 0.5 &&
        panelRect.bottom >= window.innerHeight - 0.5 &&
        panelRect.right >= window.innerWidth - 0.5,
      bodyScrolls: getComputedStyle(body).overflowY === "auto",
      fontSize: parseFloat(getComputedStyle(body).fontSize),
      closeTarget: Math.min(closeRect.width, closeRect.height),
      textFits: body.scrollWidth <= body.clientWidth,
      noHorizontalOverflow:
        document.documentElement.scrollWidth <= window.innerWidth,
    };
  });

  expect(metrics.coversViewport).toBe(true);
  expect(metrics.bodyScrolls).toBe(true);
  expect(metrics.fontSize).toBeGreaterThanOrEqual(17);
  expect(metrics.closeTarget).toBeGreaterThanOrEqual(44);
  expect(metrics.textFits).toBe(true);
  expect(metrics.noHorizontalOverflow).toBe(true);
});
