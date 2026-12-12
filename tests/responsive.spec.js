import { expect, test } from "@playwright/test";

test("top navigation keeps project credits visible without duplicate dot navigation", async ({
  page,
}) => {
  await page.goto("/");
  const credit = page.locator("header.top .project-credit");
  await expect(credit).toContainText("Проект Виктора Игнатьева");
  await expect(credit).toContainText("4Б · НААШ 186");
  await expect(
    credit.getByRole("img", { name: "Логотип школы НААШ 186" }),
  ).toBeVisible();
  await expect(page.locator("header.top .release-badge")).toBeVisible();
  await expect(page.locator("header.top .dots")).toHaveCount(0);
  await expect(page.locator("#progress .progress-seg")).toHaveCount(14);

  const layout = await page.evaluate(() => {
    const header = document.querySelector(".top").getBoundingClientRect();
    const brand = document.querySelector(".brand").getBoundingClientRect();
    const credit = document
      .querySelector(".top-meta .project-credit")
      .getBoundingClientRect();
    const logo = document
      .querySelector(".top-meta .naash-round-logo")
      .getBoundingClientRect();
    const release = document
      .querySelector(".top-meta .release-badge")
      .getBoundingClientRect();
    const progress = document
      .querySelector(".progress")
      .getBoundingClientRect();
    return {
      creditInsideHeader:
        credit.top >= header.top && credit.bottom <= header.bottom,
      brandDoesNotOverlapCredit:
        brand.bottom <= credit.top || brand.right <= credit.left,
      logoIsRound: Math.abs(logo.width - logo.height) < 1,
      releaseInsideHeader:
        release.top >= header.top && release.bottom <= header.bottom,
      progressBelowHeader: progress.top >= header.bottom,
      noHorizontalOverflow:
        document.documentElement.scrollWidth <= window.innerWidth,
    };
  });
  expect(layout.creditInsideHeader).toBe(true);
  expect(layout.brandDoesNotOverlapCredit).toBe(true);
  expect(layout.logoIsRound).toBe(true);
  expect(layout.releaseInsideHeader).toBe(true);
  expect(layout.progressBelowHeader).toBe(true);
  expect(layout.noHorizontalOverflow).toBe(true);
});

test("cover heading and artwork share a common left edge", async ({ page }) => {
  await page.goto("/");
  const alignment = await page.evaluate(() => {
    const cover = document.querySelector('.slide.active[data-layout="cover"]');
    const copy = cover.querySelector(".story-copy").getBoundingClientRect();
    const eyebrow = cover.querySelector(".eyebrow").getBoundingClientRect();
    const title = cover.querySelector("h1").getBoundingClientRect();
    const artwork = cover
      .querySelector(".cover-visual")
      .getBoundingClientRect();
    const toolbar = document.querySelector(".toolbar").getBoundingClientRect();
    const leftEdges = [copy.left, eyebrow.left, title.left, artwork.left];
    return {
      leftEdgeSpread: Math.max(...leftEdges) - Math.min(...leftEdges),
      artworkAboveToolbar: artwork.bottom <= toolbar.top,
      noHorizontalOverflow:
        document.documentElement.scrollWidth <= window.innerWidth,
    };
  });

  expect(alignment.leftEdgeSpread).toBeLessThanOrEqual(1);
  expect(alignment.artworkAboveToolbar).toBe(true);
  expect(alignment.noHorizontalOverflow).toBe(true);
});

