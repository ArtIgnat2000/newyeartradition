import { cityFrames, mapLocations } from "./deck-data.js?v=1.1.12";
import { speakerNotes } from "./speaker-notes.js?v=1.1.12";

const slides = [...document.querySelectorAll(".slide")],
  progress = document.getElementById("progress"),
  voiceControl = document.getElementById("voiceControl"),
  globeControl = document.getElementById("openGlobe"),
  notesPanel = document.getElementById("speakerNotes"),
  notesButton = document.getElementById("openNotes"),
  notesBody = document.getElementById("speakerNotesBody"),
  notesTitle = document.getElementById("speakerNotesTitle"),
  notesStep = document.getElementById("speakerNotesStep"),
  notesPrevious = document.getElementById("notesPrevious"),
  notesNext = document.getElementById("notesNext"),
  notesFontSmaller = document.getElementById("notesFontSmaller"),
  notesFontLarger = document.getElementById("notesFontLarger"),
  notesAllToggle = document.getElementById("notesAllToggle"),
  notesOfflineStatus = document.getElementById("notesOfflineStatus"),
  notesOfflineLabel = document.getElementById("notesOfflineLabel"),
  notesOfflineSync = document.getElementById("notesOfflineSync");
let current = 0,
  mapReturnFocus = null,
  notesReturnFocus = null,
  notesWakeLock = null,
  notesFontSize = 20,
  notesShowAll = false,
  swRegistration = null,
  offlineStatusState = null,
  selectedPlaceKey =
    document.querySelector("#regionList .region-button.active")?.dataset
      .region || "kalmykia";
let globeModulePromise = null;
const globeInstances = new Map();
// Audio availability belongs to slide data, not to removable legacy buttons.
const narrationByLayout = {
  cover: 1,
  russia: 2,
  "common-new-year": 3,
  "yakutia-ysyakh": 4,
  "old-new-year": 5,
  "buryatia-sagaalgan": 6,
  "buryatia-sagaan-ubgen": 7,
  tatarstan: 8,
  "udmurtia-tol-babai": 9,
  volga: 10,
  "lunar-new-year": 11,
  "winter-cities": 12,
  finale: 13,
};
const narrationTracks = slides.map((slide) => {
  slide.querySelectorAll(".voice-button").forEach((button) => button.remove());
  const audioId = narrationByLayout[slide.dataset.layout];
  if (!audioId) return null; // The navigation-only mind map has no narration.
  return {
    action:
      slide.dataset.layout === "volga"
        ? "play-volga-narration"
        : "play-narration",
    audioId: String(audioId),
  };
});
const progressSegments = [];
const mindmapSlide = document.querySelector('.slide[data-layout="mindmap"]');

function isGlobeVisible(name) {
  return name === "main"
    ? current === 1
    : document.getElementById("regionMapModal")?.classList.contains("open");
}

async function ensureGlobe(name) {
  try {
    globeModulePromise ??= import("./globe.js?v=1.1.12").catch((error) => {
      globeModulePromise = null;
      throw error;
    });
    const { mountGlobe } = await globeModulePromise;
    let globe = globeInstances.get(name);
    if (!globe) {
      globe = mountGlobe(name);
      if (globe) globeInstances.set(name, globe);
    }
    globe?.setActive(isGlobeVisible(name));
    return globe;
  } catch (error) {
    const stage = document.querySelector(`.globe-stage[data-globe="${name}"]`);
    const status = stage?.querySelector(".globe-status");
    if (status) status.textContent = "Не удалось загрузить глобус";
    console.error("Could not load the interactive globe", error);
    return null;
  }
}

function setGlobeActive(name, active) {
  globeInstances.get(name)?.setActive(active);
}

const narration = new Audio();
let playingNarration = null,
  activeVoiceButton = null;
function updateGlobeControl() {
  const slide = slides[current];
  if (slide.dataset.layout === "mindmap") {
    globeControl.disabled = true;
    globeControl.setAttribute(
      "aria-label",
      "Глобус недоступен на карте путешествия",
    );
    globeControl.title = "Глобус недоступен на карте путешествия";
    return;
  }
  globeControl.disabled = false;
  const requestedKey =
    slide.dataset.layout === "lunar-new-year"
      ? selectedPlaceKey
      : slide.dataset.mapKey || "russia";
  const regionKey = mapLocations[requestedKey] ? requestedKey : "russia";
  const place = mapLocations[regionKey];
  const label = `Открыть глобус: ${place.label}`;
  globeControl.dataset.regionKey = regionKey;
  globeControl.setAttribute("aria-label", label);
  globeControl.title = label;
}

/* -------------------------------------------------------------------------
   Текст выступления (суфлёр). Докладчик смотрит слайд на проекторе, а на
   телефоне открывает текст текущего слайда кнопкой «Текст» в нижней панели.
   Сам текст хранится в speaker-notes.js и привязан к data-layout слайда.
------------------------------------------------------------------------- */
const NOTES_FONT_KEY = "presentation-notes-font-size",
  NOTES_FONT_MIN = 17,
  NOTES_FONT_MAX = 30,
  NOTES_FONT_STEP = 2;

