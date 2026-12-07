import { expect, test } from "@playwright/test";

test("the top navigation credits the author and school while the cover focuses on its title", async ({
  page,
}) => {
  await page.goto("/");
  const cover = page.locator('.slide.active[data-layout="cover"]');
  const projectCredit = page.locator("header.top .project-credit");
  await expect(cover.locator(".subline")).toHaveCount(0);
  await expect(cover.locator(".project-credit")).toHaveCount(0);
  await expect(projectCredit).toContainText("Проект Виктора Игнатьева");
  await expect(projectCredit).toContainText("4Б · НААШ 186");
  const schoolLogo = projectCredit.getByRole("img", {
    name: "Логотип школы НААШ 186",
  });
  await expect(schoolLogo).toBeVisible();
  await expect(schoolLogo).toHaveAttribute("src", "images/naash-logo.png");
});

test("slide headings use a concise hierarchy without repeated taglines", async ({
  page,
}) => {
  await page.goto("/");
  const expectedHeadings = [
    {
      layout: "cover",
      eyebrow: "Новогодние традиции народов России",
      title: "Волшебное путешествие",
      sublines: [],
    },
    {
      layout: "russia",
      eyebrow: "11 часовых поясов",
      title: "Россия",
      sublines: ["От Калининграда до Камчатки"],
    },
    {
      layout: "common-new-year",
      eyebrow: "Праздник 1 января",
      title: "Новый год",
      sublines: ["Ёлка · бой курантов"],
    },
    {
      layout: "yakutia-ysyakh",
      eyebrow: "Якутия · народ саха",
      title: "Ысыах",
      sublines: [],
    },
    {
      layout: "old-new-year",
      eyebrow: "Календарная традиция",
      title: "Старый Новый год",
      sublines: ["Ночь с 13 на 14 января"],
    },
    {
      layout: "buryatia-sagaalgan",
      eyebrow: "Бурятия",
      title: "Сагаалган",
      sublines: ["Праздник Белого месяца"],
    },
    {
      layout: "buryatia-sagaan-ubgen",
      eyebrow: "Бурятия",
      title: "Сагаан Убгэн",
      sublines: ["Белый Старец"],
    },
    {
      layout: "tatarstan",
      eyebrow: "Татарстан",
      title: "Кыш Бабай и Кар Кызы",
      sublines: [],
    },
    {
      layout: "udmurtia-tol-babai",
      eyebrow: "Удмуртия",
      title: "Тол Бабай",
      sublines: ["Добрый зимний дед"],
    },
    {
      layout: "volga",
      eyebrow: "Три региона · три обычая",
      title: "Праздники Поволжья",
      sublines: [],
    },
    {
      layout: "lunar-new-year",
      eyebrow: "Четыре региона",
      title: "Новый год по лунному календарю",
      sublines: [],
    },
    {
      layout: "winter-cities",
      eyebrow: "Шесть зимних зарисовок",
      title: "Города России",
      sublines: [],
    },
    {
      layout: "finale",
      eyebrow: "Главная мысль",
      title: "Много традиций. Один Новый год.",
      sublines: [],
    },
  ];

  for (const expected of expectedHeadings) {
    const slide = page.locator(`.slide[data-layout="${expected.layout}"]`);
    await expect(slide.locator(".eyebrow")).toHaveText(expected.eyebrow);
    const titleText = await slide
      .locator("h1, h2")
      .first()
      .evaluate((title) =>
        title.innerHTML
          .replace(/<br\s*\/?\s*>/gi, " ")
          .replace(/<[^>]*>/g, "")
          .replace(/\s+/g, " ")
          .trim(),
      );
    expect(titleText).toBe(expected.title);
    await expect(slide.locator(".subline")).toHaveCount(
      expected.sublines.length,
    );
    for (const [index, subline] of expected.sublines.entries()) {
      await expect(slide.locator(".subline").nth(index)).toHaveText(subline);
    }

    const distinctLines = [
      expected.eyebrow,
      expected.title,
      ...expected.sublines,
    ];
    expect(new Set(distinctLines).size).toBe(distinctLines.length);
    expect(expected.sublines.length).toBeLessThanOrEqual(1);
  }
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
