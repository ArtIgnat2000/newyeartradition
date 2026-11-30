import { existsSync, readFileSync } from "node:fs";
import { expect, test } from "@playwright/test";
import { globeDetails, globePointKeys, mapLocations } from "../deck-data.js";

const html = readFileSync(new URL("../quest.html", import.meta.url), "utf8");
const slideCount = (html.match(/<section\b/g) || []).length;

test("all Russian million-plus cities and Veliky Ustyug have illustrated stories", () => {
  const requiredCities = [
    "moscow",
    "petersburg",
    "novosibirsk",
    "ekaterinburg",
    "kazan",
    "nizhny",
    "krasnoyarsk",
    "chelyabinsk",
    "samara",
    "ufa",
    "rostov",
    "omsk",
    "krasnodar",
    "voronezh",
    "perm",
    "volgograd",
    "velikyUstyug",
  ];
  for (const key of requiredCities) {
    expect(mapLocations[key]?.kind, `${key} is not a city marker`).toBe("city");
    expect(globeDetails[key]?.story, `${key} is missing a story`).toBeTruthy();
    expect(globeDetails[key]?.wow, `${key} is missing a wow fact`).toBeTruthy();
    expect(
      globeDetails[key]?.image,
      `${key} is missing an illustration`,
    ).toBeTruthy();
    expect(
      existsSync(new URL(`../${globeDetails[key].image}`, import.meta.url)),
      `${key} illustration file is missing`,
    ).toBe(true);
    for (const frame of globeDetails[key].gallery || []) {
      expect(
        existsSync(new URL(`../${frame.src}`, import.meta.url)),
        `${key} gallery image ${frame.src} is missing`,
      ).toBe(true);
    }
  }
  expect(globeDetails.nizhny.gallery.length).toBeGreaterThan(1);
  for (const key of ["moscow", "nizhny", "petersburg"]) {
    const captions = globeDetails[key].gallery.map((frame) => frame.caption);
    const images = globeDetails[key].gallery.map((frame) => frame.src);
    expect(new Set(captions).size).toBe(captions.length);
    expect(new Set(images).size).toBe(images.length);
  }
  expect(globeDetails.moscow.gallery.map((frame) => frame.caption)).toEqual([
    "Красная площадь",
    "Воробьёвы горы",
    "Большой театр",
    "ВДНХ",
    "Москва-Сити",
  ]);
  expect(globeDetails.nizhny.gallery.map((frame) => frame.caption)).toEqual([
    "Кремль и две реки",
    "Чкаловская лестница",
    "Большая Покровская",
  ]);
  expect(globeDetails.petersburg.gallery.map((frame) => frame.caption)).toEqual(
    ["Дворцовая площадь", "Спас на Крови", "Петропавловская крепость"],
  );
  expect(globeDetails.moscow.gallery.length).toBe(5);
  expect(globeDetails.nizhny.gallery.length).toBe(3);
  expect(globeDetails.petersburg.gallery.length).toBe(3);
  for (const key of ["moscow", "nizhny", "petersburg"]) {
    expect(
      globeDetails[key].gallery.every((frame) =>
        /storybook|pencil/.test(frame.src),
      ),
      `${key} gallery includes a photo instead of an illustration`,
    ).toBe(true);
  }
});

test("city cards keep the story and fact short for young readers", () => {
  for (const [key, place] of Object.entries(mapLocations)) {
    if (place.kind !== "city") continue;
    expect(
      globeDetails[key].story.length,
      `${key} story is too long`,
    ).toBeLessThanOrEqual(90);
    expect(
      globeDetails[key].wow.length,
      `${key} fact is too long`,
    ).toBeLessThanOrEqual(90);
  }
});

test("globe stories outnumber the slides and every point has a wow fact", () => {
  expect(globePointKeys.length).toBeGreaterThan(slideCount);
  for (const key of ["murmansk", "ekaterinburg", "sochi"]) {
    expect(globeDetails[key].title, `${key} is missing a title`).toBeTruthy();
    expect(globeDetails[key].story, `${key} is missing a story`).toBeTruthy();
    expect(
      globeDetails[key].wow,
      `${key} is missing its wow fact`,
    ).toBeTruthy();
    expect(
      globeDetails[key].image,
      `${key} is missing its illustration`,
    ).toBeTruthy();
  }
  expect(globeDetails.moscow.gallery.length).toBeGreaterThan(1);
  expect(globeDetails.petersburg.gallery.length).toBeGreaterThan(1);
  for (const key of globePointKeys) {
    expect(globeDetails[key].title, `${key} is missing a title`).toBeTruthy();
    expect(globeDetails[key].story, `${key} is missing a story`).toBeTruthy();
    expect(
      globeDetails[key].wow,
      `${key} is missing its wow fact`,
    ).toBeTruthy();
    expect(
      globeDetails[key].image,
      `${key} is missing its illustration`,
    ).toBeTruthy();
  }
});

test("a globe point opens a rich story card and restores focus on Escape", async ({
  page,
}) => {
  await page.goto("/");
  const trigger = page.locator("#slideTools .voice-button");
  await trigger.focus();
  await page.evaluate(() =>
    window.openGlobePoint(
      "moscow",
      document.querySelector("#slideTools .voice-button"),
    ),
  );

  const dialog = page.getByRole("dialog", { name: "Когда зажигается Москва" });
  await expect(dialog).toBeVisible();
  await expect(page.locator("#globePointStory")).toContainText("бой курантов");
  await expect(page.locator("#globePointWow")).toContainText("несколько часов");
  await expect(page.locator("#globePointImage")).toHaveAttribute(
    "alt",
    /Красная площадь/,
  );
  const artwork = page.locator(".globe-point-art");
  await expect(artwork.locator("button")).toHaveCount(1);
  await expect(artwork.locator("img")).toHaveCount(1);
  const thumbnails = page.locator("#globePointThumbnails .globe-gallery-thumb");
  await expect(thumbnails).toHaveCount(5);
  expect(
    await thumbnails
      .first()
      .evaluate((element) =>
        element.parentElement.classList.contains("globe-point-visual"),
      ),
  ).toBe(true);
  await thumbnails.nth(2).click();
  await expect(thumbnails.nth(2)).toHaveAttribute("aria-pressed", "true");
  await expect(page.locator("#globePointImage")).toHaveAttribute(
    "src",
    /globe-moscow-bolshoi-storybook/,
  );
  await expect(page.locator("#globePointImageCaption")).toHaveText(
    "Большой театр",
  );
  await page.keyboard.press("ArrowRight");
  await expect(page.locator("#globePointImage")).toHaveAttribute(
    "src",
    /globe-moscow-vdnkh-storybook/,
  );
  await page.keyboard.press("ArrowLeft");
  await expect(page.locator("#globePointImage")).toHaveAttribute(
    "src",
    /globe-moscow-bolshoi-storybook/,
  );
  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();
  await expect(trigger).toBeFocused();
});
