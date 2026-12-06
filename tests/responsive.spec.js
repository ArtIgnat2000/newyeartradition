import { expect, test } from "@playwright/test";

test("cover credit and round school logo fit above the fixed toolbar", async ({
  page,
}) => {
  await page.goto("/");
  const cover = page.locator('.slide.active[data-layout="cover"]');
  await expect(cover.locator(".project-credit")).toBeVisible();

  const layout = await page.evaluate(() => {
    const cover = document.querySelector('.slide.active[data-layout="cover"]');
    const heading = cover.querySelector("h1").getBoundingClientRect();
    const credit = cover
      .querySelector(".project-credit")
      .getBoundingClientRect();
    const logo = cover
      .querySelector(".naash-round-logo")
      .getBoundingClientRect();
    const toolbar = document.querySelector(".toolbar").getBoundingClientRect();
    return {
      creditBelowTitle: credit.top >= heading.bottom,
      creditAboveToolbar: credit.bottom <= toolbar.top,
      logoIsRound: Math.abs(logo.width - logo.height) < 1,
      noHorizontalOverflow:
        document.documentElement.scrollWidth <= window.innerWidth,
    };
  });
  expect(layout.creditBelowTitle).toBe(true);
  expect(layout.creditAboveToolbar).toBe(true);
  expect(layout.logoIsRound).toBe(true);
  expect(layout.noHorizontalOverflow).toBe(true);
});

test("slide 10 keeps region controls below the image without horizontal overflow", async ({
  page,
}) => {
  await page.goto("/");
  await expect(page.locator(".slide.active h1")).toBeVisible();

  await page
    .getByRole("button", {
      name: "Перейти к слайду 10: Поволжье — Новый год",
    })
    .click();
  const selector = page.locator(".slide.active .volga-region-labels");
  const illustration = page.locator(".slide.active .volga-visual");
  await expect(selector).toBeVisible();
  await expect(illustration).toBeVisible();

  const layoutOrder = await page.evaluate(() => {
    const slide = document.querySelector('.slide[data-layout="volga"]');
    const layout = slide.querySelector(":scope > .layout");
    const selectors = slide.querySelector(":scope > .volga-region-labels");
    const image = slide.querySelector(".volga-visual");
    return {
      controlsFollowLayout: layout.nextElementSibling === selectors,
      controlsAfterImage:
        image.getBoundingClientRect().bottom <=
        selectors.getBoundingClientRect().top,
      noHorizontalOverflow:
        document.documentElement.scrollWidth <= window.innerWidth,
    };
  });
  expect(layoutOrder.controlsFollowLayout).toBe(true);
  expect(layoutOrder.controlsAfterImage).toBe(true);
  expect(layoutOrder.noHorizontalOverflow).toBe(true);

  await page.locator(".volga-region-choice").nth(1).click();
  await expect(page.locator("#volgaImage")).toHaveAttribute(
    "src",
    /volga-mari-el-storybook\.jpg$/,
  );
  await expect(page.locator("#volgaCaption .fest-wow-text")).toHaveText(
    "Шорыкйол связывают с пожеланиями благополучия семье и хозяйству.",
  );
});

test("Old New Year artwork has a separate WOW footer and a compact heading", async ({
  page,
}) => {
  await page.goto("/");
  await page
    .getByRole("button", { name: "Перейти к слайду 5: Старый Новый год" })
    .click();
  const slide = page.locator('.slide.active[data-layout="old-new-year"]');
  const image = slide.locator(".wow-visual > img");
  const footer = slide.locator(".wow-visual > .fest-wow");
  await expect(image).toBeVisible();
  await expect(footer).toContainText("Вау");
  await expect(page.locator(".slide .image-caption")).toHaveCount(0);

  const imageLayout = await page.evaluate(() => {
    const slide = document.querySelector(
      '.slide.active[data-layout="old-new-year"]',
    );
    const image = slide
      .querySelector(".wow-visual > img")
      .getBoundingClientRect();
    const footer = slide
      .querySelector(".wow-visual > .fest-wow")
      .getBoundingClientRect();
    const toolbar = document.querySelector(".toolbar").getBoundingClientRect();
    const heading = slide.querySelector("h2");
    return {
      footerBelowImage: footer.top >= image.bottom,
      headingFontSize: Number.parseFloat(getComputedStyle(heading).fontSize),
      footerAboveToolbar: footer.bottom <= toolbar.top,
      noHorizontalOverflow:
        document.documentElement.scrollWidth <= window.innerWidth,
    };
  });
  expect(imageLayout.footerBelowImage).toBe(true);
  expect(imageLayout.headingFontSize).toBeLessThanOrEqual(42);
  expect(imageLayout.noHorizontalOverflow).toBe(true);
  expect(imageLayout.footerAboveToolbar).toBe(true);
});