function readNotesFontSize() {
  try {
    const stored = Number(localStorage.getItem(NOTES_FONT_KEY));
    if (Number.isFinite(stored) && stored > 0) return stored;
  } catch (error) {
    // Приватный режим может запрещать localStorage — остаётся размер по умолчанию.
  }
  return 20;
}
function saveNotesFontSize() {
  try {
    localStorage.setItem(NOTES_FONT_KEY, String(notesFontSize));
  } catch (error) {
    // Настройка размера текста не критична для работы подсказки.
  }
}
function applyNotesFontSize() {
  notesFontSize = Math.min(
    NOTES_FONT_MAX,
    Math.max(NOTES_FONT_MIN, notesFontSize),
  );
  notesBody.style.fontSize = `${notesFontSize}px`;
  notesFontSmaller.disabled = notesFontSize <= NOTES_FONT_MIN;
  notesFontLarger.disabled = notesFontSize >= NOTES_FONT_MAX;
}
function setNotesFontSize(next) {
  notesFontSize = next;
  applyNotesFontSize();
  saveNotesFontSize();
}
function updateNotesControl() {
  const slide = slides[current],
    available = Boolean(speakerNotes[slide.dataset.layout]),
    label = available
      ? `Текст выступления: ${slide.dataset.title}`
      : "Текст выступления недоступен на этом слайде";
  notesButton.disabled = !available;
  notesButton.setAttribute("aria-label", label);
  notesButton.title = available ? `${label} (T)` : label;
  if (notesPanel.classList.contains("open")) renderNotes();
}
function appendNoteContent(container, slide, notes) {
  for (const paragraph of notes?.paragraphs || []) {
    const element = document.createElement("p");
    element.textContent = paragraph;
    container.append(element);
  }
  // На слайде Поволжья текст зависит от выбранного региона.
  const activeBlock =
    slide.dataset.layout === "volga"
      ? [...document.querySelectorAll(".volga-region-choice")].findIndex(
          (item) => item.classList.contains("active"),
        )
      : -1;
  (notes?.blocks || []).forEach((block, index) => {
    const section = document.createElement("section");
    section.className = "notes-block";
    if (index === activeBlock) {
      section.classList.add("is-current");
      section.setAttribute("aria-current", "true");
    }
    const heading = document.createElement("h3");
    heading.textContent = block.title;
    const text = document.createElement("p");
    text.textContent = block.text;
    section.append(heading, text);
    container.append(section);
  });
}
function renderNotes() {
  const slide = slides[current],
    notes = speakerNotes[slide.dataset.layout] || null;
  if (notesAllToggle) {
    notesAllToggle.setAttribute("aria-pressed", String(notesShowAll));
    notesAllToggle.textContent = notesShowAll ? "Один слайд" : "Весь текст";
  }
  const fragment = document.createDocumentFragment();
  if (notesShowAll) {
    notesTitle.textContent = "Весь текст выступления";
    notesStep.textContent = `Все ${slides.length} слайдов`;
    slides.forEach((item, index) => {
      const card = document.createElement("article");
      card.className = "notes-all-slide";
      if (index === current) {
        card.classList.add("is-current");
        card.setAttribute("aria-current", "true");
      }
      const jump = document.createElement("button");
      jump.type = "button";
      jump.className = "notes-all-jump";
      jump.dataset.action = "jump-note-slide";
      jump.dataset.noteSlideIndex = String(index);
      const stepLabel = document.createElement("span");
      stepLabel.className = "notes-all-step";
      stepLabel.textContent = `Слайд ${index + 1} из ${slides.length}`;
      const titleLabel = document.createElement("span");
      titleLabel.className = "notes-all-title";
      titleLabel.textContent = item.dataset.title;
      jump.append(stepLabel, titleLabel);
      card.append(jump);
      appendNoteContent(card, item, speakerNotes[item.dataset.layout] || null);
      fragment.append(card);
    });
    notesBody.replaceChildren(fragment);
    notesBody.querySelector(".notes-all-slide.is-current")?.scrollIntoView({
      block: "start",
    });
  } else {
    notesTitle.textContent = slide.dataset.title;
    notesStep.textContent = `Слайд ${current + 1} из ${slides.length}`;
    appendNoteContent(fragment, slide, notes);
    if (!fragment.childNodes.length) {
      const element = document.createElement("p");
      element.textContent = "Для этого слайда текст ещё не подготовлен.";
      fragment.append(element);
    }
    notesBody.replaceChildren(fragment);
    notesBody.scrollTop = 0;
  }
  notesPrevious.disabled = current === 0;
  notesNext.disabled = current === slides.length - 1;
}
function toggleNotesAll() {
  notesShowAll = !notesShowAll;
  renderNotes();
}
async function requestNotesWakeLock() {
  if (!("wakeLock" in navigator) || notesWakeLock) return;
  try {
    notesWakeLock = await navigator.wakeLock.request("screen");
    notesWakeLock.addEventListener("release", () => {
      notesWakeLock = null;
    });
  } catch (error) {
    // Блокировка экрана не поддерживается — текст всё равно доступен.
  }
}
async function releaseNotesWakeLock() {
  const lock = notesWakeLock;
  notesWakeLock = null;
  try {
    await lock?.release();
  } catch (error) {
    // Экран уже разблокирован системой.
  }
}
function openNotes() {
  if (!speakerNotes[slides[current].dataset.layout]) return;
  notesReturnFocus =
    document.activeElement instanceof HTMLElement &&
    !notesPanel.contains(document.activeElement)
      ? document.activeElement
      : notesButton;
  notesPanel.hidden = false;
  notesPanel.classList.add("open");
  notesButton.setAttribute("aria-expanded", "true");
  document.body.classList.add("notes-open");
  renderNotes();
  applyNotesFontSize();
  notesPanel.querySelector(".notes-close")?.focus();
  void requestNotesWakeLock();
}
function closeNotes() {
  if (!notesPanel.classList.contains("open")) return;
  notesPanel.classList.remove("open");
  notesPanel.hidden = true;
  notesButton.setAttribute("aria-expanded", "false");
  document.body.classList.remove("notes-open");
  void releaseNotesWakeLock();
  const target =
    notesReturnFocus?.isConnected && !notesPanel.contains(notesReturnFocus)
      ? notesReturnFocus
      : notesButton;
  target.focus();
  notesReturnFocus = null;
}
document.addEventListener("visibilitychange", () => {
  if (
    document.visibilityState === "visible" &&
    notesPanel.classList.contains("open")
  )
    void requestNotesWakeLock();
});
notesFontSize = readNotesFontSize();
applyNotesFontSize();
function updateNavigation() {
  const first = current === 0,
    last = current === slides.length - 1;
  document.getElementById("previousSlide").disabled = first;
  document.getElementById("nextSlide").disabled = last;
  const counter = document.getElementById("counter");
  counter.textContent = `${current + 1} / ${slides.length}`;
  counter.setAttribute(
    "aria-label",
    `Слайд ${current + 1} из ${slides.length}: ${slides[current].dataset.title}`,
  );
  progressSegments.forEach((segment, index) => {
    segment.classList.toggle("done", index < current);
    segment.classList.toggle("now", index === current);
    segment.setAttribute("aria-current", index === current ? "step" : "false");
  });
  const track = narrationTracks[current];
  voiceControl.disabled = !track;
  voiceControl.dataset.audioId = track?.audioId || "";
  voiceControl.dataset.narrationMode = track?.action || "";
  if (!voiceControl.classList.contains("playing"))
    setVoiceButton(voiceControl, false);
  updateGlobeControl();
  updateNotesControl();
}
function setVoiceButton(button, playing) {
  if (!button) return;
  button.classList.toggle("playing", playing);
  button.setAttribute("aria-pressed", String(playing));
  const isMainControl = button === voiceControl;
  const label = playing
    ? "Остановить озвучку"
    : isMainControl
      ? `Прослушать озвучку: ${slides[current].dataset.title}`
      : "Прослушать озвучку";
  button.setAttribute("aria-label", label);
  button.title = label;
}
function stopNarration() {
  narration.pause();
  narration.currentTime = 0;
  playingNarration = null;
  setVoiceButton(activeVoiceButton, false);
  activeVoiceButton = null;
}
function playAudioFile(key, src, button) {
  if (playingNarration === key) {
    stopNarration();
    return;
  }
  stopNarration();
  playingNarration = key;
  activeVoiceButton = button || null;
  narration.src = src;
  narration.currentTime = 0;
  setVoiceButton(activeVoiceButton, true);
  narration.play().catch(() => stopNarration());
}
function playNarration(n, button) {
  // Updated recordings need a new URL so browsers do not reuse old cached audio.
  const version =
    n === 13 ? "?v=1.1.11" : [7, 8, 9].includes(n) ? "?v=1.1.9" : "";
  playAudioFile(
    n,
    `audio/narration-${String(n).padStart(2, "0")}.mp3${version}`,
    button,
  );
}
function playActiveNarration(button = voiceControl) {
  const track = narrationTracks[current];
  if (!track) return;
  if (track.action === "play-volga-narration") playVolgaNarration(button);
  else if (track.audioId) playNarration(Number(track.audioId), button);
}
narration.onended = () => {
  setVoiceButton(activeVoiceButton, false);
  playingNarration = null;
  activeVoiceButton = null;
  if (
    citySlideshowPlaying &&
    document.getElementById("imageViewer").classList.contains("city-show")
  )
    citySlideshowTimer = setTimeout(() => stepCitySlideshow(1), 850);
};
function goTo(i) {
  if (document.getElementById("imageViewer")?.classList.contains("city-show"))
    closeImageViewer();
  const target = Math.max(0, Math.min(slides.length - 1, i));
  if (target !== current) stopNarration();
  current = target;
  slides.forEach((s, n) => s.classList.toggle("active", n === current));
  updateNavigation();
  document.getElementById("deck").scrollTo({ top: 0, behavior: "smooth" });
  setGlobeActive("main", current === 1);
  if (slides[current] === mindmapSlide) requestAnimationFrame(drawMindLinks);
  if (current === 1) {
    void ensureGlobe("main").then((globe) => globe?.setActive(current === 1));
    document.querySelector(".route-lights")?.beginElement?.();
  }
}
function next() {
  goTo(current + 1);
}
function prev() {
  goTo(current - 1);
}
const deck = document.getElementById("deck");
let touchStart = null;
deck.addEventListener(
  "pointerdown",
  (event) => {
    if (event.pointerType !== "touch" || event.isPrimary === false) return;
    if (
      event.target instanceof Element &&
      event.target.closest(
        "button, a, input, select, textarea, [contenteditable='true'], .globe-stage",
      )
    )
      return;
    touchStart = { x: event.clientX, y: event.clientY };
  },
  { passive: true },
);
deck.addEventListener(
  "pointerup",
  (event) => {
    if (!touchStart || event.pointerType !== "touch") {
      touchStart = null;
      return;
    }
    const deltaX = event.clientX - touchStart.x;
    const deltaY = event.clientY - touchStart.y;
    touchStart = null;
    if (Math.abs(deltaX) < 64 || Math.abs(deltaX) < Math.abs(deltaY) * 1.35)
      return;
    if (deltaX < 0) next();
    else prev();
  },
  { passive: true },
);
deck.addEventListener("pointercancel", () => (touchStart = null), {
  passive: true,
});
slides.forEach((slide, index) => {
  const segment = document.createElement("button");
  segment.type = "button";
  segment.className = "progress-seg";
  segment.dataset.slideIndex = String(index);
  segment.dataset.title = slide.dataset.title;
  segment.setAttribute(
    "aria-label",
    `Перейти к слайду ${index + 1}: ${slide.dataset.title}`,
  );
  segment.setAttribute("aria-current", index === 0 ? "step" : "false");
  const segmentTrack = document.createElement("span");
  segmentTrack.setAttribute("aria-hidden", "true");
  segment.appendChild(segmentTrack);
  progress.appendChild(segment);
  progressSegments.push(segment);
});
updateNavigation();
function openRegionMap(key) {
  const place = mapLocations[key];
  if (!place) return;
  mapReturnFocus = document.activeElement;
  document.getElementById("regionMapTitle").textContent = place.label;
  document.getElementById("regionMapNote").textContent =
    "Метка приблизительная.";
  const link = document.getElementById("googleEarthLink");
  link.href = `https://earth.google.com/web/@${place.lat},${place.lon},1800000a,0d,35y,0h,0t,0r`;
  const modal = document.getElementById("regionMapModal");
  modal.hidden = false;
  modal.classList.add("open");
  document.getElementById("closeRegionMap").focus();
  void ensureGlobe("modal").then((globe) => {
    if (!globe || !modal.classList.contains("open")) return;
    globe.focus(key);
    requestAnimationFrame(() => {
      globe.resize();
      globe.setActive(modal.classList.contains("open"));
    });
  });
}
function closeRegionMap() {
  const modal = document.getElementById("regionMapModal");
  modal.classList.remove("open");
  modal.hidden = true;
  setGlobeActive("modal", false);
  if (mapReturnFocus?.isConnected) mapReturnFocus.focus();
}
const cityArtCards = cityFrames.map((frame, index) => ({
  index,
  title: frame.caption,
  alt: frame.alt,
}));
function renderCityGallery() {
  const host = document.getElementById("cityPreviewGrid");
  cityArtCards.forEach((card) => {
    const button = document.createElement("button");
    button.className = "city-preview";
    button.type = "button";
    button.setAttribute("aria-label", `Открыть рисунок: ${card.title}`);
    button.dataset.cityIndex = String(card.index);
    const image = document.createElement("img");
    image.loading = "lazy";
    image.decoding = "async";
    image.width = 1672;
    image.height = 941;
    image.src = cityFrames[card.index].src;
    image.alt = card.alt;
    const title = document.createElement("span");
    title.textContent = card.title;
    button.append(image, title);
    host.append(button);
  });
}
renderCityGallery();
let cityFrameIndex = 0,
  citySlideshowTimer = null,
  citySlideshowPlaying = false,
  imageViewerReturnFocus = null;

