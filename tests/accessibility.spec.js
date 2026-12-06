import { expect, test } from "@playwright/test";

test("region map dialog traps focus and restores it on Escape", async ({
  page,
}) => {
  await page.goto("/");
  await page
    .getByRole("button", {
      name: "Перейти к слайду 10: Поволжье — Новый год",
    })
    .click();
  const trigger = page.getByRole("button", {
    name: "Открыть глобус: Регионы Поволжья",
  });
  await expect(trigger).toHaveAttribute("data-region-key", "volga");
  await trigger.click();

  const dialog = page.getByRole("dialog", { name: "Регионы Поволжья" });
  const close = page.getByRole("button", { name: "Закрыть глобус" });
  await expect(dialog).toBeVisible();
  await expect(close).toBeFocused();

  await page.keyboard.press("Shift+Tab");
  await expect(
    page.getByRole("link", { name: /Открыть в Google Earth/ }),
  ).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();
  await expect(trigger).toBeFocused();
});

test("toolbar globe follows the region selected on the lunar New Year slide", async ({
  page,
}) => {
  await page.goto("/");
  const globeControl = page.locator("#openGlobe");
  await expect(globeControl).toHaveAttribute(
    "aria-label",
    "Открыть глобус: Россия",
  );

  await page
    .getByRole("button", {
      name: "Перейти к слайду 11: Новый год по лунному календарю",
    })
    .click();
  await expect(globeControl).toHaveAttribute("data-region-key", "kalmykia");

  await page.locator('#regionList [data-region="buryatia"]').click();
  await expect(globeControl).toHaveAttribute(
    "aria-label",
    "Открыть глобус: Бурятия",
  );
  await expect(globeControl).toHaveAttribute("data-region-key", "buryatia");

  await globeControl.click();
  await expect(page.getByRole("dialog", { name: "Бурятия" })).toBeVisible();
});

test("theatre control responds to the F shortcut", async ({ page }) => {
  await page.goto("/");
  await page.keyboard.press("f");
  await expect
    .poll(() =>
      page.evaluate(
        () =>
          Boolean(document.fullscreenElement) ||
          document.body.classList.contains("theatre"),
      ),
    )
    .toBe(true);
  await page.keyboard.press("Escape");
  await expect
    .poll(() =>
      page.evaluate(
        () =>
          !document.fullscreenElement &&
          !document.body.classList.contains("theatre"),
      ),
    )
    .toBe(true);
});