test("illustration WOW footers stay clear of the bottom toolbar on tablets", async ({
  page,
}, testInfo) => {
  test.skip(!testInfo.project.name.startsWith("tablet"));
  await page.goto("/");

  for (const slideIndex of [2, 3, 4, 5, 6, 7, 8, 9, 10, 12]) {
    await page.locator(".progress-seg").nth(slideIndex).click();
    await page.waitForTimeout(100);
    const layout = await page.evaluate(() => {
      const slide = document.querySelector(".slide.active");
      const visual = slide.querySelector(".wow-visual");
      const image = visual.querySelector("img").getBoundingClientRect();
      const footer = visual.querySelector(".fest-wow").getBoundingClientRect();
      const toolbar = document
        .querySelector(".toolbar")
        .getBoundingClientRect();
      return {
        footerBelowImage: footer.top >= image.bottom,
        footerAboveToolbar: footer.bottom <= toolbar.top,
        noHorizontalOverflow:
          document.documentElement.scrollWidth <= window.innerWidth,
      };
    });
    expect(layout.footerBelowImage, `slide ${slideIndex + 1}`).toBe(true);
    expect(layout.footerAboveToolbar, `slide ${slideIndex + 1}`).toBe(true);
    expect(layout.noHorizontalOverflow, `slide ${slideIndex + 1}`).toBe(true);
  }
});

test("lunar-new-year WOW footer follows the selected region", async ({
  page,
}) => {
  await page.goto("/");
  await page
    .getByRole("button", {
      name: "Перейти к слайду 11: Новый год по лунному календарю",
    })
    .click();
  const footer = page.locator("#regionCaption .fest-wow-text");
  await expect(footer).toContainText("Цаган Сар");

  await page.locator('.region-button[data-region="tuva"]').click();
  await expect(footer).toHaveText(
    "На Шагаа принято поздравлять старших и желать близким благополучия.",
  );
  const position = await page.evaluate(() => {
    const image = document
      .getElementById("regionImage")
      .getBoundingClientRect();
    const footer = document
      .querySelector("#regionCaption")
      .getBoundingClientRect();
    return footer.top >= image.bottom;
  });
  expect(position).toBe(true);
});

test("iPad landscape keeps navigation and narration reachable without clipping", async ({
  page,
}, testInfo) => {
  test.skip(testInfo.project.name !== "tablet-landscape");
  await page.goto("/");
  await expect(page.locator(".progress-seg")).toHaveCount(13);

  await page
    .getByRole("button", {
      name: "Перейти к слайду 10: Поволжье — Новый год",
    })
    .click();
  const slideLayout = page.locator(
    '.slide.active[data-layout="volga"] > .layout',
  );
  const voice = page.getByRole("button", { name: /Прослушать озвучку/ });
  await expect(slideLayout).toHaveCSS("display", "grid");
  await expect(voice).toBeVisible();

  const tabletLayout = await page.evaluate(() => {
    const copy = document.querySelector(
      '.slide.active[data-layout="volga"] .story-copy',
    );
    const image = document.querySelector(
      '.slide.active[data-layout="volga"] .volga-visual',
    );
    const voiceButton = document.getElementById("voiceControl");
    const toolbar = document.querySelector(".toolbar");
    const copyRect = copy.getBoundingClientRect();
    const imageRect = image.getBoundingClientRect();
    const voiceRect = voiceButton.getBoundingClientRect();
    const toolbarRect = toolbar.getBoundingClientRect();
    return {
      copyBeforeImage: copyRect.right <= imageRect.left,
      voiceInsideToolbar:
        voiceRect.top >= toolbarRect.top &&
        voiceRect.bottom <= toolbarRect.bottom,
      toolbarAtScreenBottom:
        Math.abs(toolbarRect.bottom - window.innerHeight) < 1,
      noHorizontalOverflow:
        document.documentElement.scrollWidth <= window.innerWidth,
    };
  });
  expect(tabletLayout.copyBeforeImage).toBe(true);
  expect(tabletLayout.voiceInsideToolbar).toBe(true);
  expect(tabletLayout.toolbarAtScreenBottom).toBe(true);
  expect(tabletLayout.noHorizontalOverflow).toBe(true);

  await page.evaluate(() => {
    const deck = document.getElementById("deck");
    deck.dispatchEvent(
      new PointerEvent("pointerdown", {
        bubbles: true,
        pointerType: "touch",
        isPrimary: true,
        clientX: 280,
        clientY: 300,
      }),
    );
    deck.dispatchEvent(
      new PointerEvent("pointerup", {
        bubbles: true,
        pointerType: "touch",
        isPrimary: true,
        clientX: 180,
        clientY: 304,
      }),
    );
  });
  await expect(page.locator("#counter")).toHaveText("11 / 13");
});