function openImageViewerModal({ cityShow = false } = {}) {
  const viewer = document.getElementById("imageViewer");
  if (!viewer.classList.contains("open"))
    imageViewerReturnFocus = document.activeElement;
  viewer.classList.toggle("city-show", cityShow);
  viewer.classList.add("open");
  viewer.querySelector(".modal-close")?.focus();
}

function updateCityViewerControls() {
  const button = document.getElementById("viewerPlayPause");
  if (button) {
    button.textContent = citySlideshowPlaying
      ? "Ⅱ Остановить показ"
      : "▶ Запустить показ";
    button.setAttribute(
      "aria-label",
      citySlideshowPlaying ? "Остановить слайд-шоу" : "Запустить слайд-шоу",
    );
    button.setAttribute("aria-pressed", String(citySlideshowPlaying));
  }
}
function showCityFrame(index, { speak = citySlideshowPlaying } = {}) {
  cityFrameIndex = (index + cityFrames.length) % cityFrames.length;
  const frame = cityFrames[cityFrameIndex];
  const image = document.getElementById("viewerImage");
  image.decoding = "async";
  image.src = frame.src;
  image.alt = frame.alt;
  document.getElementById("viewerCaption").textContent = frame.caption;
  stopNarration();
  if (speak) playCityNarration(cityFrameIndex);
}
function playCityNarration(index = cityFrameIndex) {
  const frame = cityFrames[index];
  playAudioFile(
    `city-${index}`,
    frame.audio,
    document.getElementById("viewerNarration"),
  );
}
function openCitySlide(index) {
  stopCitySlideshow();
  showCityFrame(index, { speak: false });
  openImageViewerModal({ cityShow: true });
}
function startCitySlideshow() {
  openCitySlide(0);
  toggleCitySlideshow(true);
}
function stepCitySlideshow(delta) {
  if (!document.getElementById("imageViewer").classList.contains("city-show"))
    return;
  showCityFrame(cityFrameIndex + delta, { speak: citySlideshowPlaying });
}
function toggleCitySlideshow(force) {
  const play = force === undefined ? !citySlideshowPlaying : force;
  if (play) {
    if (citySlideshowTimer) clearTimeout(citySlideshowTimer);
    citySlideshowTimer = null;
    stopNarration();
    citySlideshowPlaying = true;
    updateCityViewerControls();
    playCityNarration(cityFrameIndex);
  } else stopCitySlideshow();
}
function stopCitySlideshow() {
  if (citySlideshowTimer) {
    clearTimeout(citySlideshowTimer);
    citySlideshowTimer = null;
  }
  const wasPlaying = citySlideshowPlaying;
  citySlideshowPlaying = false;
  if (
    wasPlaying &&
    typeof playingNarration === "string" &&
    playingNarration.startsWith("city-")
  )
    stopNarration();
  updateCityViewerControls();
}
function openCityPreview(src, alt, caption) {
  if (document.getElementById("regionMapModal").classList.contains("open"))
    closeRegionMap();
  const viewer = document.getElementById("imageViewer");
  stopCitySlideshow();
  viewer.classList.remove("city-show");
  stopNarration();
  const image = document.getElementById("viewerImage");
  image.decoding = "async";
  image.src = src;
  image.alt = alt;
  document.getElementById("viewerCaption").textContent = caption;
  openImageViewerModal();
}
function playVolgaNarration(button) {
  const selected = document.querySelector(".volga-region-choice.active");
  if (selected)
    playAudioFile(
      `volga-${selected.dataset.caption}`,
      selected.dataset.audio,
      button,
    );
}
function setWowText(captionId, text) {
  const target = document
    .getElementById(captionId)
    ?.querySelector(".fest-wow-text");
  if (target) {
    target.setAttribute("aria-live", "polite");
    target.textContent = text || "";
  }
}
function selectVolgaRegion(button) {
  const resumeVolgaNarration =
    typeof playingNarration === "string" &&
    playingNarration.startsWith("volga-");
  if (playingNarration !== null) stopNarration();
  document.querySelectorAll(".volga-region-choice").forEach((item) => {
    const active = item === button;
    item.classList.toggle("active", active);
    item.setAttribute("aria-pressed", String(active));
  });
  const image = document.getElementById("volgaImage");
  image.src = button.dataset.image;
  image.alt = button.dataset.alt;
  image.classList.remove("fade-in");
  void image.offsetWidth;
  image.classList.add("fade-in");
  setWowText("volgaCaption", button.dataset.wow);
  if (resumeVolgaNarration) playVolgaNarration(voiceControl);
}
function selectRegion(button) {
  document
    .querySelectorAll(".region-button")
    .forEach((x) => x.classList.toggle("active", x === button));
  const img = document.getElementById("regionImage");
  img.src = button.dataset.image;
  img.alt = button.dataset.alt;
  img.classList.remove("fade-in");
  void img.offsetWidth;
  img.classList.add("fade-in");
  setWowText("regionCaption", button.dataset.wow);
  selectedPlaceKey = button.dataset.region;
  updateGlobeControl();
}
function openImageViewer(imgId, captionId) {
  const img = document.getElementById(imgId);
  const viewerImage = document.getElementById("viewerImage");
  viewerImage.decoding = "async";
  viewerImage.src = img.src;
  viewerImage.alt = img.alt;
  const caption = document.getElementById(captionId);
  document.getElementById("viewerCaption").textContent =
    caption.querySelector(".fest-wow-text")?.textContent || caption.textContent;
  openImageViewerModal();
}
function closeImageViewer() {
  const viewer = document.getElementById("imageViewer");
  stopCitySlideshow();
  stopNarration();
  viewer.classList.remove("open", "city-show");
  if (imageViewerReturnFocus?.isConnected) imageViewerReturnFocus.focus();
  imageViewerReturnFocus = null;
}
document.getElementById("regionMapModal").addEventListener("click", (e) => {
  if (e.target.id === "regionMapModal") closeRegionMap();
});
async function toggleTheatre() {
  try {
    if (!document.fullscreenElement)
      await document.documentElement.requestFullscreen();
    else await document.exitFullscreen();
  } catch (e) {
    document.body.classList.toggle("theatre");
  }
}
window.openRegionMap = openRegionMap;
window.openCityPreview = openCityPreview;

