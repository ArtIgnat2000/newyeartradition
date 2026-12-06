import { expect, test } from "@playwright/test";

test("the cover removes the tagline and credits the author and school", async ({
  page,
}) => {
  await page.goto("/");
  const cover = page.locator('.slide.active[data-layout="cover"]');
  await expect(cover.locator(".subline")).toHaveCount(0);
  await expect(cover.locator(".project-credit")).toContainText(
    "Проект Виктора Игнатьева",
  );
  await expect(cover.locator(".project-credit")).toContainText("4Б · НААШ 186");
  await expect(
    cover.getByRole("img", { name: "Круглый логотип НААШ 186" }),
  ).toBeVisible();
  await expect(cover.locator(".naash-round-logo circle")).toHaveCount(3);
});

test("the release number is visible and uses a valid semantic version", async ({
  page,
}) => {
  await page.goto("/");
  const badge = page.locator("#releaseBadge");
  await expect(badge).toBeVisible();
  const version = await badge.getAttribute("data-release-version");
  expect(version).toMatch(/^[0-9]+[.][0-9]+[.][0-9]+$/);
  await expect(badge).toHaveText(`v${version}`);
});

test("the globe control is clearly labeled in the fixed bottom toolbar", async ({
  page,
}) => {
  await page.goto("/");
  const globeControl = page.locator("#openGlobe");
  await expect(globeControl).toBeVisible();
  await expect(globeControl.locator(".globe-control-label")).toHaveText(
    "Глобус",
  );

  const placement = await page.evaluate(() => {
    const button = document.getElementById("openGlobe");
    const toolbar = button.closest(".toolbar");
    const buttonRect = button.getBoundingClientRect();
    const toolbarRect = toolbar.getBoundingClientRect();
    return {
      buttonInsideToolbar:
        buttonRect.top >= toolbarRect.top &&
        buttonRect.bottom <= toolbarRect.bottom,
      toolbarAtScreenBottom: Math.abs(toolbarRect.bottom - innerHeight) < 1,
      labelDisplay: getComputedStyle(
        button.querySelector(".globe-control-label"),
      ).display,
      screenWidth: innerWidth,
    };
  });
  expect(placement.buttonInsideToolbar).toBe(true);
  expect(placement.toolbarAtScreenBottom).toBe(true);
  expect(placement.labelDisplay === "none").toBe(placement.screenWidth <= 600);
});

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