test("the Russia globe and narration sit above the slide controls on tablets", async ({
  page,
}, testInfo) => {
  test.skip(!testInfo.project.name.startsWith("tablet"));
  await page.goto("/");
  await page
    .getByRole("button", { name: "Перейти к слайду 2: Россия" })
    .click();
  await expect(
    page.locator('.slide.active[data-layout="russia"]'),
  ).toBeVisible();

  const docking = await page.evaluate(() => {
    const globe = document.querySelector(
      '.slide.active[data-layout="russia"] .globe-panel',
    );
    const toolbar = document.querySelector(".toolbar");
    const voice = document.getElementById("voiceControl");
    const globeRect = globe.getBoundingClientRect();
    const toolbarRect = toolbar.getBoundingClientRect();
    const voiceRect = voice.getBoundingClientRect();
    return {
      globeToToolbar: toolbarRect.top - globeRect.bottom,
      globeAboveToolbar: globeRect.bottom <= toolbarRect.top,
      voiceInsideToolbar:
        voiceRect.top >= toolbarRect.top &&
        voiceRect.bottom <= toolbarRect.bottom,
      toolbarAtScreenBottom:
        Math.abs(toolbarRect.bottom - window.innerHeight) < 1,
    };
  });
  expect(docking.globeAboveToolbar).toBe(true);
  expect(docking.globeToToolbar).toBeLessThanOrEqual(28);
  expect(docking.globeToToolbar).toBeGreaterThanOrEqual(0);
  expect(docking.voiceInsideToolbar).toBe(true);
  expect(docking.toolbarAtScreenBottom).toBe(true);
});

test("the city gallery fits as landscape tiles on tablet screens", async ({
  page,
}, testInfo) => {
  test.skip(!testInfo.project.name.startsWith("tablet"));
  await page.goto("/");
  await page
    .getByRole("button", {
      name: "Перейти к слайду 12: Зимние города",
    })
    .click();
  const cards = page.locator(".slide.active .city-preview");
  await expect(cards).toHaveCount(6);

  const galleryLayout = await page.evaluate(() => {
    const gallery = document.querySelector(".slide.active .city-preview-grid");
    const image = gallery.querySelector("img");
    const toolbar = document.querySelector(".toolbar");
    const galleryRect = gallery.getBoundingClientRect();
    const toolbarRect = toolbar.getBoundingClientRect();
    return {
      columns: getComputedStyle(gallery).gridTemplateColumns.split(" ").length,
      imageHeight: image.getBoundingClientRect().height,
      imageDimensions: [
        image.getAttribute("width"),
        image.getAttribute("height"),
      ],
      galleryAboveToolbar: galleryRect.bottom <= toolbarRect.top,
      noHorizontalOverflow:
        document.documentElement.scrollWidth <= window.innerWidth,
    };
  });
  expect(galleryLayout.columns).toBe(3);
  expect(galleryLayout.imageHeight).toBeLessThan(220);
  expect(galleryLayout.imageDimensions).toEqual(["1672", "941"]);
  expect(galleryLayout.galleryAboveToolbar).toBe(true);
  expect(galleryLayout.noHorizontalOverflow).toBe(true);
});

test("non-cover artwork uses deferred image decoding", async ({ page }) => {
  await page.goto("/");
  const lazyImages = await page
    .locator('img[src^="images/"][loading="lazy"]')
    .count();
  expect(lazyImages).toBeGreaterThan(0);
  await expect(
    page.locator('img[src$="cover-ded-moroz-proportioned.jpg"]'),
  ).toHaveAttribute("fetchpriority", "high");
});