document.addEventListener("click", (event) => {
  const trigger = event.target.closest(
    "[data-action], [data-slide-index], [data-city-index]",
  );
  if (!trigger) return;

  if (trigger.hasAttribute("data-slide-index")) {
    goTo(Number(trigger.dataset.slideIndex));
    return;
  }
  if (trigger.hasAttribute("data-city-index")) {
    openCitySlide(Number(trigger.dataset.cityIndex));
    return;
  }

  switch (trigger.dataset.action) {
    case "open-notes":
      openNotes();
      break;
    case "close-notes":
      closeNotes();
      break;
    case "toggle-notes-all":
      toggleNotesAll();
      break;
    case "jump-note-slide":
      notesShowAll = false;
      goTo(Number(trigger.dataset.noteSlideIndex));
      break;
    case "sync-offline":
      requestOfflineSync(true);
      break;
    case "notes-previous":
      prev();
      break;
    case "notes-next":
      next();
      break;
    case "notes-font-smaller":
      setNotesFontSize(notesFontSize - NOTES_FONT_STEP);
      break;
    case "notes-font-larger":
      setNotesFontSize(notesFontSize + NOTES_FONT_STEP);
      break;
    case "play-narration":
      playNarration(Number(trigger.dataset.audioId), trigger);
      break;
    case "play-active-narration":
      playActiveNarration(trigger);
      break;
    case "open-active-region-map":
      openRegionMap(trigger.dataset.regionKey);
      break;
    case "play-volga-narration":
      playVolgaNarration(trigger);
      break;
    case "start-city-slideshow":
      startCitySlideshow();
      break;
    case "go-to-start":
      goTo(0);
      break;
    case "previous-slide":
      prev();
      break;
    case "next-slide":
      next();
      break;
    case "toggle-theatre":
      toggleTheatre();
      break;
    case "close-region-map":
      closeRegionMap();
      break;
    case "close-image-viewer":
      closeImageViewer();
      break;
    case "step-city-slideshow":
      stepCitySlideshow(Number(trigger.dataset.delta));
      break;
    case "play-city-narration":
      playCityNarration();
      break;
    case "toggle-city-slideshow":
      toggleCitySlideshow();
      break;
    case "select-region":
      selectRegion(trigger);
      break;
    case "select-volga-region":
      selectVolgaRegion(trigger);
      break;
  }
});