test("slide 10 keeps region controls reachable without horizontal overflow", async ({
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
    const imageRect = image.getBoundingClientRect();
    const selectorRect = selectors.getBoundingClientRect();
    const stackedLandscape = matchMedia(
      "(min-width: 601px) and (orientation: landscape)",
    ).matches;
    const imageForControls =
      selectors.parentElement.querySelector(".volga-visual");
    return {
      controlsFollowLayout: layout.nextElementSibling === selectors,
      controlsBeforeImage: selectorRect.bottom <= imageRect.top,
      controlsAfterImage: imageRect.bottom <= selectorRect.top,
      controlsBelowCallout:
        !imageForControls ||
        selectorRect.top >=
          imageForControls.querySelector(".fest-wow").getBoundingClientRect()
            .bottom -
            1,
      stackedLandscape,
      noHorizontalOverflow:
        document.documentElement.scrollWidth <= window.innerWidth,
    };
  });
  expect(layoutOrder.controlsFollowLayout).toBe(true);
  expect(layoutOrder.controlsBeforeImage).toBe(false);
  expect(layoutOrder.controlsAfterImage).toBe(true);
  expect(layoutOrder.controlsBelowCallout).toBe(true);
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

test("landscape story slides stack the heading above prominent artwork", async ({
  page,
}, testInfo) => {
  test.skip(testInfo.project.name !== "desktop");
  await page.goto("/");

  for (const slideIndex of [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 12]) {
    if (slideIndex > 0)
      await page.locator(".progress-seg").nth(slideIndex).click();
    await page.waitForTimeout(380);

    const layout = await page.evaluate(() => {
      const slide = document.querySelector(".slide.active");
      const copy = slide.querySelector(
        ".story-copy, .map-copy, .tatarstan-heading, .regional-newyear-heading, .finale-copy",
      );
      const artwork = slide.querySelector(
        ".visual, .tatarstan-stage, .globe-panel, .region-preview, .final-image",
      );
      const image = artwork.querySelector("img");
      const imageRect = image?.getBoundingClientRect();
      const copyRect = copy.getBoundingClientRect();
      const artworkRect = artwork.getBoundingClientRect();
      const callout = artwork.querySelector(".fest-wow");
      const calloutRect = callout?.getBoundingClientRect();
      const controls = slide.querySelector(".volga-region-labels");
      const controlsRect = controls?.getBoundingClientRect();
      const toolbarTop = document
        .querySelector(".toolbar")
        .getBoundingClientRect().top;
      const flowContent = [slide, ...slide.querySelectorAll("*")].filter(
        (element) => {
          const style = getComputedStyle(element);
          return (
            style.display !== "none" &&
            style.visibility !== "hidden" &&
            !["absolute", "fixed"].includes(style.position)
          );
        },
      );
      return {
        layout: slide.dataset.layout,
        copyAboveArtwork: copyRect.bottom <= artworkRect.top,
        controlsAboveArtwork:
          !controls || controlsRect.bottom <= artworkRect.top,
        controlsBelowArtwork:
          !controls || controlsRect.top >= artworkRect.bottom - 1,
        artworkWidth: artworkRect.width,
        imageBelowToolbar: imageRect ? imageRect.bottom <= toolbarTop : true,
        calloutBelowImage:
          !calloutRect || !imageRect || calloutRect.top >= imageRect.bottom,
        contentAboveToolbar:
          Math.max(
            ...flowContent.map(
              (element) => element.getBoundingClientRect().bottom,
            ),
          ) <= toolbarTop,
        noHorizontalOverflow:
          document.documentElement.scrollWidth <= window.innerWidth,
      };
    });

    expect(layout.copyAboveArtwork, layout.layout).toBe(true);
    if (layout.layout === "volga") {
      expect(layout.controlsBelowArtwork, layout.layout).toBe(true);
    } else {
      expect(layout.controlsAboveArtwork, layout.layout).toBe(true);
    }
    expect(layout.artworkWidth, layout.layout).toBeGreaterThanOrEqual(648);
    expect(layout.imageBelowToolbar, layout.layout).toBe(true);
    expect(layout.calloutBelowImage, layout.layout).toBe(true);
    expect(layout.contentAboveToolbar, layout.layout).toBe(true);
    expect(layout.noHorizontalOverflow, layout.layout).toBe(true);
  }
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

test("iPad landscape stacks region controls below the artwork and keeps navigation reachable", async ({
  page,
}, testInfo) => {
  test.skip(testInfo.project.name !== "tablet-landscape");
  await page.goto("/");
  await expect(page.locator(".progress-seg")).toHaveCount(14);

  await page
    .getByRole("button", {
      name: "Перейти к слайду 10: Поволжье — Новый год",
    })
    .click();
  const slideLayout = page.locator(
    '.slide.active[data-layout="volga"] > .layout',
  );
  const voice = page.getByRole("button", { name: /Прослушать озвучку/ });
  await expect(slideLayout).toHaveCSS("display", "contents");
  await expect(voice).toBeVisible();

  const tabletLayout = await page.evaluate(() => {
    const copy = document.querySelector(
      '.slide.active[data-layout="volga"] .story-copy',
    );
    const image = document.querySelector(
      '.slide.active[data-layout="volga"] .volga-visual',
    );
    const voiceButton = document.getElementById("voiceControl");
    const selectors = document.querySelector(
      '.slide.active[data-layout="volga"] > .volga-region-labels',
    );
    const toolbar = document.querySelector(".toolbar");
    const copyRect = copy.getBoundingClientRect();
    const imageRect = image.getBoundingClientRect();
    const selectorRect = selectors.getBoundingClientRect();
    const voiceRect = voiceButton.getBoundingClientRect();
    const toolbarRect = toolbar.getBoundingClientRect();
    return {
      copyBeforeImage: copyRect.bottom <= imageRect.top,
      controlsBeforeImage: selectorRect.bottom <= imageRect.top,
      controlsAfterImage: imageRect.bottom <= selectorRect.top,
      illustrationIsProminent: imageRect.width > window.innerWidth * 0.5,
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
  expect(tabletLayout.controlsAfterImage).toBe(true);
  expect(tabletLayout.illustrationIsProminent).toBe(true);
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
  await expect(page.locator("#counter")).toHaveText("11 / 14");
});

test("the Russia globe sits below its compact heading and clears tablet controls", async ({
  page,
}, testInfo) => {
  test.skip(!testInfo.project.name.startsWith("tablet"));
  await page.goto("/");
  await page
    .getByRole("button", { name: "Перейти к слайду 2: Россия" })
    .click();
  const slide = page.locator('.slide.active[data-layout="russia"]');
  await expect(slide).toBeVisible();
  await expect(slide.locator(".globe-hint")).toHaveCount(0);
  await expect(slide.locator(".globe-panel .globe-credit")).toHaveCount(0);
  await page.waitForTimeout(200);

  const layout = await page.evaluate(() => {
    const slide = document.querySelector('.slide.active[data-layout="russia"]');
    const copyRect = slide.querySelector(".map-copy").getBoundingClientRect();
    const stage = slide.querySelector(".globe-stage");
    const stageRect = stage.getBoundingClientRect();
    const labels = [
      ...slide.querySelectorAll(".globe-city-label:not([hidden])"),
    ];
    let labelOverlapCount = 0;
    for (let first = 0; first < labels.length; first += 1) {
      const firstRect = labels[first].getBoundingClientRect();
      for (let second = first + 1; second < labels.length; second += 1) {
        const secondRect = labels[second].getBoundingClientRect();
        if (
          firstRect.left < secondRect.right - 1 &&
          firstRect.right > secondRect.left + 1 &&
          firstRect.top < secondRect.bottom - 1 &&
          firstRect.bottom > secondRect.top + 1
        ) {
          labelOverlapCount += 1;
        }
      }
    }
    const labelsInsideStage = labels.every((label) => {
      const rect = label.getBoundingClientRect();
      return (
        rect.left >= stageRect.left &&
        rect.top >= stageRect.top &&
        rect.right <= stageRect.right &&
        rect.bottom <= stageRect.bottom
      );
    });
    const toolbar = document.querySelector(".toolbar");
    const voice = document.getElementById("voiceControl");
    const toolbarRect = toolbar.getBoundingClientRect();
    const voiceRect = voice.getBoundingClientRect();
    const main = document.querySelector("main");
    const sideBySide =
      getComputedStyle(slide.querySelector(".map-layout")).display === "grid";
    return {
      sideBySide,
      headingToGlobe: sideBySide
        ? stageRect.left - copyRect.right
        : stageRect.top - copyRect.bottom,
      labelCount: labels.length,
      labelOverlapCount,
      labelsInsideStage,
      globeHeight: stageRect.height,
      globeAboveToolbar: stageRect.bottom <= toolbarRect.top,
      globeToToolbar: toolbarRect.top - stageRect.bottom,
      viewportHeight: window.innerHeight,
      voiceInsideToolbar:
        voiceRect.top >= toolbarRect.top &&
        voiceRect.bottom <= toolbarRect.bottom,
      toolbarAtScreenBottom:
        Math.abs(toolbarRect.bottom - window.innerHeight) < 1,
      noVerticalOverflow: main.scrollHeight <= main.clientHeight + 1,
      noHorizontalOverflow:
        document.documentElement.scrollWidth <= window.innerWidth,
    };
  });
  expect(layout.sideBySide).toBe(false);
  expect(layout.headingToGlobe).toBeGreaterThanOrEqual(0);
  expect(layout.headingToGlobe).toBeLessThanOrEqual(40);
  if (layout.labelCount > 0) {
    expect(layout.labelCount).toBeGreaterThanOrEqual(4);
    expect(layout.labelOverlapCount).toBe(0);
    expect(layout.labelsInsideStage).toBe(true);
  }
  expect(layout.globeHeight).toBeGreaterThanOrEqual(250);
  expect(layout.globeHeight).toBeLessThanOrEqual(400);
  expect(layout.globeAboveToolbar).toBe(true);
  expect(layout.globeToToolbar).toBeLessThan(layout.viewportHeight * 0.25);
  expect(layout.globeToToolbar).toBeGreaterThanOrEqual(0);
  expect(layout.voiceInsideToolbar).toBe(true);
  expect(layout.toolbarAtScreenBottom).toBe(true);
  expect(layout.noVerticalOverflow).toBe(true);
  expect(layout.noHorizontalOverflow).toBe(true);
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

test("short landscape slides clear the toolbar and keep the Tatarstan title on one line", async ({
  page,
}, testInfo) => {
  test.skip(testInfo.project.name !== "tablet-landscape");
  await page.setViewportSize({ width: 801, height: 424 });
  await page.goto("/");

  for (let slideIndex = 0; slideIndex < 14; slideIndex += 1) {
    if (slideIndex > 0)
      await page.locator(".progress-seg").nth(slideIndex).click();
    await page.waitForTimeout(380);

    const layout = await page.evaluate(() => {
      const slide = document.querySelector(".slide.active");
      const toolbarTop = document
        .querySelector(".toolbar")
        .getBoundingClientRect().top;
      const flowContent = [slide, ...slide.querySelectorAll("*")].filter(
        (element) => {
          const style = getComputedStyle(element);
          return (
            style.display !== "none" &&
            style.visibility !== "hidden" &&
            style.position !== "absolute" &&
            style.position !== "fixed" &&
            // Скрытые SVG-связи карты имеют нулевой прямоугольник — их не учитываем.
            element.getBoundingClientRect().height > 1
          );
        },
      );
      const contentBottom = Math.max(
        ...flowContent.map((element) => element.getBoundingClientRect().bottom),
      );
      const tatarstanTitle = slide.matches('[data-layout="tatarstan"]')
        ? slide.querySelector("h2")
        : null;
      let tatarstanTitleLines = 0;
      if (tatarstanTitle) {
        const range = document.createRange();
        range.selectNodeContents(tatarstanTitle);
        tatarstanTitleLines = range.getClientRects().length;
      }
      const gallery = slide.querySelector(".city-preview-grid");
      return {
        contentBottom,
        toolbarTop,
        tatarstanTitleLines,
        galleryColumns: gallery
          ? getComputedStyle(gallery).gridTemplateColumns.split(" ").length
          : null,
        galleryCards: gallery?.querySelectorAll(".city-preview").length ?? 0,
        noHorizontalOverflow:
          document.documentElement.scrollWidth <= window.innerWidth,
      };
    });

    expect(layout.contentBottom, `slide ${slideIndex + 1}`).toBeLessThanOrEqual(
      layout.toolbarTop,
    );
    expect(layout.noHorizontalOverflow, `slide ${slideIndex + 1}`).toBe(true);
    if (slideIndex === 7) expect(layout.tatarstanTitleLines).toBe(1);
    if (slideIndex === 11) {
      expect(layout.galleryColumns).toBe(6);
      expect(layout.galleryCards).toBe(6);
    }
  }
});

test("full-width short landscape keeps every slide above the toolbar", async ({
  page,
}, testInfo) => {
  test.skip(testInfo.project.name !== "desktop");
  await page.setViewportSize({ width: 1602, height: 600 });
  await page.goto("/");

  for (let slideIndex = 0; slideIndex < 14; slideIndex += 1) {
    if (slideIndex > 0)
      await page.locator(".progress-seg").nth(slideIndex).click();
    await page.waitForTimeout(380);

    const layout = await page.evaluate(() => {
      const slide = document.querySelector(".slide.active");
      const toolbarTop = document
        .querySelector(".toolbar")
        .getBoundingClientRect().top;
      const flowContent = [slide, ...slide.querySelectorAll("*")].filter(
        (element) => {
          const style = getComputedStyle(element);
          return (
            style.display !== "none" &&
            style.visibility !== "hidden" &&
            style.position !== "absolute" &&
            style.position !== "fixed" &&
            // Скрытые SVG-связи карты имеют нулевой прямоугольник — их не учитываем.
            element.getBoundingClientRect().height > 1
          );
        },
      );
      return {
        contentBottom: Math.max(
          ...flowContent.map(
            (element) => element.getBoundingClientRect().bottom,
          ),
        ),
        toolbarTop,
        noHorizontalOverflow:
          document.documentElement.scrollWidth <= window.innerWidth,
      };
    });

    expect(layout.contentBottom, `slide ${slideIndex + 1}`).toBeLessThanOrEqual(
      layout.toolbarTop,
    );
    expect(layout.noHorizontalOverflow, `slide ${slideIndex + 1}`).toBe(true);
  }
});

test("landscape breakpoints keep every slide and its controls clear of the toolbar", async ({
  page,
}, testInfo) => {
  test.skip(testInfo.project.name !== "desktop");
  test.setTimeout(120_000);

  for (const viewport of [
    { width: 901, height: 424 },
    { width: 950, height: 424 },
    { width: 900, height: 424 },
    { width: 900, height: 600 },
    { width: 901, height: 600 },
  ]) {
    await page.setViewportSize({
      width: viewport.width,
      height: viewport.height,
    });
    await page.goto("/");

    for (let slideIndex = 0; slideIndex < 14; slideIndex += 1) {
      if (slideIndex > 0)
        await page.locator(".progress-seg").nth(slideIndex).click();
      await page.waitForTimeout(380);

      const layout = await page.evaluate(() => {
        const slide = document.querySelector(".slide.active");
        const progressBottom = document
          .querySelector(".progress")
          .getBoundingClientRect().bottom;
        const toolbar = document
          .querySelector(".toolbar")
          .getBoundingClientRect();
        const flowContent = [slide, ...slide.querySelectorAll("*")].filter(
          (element) => {
            const style = getComputedStyle(element);
            return (
              style.display !== "none" &&
              style.display !== "contents" &&
              style.visibility !== "hidden" &&
              !["absolute", "fixed"].includes(style.position) &&
              // Скрытые SVG-связи карты имеют нулевой прямоугольник — их не учитываем.
              element.getBoundingClientRect().height > 1
            );
          },
        );
        const boxes = flowContent.map((element) =>
          element.getBoundingClientRect(),
        );
        const slideControls = [
          ...slide.querySelectorAll(
            ".volga-region-labels button, .lunar-side .region-button, .city-preview-grid button, .slideshow-launch, .replay",
          ),
        ].filter((element) => {
          const style = getComputedStyle(element);
          return style.display !== "none" && style.visibility !== "hidden";
        });
        const toolbarControls = [
          ...document.querySelectorAll(".toolbar button"),
        ].filter((element) => {
          const style = getComputedStyle(element);
          return style.display !== "none" && style.visibility !== "hidden";
        });
        const insideAvailableArea = (element) => {
          const rect = element.getBoundingClientRect();
          return rect.top >= progressBottom && rect.bottom <= toolbar.top;
        };
        return {
          layout: slide.dataset.layout,
          contentBottom: Math.max(...boxes.map((box) => box.bottom)),
          contentTop: Math.min(...boxes.map((box) => box.top)),
          progressBottom,
          toolbarTop: toolbar.top,
          slideControlsReachable: slideControls.every(insideAvailableArea),
          toolbarControlsReachable: toolbarControls.every((element) => {
            const rect = element.getBoundingClientRect();
            return rect.top >= 0 && rect.bottom <= innerHeight;
          }),
          noHorizontalOverflow:
            document.documentElement.scrollWidth <= innerWidth,
        };
      });

      const label = `${viewport.width}x${viewport.height}, slide ${slideIndex + 1} (${layout.layout})`;
      expect(layout.contentTop, label).toBeGreaterThanOrEqual(
        layout.progressBottom,
      );
      expect(layout.contentBottom, label).toBeLessThanOrEqual(
        layout.toolbarTop,
      );
      expect(layout.slideControlsReachable, label).toBe(true);
      expect(layout.toolbarControlsReachable, label).toBe(true);
      expect(layout.noHorizontalOverflow, label).toBe(true);
    }
  }
});

test("wide city gallery fits above the fixed toolbar", async ({
  page,
}, testInfo) => {
  test.skip(testInfo.project.name !== "desktop");

  for (const viewport of [
    { width: 1600, height: 900, columns: 3, aspectRatio: "2.15 / 1" },
    { width: 1602, height: 848, columns: 3, aspectRatio: "2.15 / 1" },
    { width: 1280, height: 720, columns: 3, aspectRatio: "2.15 / 1" },
    { width: 1602, height: 600, columns: 6, aspectRatio: "16 / 9" },
    { width: 1024, height: 600, columns: 6, aspectRatio: "16 / 9" },
  ]) {
    await page.setViewportSize({
      width: viewport.width,
      height: viewport.height,
    });
    await page.goto("/");
    await page.locator(".progress-seg").nth(11).click();
    await page.waitForTimeout(380);

    const layout = await page.evaluate(() => {
      const slide = document.querySelector(
        '.slide.active[data-layout="winter-cities"]',
      );
      const gallery = slide.querySelector(".city-preview-grid");
      const toolbarTop = document
        .querySelector(".toolbar")
        .getBoundingClientRect().top;
      return {
        galleryBottom: gallery.getBoundingClientRect().bottom,
        toolbarTop,
        columns:
          getComputedStyle(gallery).gridTemplateColumns.split(" ").length,
        imageAspectRatio: getComputedStyle(gallery.querySelector("img"))
          .aspectRatio,
        noHorizontalOverflow:
          document.documentElement.scrollWidth <= window.innerWidth,
      };
    });

    expect(layout.columns).toBe(viewport.columns);
    expect(layout.imageAspectRatio).toBe(viewport.aspectRatio);
    expect(layout.galleryBottom).toBeLessThanOrEqual(layout.toolbarTop);
    expect(layout.noHorizontalOverflow).toBe(true);
  }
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

test("every slide keeps its heading on the left edge of its artwork", async ({
  page,
}) => {
  await page.goto("/");
  // Раскладка проекта: шапка каждого слайда начинается по левой границе иллюстрации,
  // а пояснение и элементы выбора региона не выходят за её правую границу.
  const slides = [
    { index: 0, layout: "cover", anchor: ".cover-visual img" },
    { index: 1, layout: "russia", anchor: ".globe-stage" },
    { index: 2, layout: "common-new-year", anchor: ".wow-visual img" },
    { index: 3, layout: "yakutia-ysyakh", anchor: ".wow-visual img" },
    { index: 4, layout: "old-new-year", anchor: ".wow-visual img" },
    { index: 5, layout: "buryatia-sagaalgan", anchor: ".wow-visual img" },
    { index: 6, layout: "buryatia-sagaan-ubgen", anchor: ".wow-visual img" },
    { index: 7, layout: "tatarstan", anchor: ".tatarstan-stage img" },
    { index: 8, layout: "udmurtia-tol-babai", anchor: ".wow-visual img" },
    { index: 9, layout: "volga", anchor: ".volga-visual img" },
    { index: 10, layout: "lunar-new-year", anchor: ".region-preview img" },
    { index: 11, layout: "winter-cities", anchor: ".city-preview-grid img" },
    { index: 12, layout: "finale", anchor: ".final-image img" },
  ];

  for (const slide of slides) {
    await page.locator(".progress-seg").nth(slide.index).click();
    await page.waitForTimeout(380);

    const alignment = await page.evaluate((slide) => {
      const current = document.querySelector(
        `.slide.active[data-layout="${slide.layout}"]`,
      );
      const artwork = current.querySelector(slide.anchor);
      const artworkRect = artwork.getBoundingClientRect();
      const eyebrow = current.querySelector(".eyebrow").getBoundingClientRect();
      const title = current.querySelector("h1, h2").getBoundingClientRect();
      const detail = current.querySelector(".subline, .tatarstan-note");
      const detailRect = detail?.getBoundingClientRect();
      const headingBottom = Math.max(
        eyebrow.bottom,
        title.bottom,
        detailRect ? detailRect.bottom : 0,
      );
      const controls = current.querySelector(
        ".volga-region-labels, .lunar-side .region-grid",
      );
      const controlsRect = controls?.getBoundingClientRect();
      return {
        artworkTop: artworkRect.top,
        headingBottom,
        artworkLeft: artworkRect.left,
        artworkRight: artworkRect.right,
        eyebrowLeft: eyebrow.left,
        titleLeft: title.left,
        detailRight: detailRect?.right,
        controlsLeft: controlsRect?.left,
        controlsRight: controlsRect?.right,
        noHorizontalOverflow:
          document.documentElement.scrollWidth <= window.innerWidth,
      };
    }, slide);

    const label = slide.layout;
    expect(
      alignment.artworkTop - alignment.headingBottom,
      // Шапка не должна прижиматься к иллюстрации: между ними всегда есть зазор.
      `${label}: heading must keep a gap above the artwork`,
    ).toBeGreaterThanOrEqual(6);
    expect(
      Math.abs(alignment.eyebrowLeft - alignment.artworkLeft),
      `${label}: eyebrow must align with the artwork's left edge`,
    ).toBeLessThanOrEqual(1.5);
    expect(
      Math.abs(alignment.titleLeft - alignment.artworkLeft),
      `${label}: heading must align with the artwork's left edge`,
    ).toBeLessThanOrEqual(1.5);
    if (typeof alignment.detailRight === "number") {
      expect(
        alignment.detailRight,
        `${label}: supporting copy must not pass the artwork's right edge`,
      ).toBeLessThanOrEqual(alignment.artworkRight + 1.5);
    }
    if (typeof alignment.controlsRight === "number") {
      expect(
        alignment.controlsLeft,
        `${label}: region controls must start at the artwork's left edge`,
      ).toBeGreaterThanOrEqual(alignment.artworkLeft - 1.5);
      expect(
        alignment.controlsRight,
        `${label}: region controls must not pass the artwork's right edge`,
      ).toBeLessThanOrEqual(alignment.artworkRight + 1.5);
    }
    expect(alignment.noHorizontalOverflow, label).toBe(true);
  }
});

test("every slide is vertically centered inside the stage", async ({
  page,
}) => {
  await page.goto("/");
  // Единый стиль вертикального выравнивания: контент каждого слайда центрируется
  // в сцене, поэтому поля сверху и снизу совпадают. Слайд, прижатый к верхнему краю,
  // ломает ритм при перелистывании и падает в этом тесте.
  const layoutOrder = await page.evaluate(() =>
    [...document.querySelectorAll(".slide")].map(
      (slide) => slide.dataset.layout,
    ),
  );
  expect(layoutOrder).toHaveLength(14);

  for (let index = 0; index < layoutOrder.length; index += 1) {
    const metrics = await page.evaluate(async (activeIndex) => {
      const all = [...document.querySelectorAll(".slide")];
      all.forEach((slide, i) =>
        slide.classList.toggle("active", i === activeIndex),
      );
      await new Promise((resolve) =>
        requestAnimationFrame(() => setTimeout(resolve, 60)),
      );
      const current = all[activeIndex];
      const stage = current.getBoundingClientRect();
      let top = Infinity;
      let bottom = -Infinity;
      for (const element of current.querySelectorAll("*")) {
        const style = getComputedStyle(element);
        if (style.position === "absolute" || style.position === "fixed")
          continue;
        if (style.display === "none" || style.visibility === "hidden") continue;
        const rect = element.getBoundingClientRect();
        if (rect.height < 2 || rect.width < 2) continue;
        top = Math.min(top, rect.top);
        bottom = Math.max(bottom, rect.bottom);
      }
      return {
        top: top - stage.top,
        bottom: stage.bottom - bottom,
      };
    }, index);

    expect(
      Math.abs(metrics.top - metrics.bottom),
      `${layoutOrder[index]}: slide content must be vertically centered (top ${Math.round(
        metrics.top,
      )}px, bottom ${Math.round(metrics.bottom)}px)`,
    ).toBeLessThanOrEqual(2);
  }
});

test("mind map offers non-linear navigation and draws its links", async ({
  page,
}) => {
  await page.goto("/");
  await page.locator("#progress .progress-seg").nth(13).click();
  await expect(page.locator("#counter")).toHaveText("14 / 14");
  await expect(page.locator(".mind-node")).toHaveCount(17);
  // Link geometry is calculated in requestAnimationFrame after slide activation.
  // Wait for that render instead of racing the scheduled layout on fast CI runs.
  await expect
    .poll(() => page.locator(".mindmap-links path[d]").count())
    .toBe(32);

  const layout = await page.evaluate(() => {
    const board = document.querySelector(".mindmap-board");
    const slide = document.querySelector('.slide[data-layout="mindmap"]');
    const toolbar = document.querySelector(".toolbar").getBoundingClientRect();
    const boardRect = board.getBoundingClientRect();
    const paths = [...document.querySelectorAll(".mindmap-links path")];
    const nodes = [...document.querySelectorAll(".mind-node")];
    return {
      boardAboveToolbar: boardRect.bottom <= toolbar.top + 1,
      noOverflowX: nodes.every(
        (node) =>
          node.getBoundingClientRect().right <= boardRect.right + 1 &&
          node.getBoundingClientRect().left >= boardRect.left - 1,
      ),
      linksDrawn: paths.filter((path) => path.getAttribute("d")).length,
      linksTotal: paths.length,
      slideFits: slide.scrollHeight <= slide.clientHeight + 1,
    };
  });
  expect(layout.boardAboveToolbar).toBe(true);
  expect(layout.noOverflowX).toBe(true);
  expect(layout.linksTotal).toBe(32);
  expect(layout.linksDrawn).toBe(32);
  expect(layout.slideFits).toBe(true);

  // Нелинейный переход: сразу с карты на «Города России» (12-й слайд).
  await page.locator(".mind-node", { hasText: "Города России" }).click();
  await expect(page.locator("#counter")).toHaveText("12 / 14");
  await expect(page.locator(".slide.active")).toHaveAttribute(
    "data-layout",
    "winter-cities",
  );

  // С клавиатуры: корневой узел возвращает на первый слайд.
  await page.locator("#progress .progress-seg").nth(13).click();
  await page.locator(".mind-node--root").focus();
  await page.keyboard.press("Enter");
  await expect(page.locator("#counter")).toHaveText("1 / 14");
});