function trapModalFocus(modal, event) {
  const items = [
    ...modal.querySelectorAll(
      'button:not([disabled]),a[href],[tabindex]:not([tabindex="-1"])',
    ),
  ].filter((item) => !item.hidden && item.getClientRects().length);
  if (!items.length) return;
  const first = items[0];
  const last = items[items.length - 1];
  if (event.shiftKey && document.activeElement === first) {
    event.preventDefault();
    last.focus();
  } else if (!event.shiftKey && document.activeElement === last) {
    event.preventDefault();
    first.focus();
  }
}

document.addEventListener("keydown", (e) => {
  if (notesPanel.classList.contains("open")) {
    if (e.key === "Escape") {
      e.preventDefault();
      closeNotes();
    } else if (e.key === "Tab") trapModalFocus(notesPanel, e);
    else if (e.key === "ArrowRight") {
      e.preventDefault();
      next();
    } else if (e.key === "ArrowLeft") {
      e.preventDefault();
      prev();
    } else if (e.key.toLowerCase() === "t") closeNotes();
    return;
  }
  const mapModal = document.getElementById("regionMapModal");
  if (mapModal.classList.contains("open")) {
    if (e.key === "Escape") closeRegionMap();
    else if (e.key === "Tab") trapModalFocus(mapModal, e);
    return;
  }
  const imageViewer = document.getElementById("imageViewer");
  if (imageViewer.classList.contains("open")) {
    if (e.key === "Escape") closeImageViewer();
    else if (e.key === "ArrowRight") stepCitySlideshow(1);
    else if (e.key === "ArrowLeft") stepCitySlideshow(-1);
    else if (e.key === "Tab") trapModalFocus(imageViewer, e);
    return;
  }
  if (e.key === "ArrowRight") {
    e.preventDefault();
    next();
  } else if (e.key === "ArrowLeft") {
    e.preventDefault();
    prev();
  } else if (e.key === "Home") {
    e.preventDefault();
    goTo(0);
  } else if (e.key === "End") {
    e.preventDefault();
    goTo(slides.length - 1);
  } else if (e.key === " " && e.target === document.body) {
    e.preventDefault();
    next();
  } else if (e.key.toLowerCase() === "f") toggleTheatre();
  else if (e.key.toLowerCase() === "t") openNotes();
  else if (e.key === "Escape" && document.fullscreenElement)
    document.exitFullscreen?.();
});

/* Интерактивная карта путешествия: связи между узлами и нелинейные переходы. */
const mindBoard = document.querySelector(".mindmap-board");
const mindSvg = mindBoard?.querySelector(".mindmap-links");
const mindNodes = mindBoard
  ? [...mindBoard.querySelectorAll(".mind-node")]
  : [];
const mindLinks = [];
let mindNodeSeq = 0;

function drawMindLinks() {
  if (!mindBoard || !mindLinks.length || !mindBoard.offsetParent) return;
  const board = mindBoard.getBoundingClientRect();
  for (const { paths, from, to } of mindLinks) {
    const a = from.getBoundingClientRect();
    const b = to.getBoundingClientRect();
    if (!a.width || !b.width) continue;
    let d;
    if (b.top >= a.bottom - 2 && b.left < a.right - 4) {
      const x1 = a.left + a.width / 2 - board.left;
      const y1 = a.bottom - board.top;
      const x2 = b.left + b.width / 2 - board.left;
      const y2 = b.top - board.top;
      const dy = Math.max(10, (y2 - y1) * 0.6);
      d = `M ${x1} ${y1} C ${x1} ${y1 + dy}, ${x2} ${y2 - dy}, ${x2} ${y2}`;
    } else {
      const x1 = a.right - board.left;
      const y1 = a.top + a.height / 2 - board.top;
      const x2 = b.left - board.left;
      const y2 = b.top + b.height / 2 - board.top;
      // Лист во второй колонке: уводим линию в «канал» между колонками,
      // чтобы она не перечёркивала соседние узлы.
      const ratio = to.dataset.mindCol === "1" ? 0.82 : 0.55;
      const dx = Math.max(14, (x2 - x1) * ratio);
      d = `M ${x1} ${y1} C ${x1 + dx} ${y1}, ${x2 - dx} ${y2}, ${x2} ${y2}`;
    }
    for (const path of paths) path.setAttribute("d", d);
  }
}

function setMindFocus(node) {
  if (!mindSvg) return;
  const id = node?.dataset.node;
  for (const { paths, from, to } of mindLinks) {
    const hot =
      Boolean(id) && (from.dataset.node === id || to.dataset.node === id);
    for (const path of paths) {
      path.classList.toggle("is-hot", hot);
      path.classList.toggle("is-faded", Boolean(id) && !hot);
    }
  }
}

if (mindBoard && mindSvg) {
  const ns = "http://www.w3.org/2000/svg";
  const defs = document.createElementNS(ns, "defs");
  defs.innerHTML =
    '<linearGradient id="mindLinkGradient" x1="0" y1="0" x2="1" y2="0">' +
    '<stop offset="0%" stop-color="#e3b96f"></stop>' +
    '<stop offset="100%" stop-color="#74d3c6"></stop>' +
    "</linearGradient>";
  mindSvg.append(defs);

  mindBoard.querySelectorAll(".mind-leaves").forEach((group) => {
    [...group.children].forEach((leaf, index) => {
      leaf.dataset.mindCol = String(index % 2);
    });
  });
  for (const node of mindNodes) {
    if (!node.dataset.node)
      node.dataset.node = `mind-node-${(mindNodeSeq += 1)}`;
    const slideIndex = Number(node.dataset.slide);
    const title = node.querySelector(".mind-node-title")?.textContent?.trim();
    if (title && Number.isFinite(slideIndex))
      node.setAttribute(
        "aria-label",
        `Перейти к слайду ${slideIndex + 1}: ${title}`,
      );
  }

  const root = mindBoard.querySelector(".mind-node--root");
  const addLink = (from, to) => {
    const paths = ["mind-link-glow", "mind-link"].map((className) => {
      const path = document.createElementNS(ns, "path");
      path.setAttribute("class", className);
      path.setAttribute("pathLength", "1");
      if (className === "mind-link-glow")
        path.setAttribute("stroke", "#e3b96f");
      else path.setAttribute("stroke", "url(#mindLinkGradient)");
      path.style.setProperty("--mind-delay", String(4 + mindLinks.length));
      mindSvg.append(path);
      return path;
    });
    mindLinks.push({ paths, from, to });
  };

  if (root) {
    const branchSelector = ".mind-node--branch";
    mindBoard.querySelectorAll(branchSelector).forEach((branch) => {
      addLink(root, branch);
      const group = branch.closest(".mind-branch");
      group
        ?.querySelectorAll(".mind-node--leaf")
        .forEach((leaf) => addLink(branch, leaf));
    });
  }

  mindBoard.addEventListener("click", (event) => {
    const node = event.target.closest(".mind-node");
    if (!node) return;
    const index = Number(node.dataset.slide);
    if (Number.isFinite(index)) goTo(index);
  });
  mindBoard.addEventListener("pointerover", (event) => {
    const node = event.target.closest(".mind-node");
    if (node) setMindFocus(node);
  });
  mindBoard.addEventListener("pointerout", (event) => {
    if (event.target.closest(".mind-node")) setMindFocus(null);
  });
  mindBoard.addEventListener("focusin", (event) => {
    const node = event.target.closest(".mind-node");
    if (node) setMindFocus(node);
  });
  mindBoard.addEventListener("focusout", () => setMindFocus(null));

  window.addEventListener("resize", () => requestAnimationFrame(drawMindLinks));
  document.fonts?.ready?.then(drawMindLinks);
  drawMindLinks();
}

// The QR overlay belongs to the artwork container, not the slide layout.
for (const slide of slides) {
  const visual = slide.querySelector(
    "figure, .globe-stage, .city-preview-grid, .mindmap-board",
  );
  const qr = slide.querySelector(".presentation-qr");
  if (visual && qr) {
    visual.classList.add("qr-artwork");
    visual.append(qr);
  }
}

/* -------------------------------------------------------------------------
   Офлайн-режим (Service Worker): текст выступления и вся презентация
   сохраняются на устройстве для просмотра без интернета.
------------------------------------------------------------------------- */
function setOfflineUI(
  state,
  text,
  { showRetry = false, retryLabel = "Сохранить всё" } = {},
) {
  if (notesOfflineStatus) notesOfflineStatus.dataset.state = state;
  if (notesOfflineLabel) notesOfflineLabel.textContent = text;
  if (notesOfflineSync) {
    notesOfflineSync.hidden = !showRetry;
    notesOfflineSync.textContent = retryLabel;
  }
  notesButton.classList.toggle("is-offline-ready", state === "ready");
}

function renderOfflineStatus(status) {
  if (status) offlineStatusState = status;
  const currentStatus = offlineStatusState;
  if (!currentStatus) return;

  const online = navigator.onLine !== false;
  if (currentStatus.state === "ready") {
    setOfflineUI(
      "ready",
      online ? "Готово без интернета" : "Без интернета · всё готово",
    );
    return;
  }
  if (currentStatus.state === "syncing") {
    setOfflineUI(
      "syncing",
      `Сохраняем для офлайна: ${currentStatus.cached} / ${currentStatus.total}`,
    );
    return;
  }
  const prefix = currentStatus.coreReady
    ? "Текст сохранён офлайн"
    : "Офлайн-копия неполная";
  const progressText = `${prefix} (${currentStatus.cached} / ${currentStatus.total})`;
  setOfflineUI(
    "partial",
    online ? progressText : `Без интернета · ${prefix.toLowerCase()}`,
    {
      showRetry: online,
      retryLabel: currentStatus.failed ? "Повторить" : "Сохранить всё",
    },
  );
}

function activeServiceWorker() {
  return swRegistration?.active || navigator.serviceWorker?.controller || null;
}

function requestOfflineSync(retry = false) {
  const worker = activeServiceWorker();
  if (!worker) return;
  if (navigator.onLine === false) {
    renderOfflineStatus();
    return;
  }
  worker.postMessage({ type: "CACHE_ALL", retry });
}

function requestPersistentStorage() {
  try {
    navigator.storage?.persist?.().catch(() => {});
  } catch (error) {
    // Постоянное хранилище не обязательно для работы Service Worker.
  }
}

function setupOfflineMode() {
  if (!("serviceWorker" in navigator)) {
    setOfflineUI("unavailable", "Скачайте файл текста для работы офлайн");
    return;
  }
  const host = location.hostname;
  const isSecure =
    window.isSecureContext ||
    location.protocol === "https:" ||
    host === "localhost" ||
    host === "127.0.0.1" ||
    host === "[::1]";
  if (!isSecure) {
    setOfflineUI("unavailable", "Для офлайна откройте HTTPS или скачайте файл");
    return;
  }

  navigator.serviceWorker.addEventListener("message", (event) => {
    const data = event.data;
    if (!data || data.type !== "OFFLINE_STATUS") return;
    renderOfflineStatus(data);
    if (data.state === "ready") requestPersistentStorage();
  });

  navigator.serviceWorker.addEventListener("controllerchange", () => {
    activeServiceWorker()?.postMessage({ type: "GET_STATUS" });
    if (navigator.onLine !== false) requestOfflineSync(false);
  });

  window.addEventListener("online", () => {
    renderOfflineStatus();
    if (offlineStatusState && offlineStatusState.state !== "ready") {
      requestOfflineSync(false);
    }
  });
  window.addEventListener("offline", () => {
    renderOfflineStatus();
  });

  let autoSyncScheduled = false;
  const scheduleInitialSync = () => {
    if (autoSyncScheduled) return;
    autoSyncScheduled = true;
    const run = () => {
      if (navigator.onLine === false) return;
      if (offlineStatusState?.state === "ready") return;
      requestOfflineSync(false);
    };
    if (document.readyState === "complete") {
      setTimeout(run, 800);
    } else {
      window.addEventListener("load", () => setTimeout(run, 800), {
        once: true,
      });
    }
  };

  navigator.serviceWorker
    .register("./sw.js", { scope: "./", updateViaCache: "none" })
    .then(async (registration) => {
      swRegistration = registration;
      const readyReg = await navigator.serviceWorker.ready;
      swRegistration = readyReg;
      readyReg.active?.postMessage({ type: "GET_STATUS" });
      scheduleInitialSync();
    })
    .catch((error) => {
      console.warn("Could not register service worker", error);
      setOfflineUI("unavailable", "Скачайте файл текста для работы офлайн");
    });
}

setupOfflineMode();

if (new URLSearchParams(location.search).get("notes") === "1") {
  openNotes();
}
