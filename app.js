import {
  cityFrames,
  globeDetails,
  globePointKeys,
  mapLocations,
} from "./deck-data.js?v=globe-gallery-audit-3";

const slides = [...document.querySelectorAll(".slide")],
  dots = document.getElementById("dots"),
  progress = document.getElementById("progress"),
  slideTools = document.getElementById("slideTools"),
  slideActionsDivider = document.getElementById("slideActionsDivider");
let current = 0;
const slideActionButtons = new Map();
let activeSlideActions = [];
let globeModulePromise = null;
const globeInstances = new Map();

function isGlobeVisible(name) {
  return name === "main"
    ? current === 1
    : document.getElementById("regionMapModal")?.classList.contains("open");
}

async function ensureGlobe(name) {
  try {
    globeModulePromise ??= import("./globe.js?v=globe-gallery-audit-3").catch(
      (error) => {
        globeModulePromise = null;
        throw error;
      },
    );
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
}
function updateSlideActions() {
  activeSlideActions.forEach(({ button, placeholder }) => {
    const parent = placeholder.parentElement;
    placeholder.replaceWith(button);
    if (parent?.classList.contains("lunar-actions")) parent.hidden = false;
  });
  activeSlideActions = [];

  const buttons = slideActionButtons.get(slides[current]) || [];
  buttons.forEach((button) => {
    const parent = button.parentElement;
    const placeholder = document.createComment("slide action placeholder");
    button.parentNode.insertBefore(placeholder, button);
    if (parent?.classList.contains("lunar-actions")) parent.hidden = true;
    slideTools.append(button);
    activeSlideActions.push({ button, placeholder });
  });

  const hasActions = activeSlideActions.length > 0;
  slideTools.hidden = !hasActions;
  slideActionsDivider.hidden = !hasActions;
}

function setVoiceButton(button, playing) {
  if (!button) return;
  button.classList.toggle("playing", playing);
  button.setAttribute("aria-pressed", String(playing));
  button.setAttribute(
    "aria-label",
    playing ? "Остановить озвучку" : "Прослушать озвучку",
  );
  button.title = playing ? "Остановить озвучку" : "Прослушать озвучку";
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
  playAudioFile(n, `audio/narration-${String(n).padStart(2, "0")}.mp3`, button);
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
  [...dots.children].forEach((dot, index) => {
    dot.classList.toggle("active", index === current);
    dot.setAttribute("aria-current", index === current ? "step" : "false");
  });
  [...progress.children].forEach((segment, index) => {
    segment.classList.toggle("done", index < current);
    segment.classList.toggle("now", index === current);
    if (index === current) segment.setAttribute("aria-current", "step");
    else segment.removeAttribute("aria-current");
  });
  updateNavigation();
  updateSlideActions();
  document.getElementById("deck").scrollTo({ top: 0, behavior: "smooth" });
  setGlobeActive("main", current === 1);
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
slides.forEach((slide) => {
  const actions = [
    ...slide.querySelectorAll(".region-map-trigger, .voice-button"),
  ];
  actions.forEach((button) => {
    if (button.matches(".region-map-trigger")) {
      button.setAttribute(
        "aria-label",
        button.getAttribute("aria-label")?.replace("на карте", "на глобусе") ||
          "Открыть глобус",
      );
    }
  });
  slideActionButtons.set(slide, actions);
});
slides.forEach((slide, index) => {
  const dot = document.createElement("button");
  dot.className = "dot" + (index === 0 ? " active" : "");
  dot.title = slide.dataset.title;
  dot.setAttribute("aria-label", `Слайд ${index + 1}: ${slide.dataset.title}`);
  dot.setAttribute("aria-current", index === 0 ? "step" : "false");
  dot.dataset.slideIndex = String(index);
  dots.append(dot);

  const segment = document.createElement("button");
  segment.type = "button";
  segment.className = "progress-segment" + (index === 0 ? " now" : "");
  segment.dataset.title = slide.dataset.title;
  segment.dataset.slideIndex = String(index);
  segment.setAttribute(
    "aria-label",
    `Слайд ${index + 1}: ${slide.dataset.title}`,
  );
  if (index === 0) segment.setAttribute("aria-current", "step");
  segment.innerHTML = '<i aria-hidden="true"></i>';
  progress.append(segment);
});
updateNavigation();
updateSlideActions();
document.getElementById("globePointCount").textContent = globePointKeys.length;
let mapReturnFocus = null,
  selectedPlaceKey = "kalmykia";
let globePointReturnFocus = null;
let globePointSource = null;
let activeGlobeGallery = [];
let activeGlobeGalleryIndex = 0;
function openRegionMap(key) {
  const place = mapLocations[key];
  if (!place) return;
  selectedPlaceKey = key;
  mapReturnFocus = document.activeElement;
  document.getElementById("regionMapTitle").textContent = place.label;
  document.getElementById("regionMapNote").textContent =
    place.note + " · метка приблизительная";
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
function renderGlobePointThumbnails() {
  const gallery = document.getElementById("globePointThumbnails");
  gallery.replaceChildren();
  gallery.hidden = activeGlobeGallery.length < 2;
  if (gallery.hidden) return;

  activeGlobeGallery.forEach((frame, index) => {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "globe-gallery-thumb";
    button.dataset.action = "select-globe-image";
    button.dataset.index = String(index);
    button.setAttribute(
      "aria-pressed",
      String(index === activeGlobeGalleryIndex),
    );
    button.setAttribute(
      "aria-label",
      `Показать иллюстрацию ${index + 1}: ${frame.caption || frame.alt}`,
    );
    button.title = frame.caption || frame.alt;

    const thumbnail = document.createElement("img");
    thumbnail.src = frame.src;
    thumbnail.alt = "";
    thumbnail.loading = "lazy";
    thumbnail.decoding = "async";
    button.append(thumbnail);
    gallery.append(button);
  });
}

function renderGlobePointImage() {
  const frame = activeGlobeGallery[activeGlobeGalleryIndex];
  if (!frame) return;
  const image = document.getElementById("globePointImage");
  image.decoding = "async";
  image.loading = "eager";
  image.src = frame.src;
  image.alt = frame.alt;
  const caption = document.getElementById("globePointImageCaption");
  caption.textContent = frame.caption || "";
  caption.hidden = !frame.caption;
  document
    .querySelectorAll("#globePointThumbnails .globe-gallery-thumb")
    .forEach((button, index) => {
      button.setAttribute(
        "aria-pressed",
        String(index === activeGlobeGalleryIndex),
      );
      button.classList.toggle("active", index === activeGlobeGalleryIndex);
    });
}

function selectGlobeImage(index) {
  if (
    !Number.isInteger(index) ||
    index < 0 ||
    index >= activeGlobeGallery.length
  )
    return;
  activeGlobeGalleryIndex = index;
  renderGlobePointImage();
}

function stepGlobeImage(delta) {
  if (activeGlobeGallery.length < 2) return;
  activeGlobeGalleryIndex =
    (activeGlobeGalleryIndex + delta + activeGlobeGallery.length) %
    activeGlobeGallery.length;
  renderGlobePointImage();
}

function openGlobePoint(key, trigger = null) {
  const place = mapLocations[key];
  const detail = globeDetails[key];
  if (!place || !detail) return;

  const modal = document.getElementById("globePointModal");
  globePointReturnFocus = trigger || document.activeElement;
  document.getElementById("globePointLocation").textContent = place.label;
  document.getElementById("globePointTitle").textContent = detail.title;
  document.getElementById("globePointStory").textContent = detail.story;
  document.getElementById("globePointWow").textContent = detail.wow;

  activeGlobeGallery = detail.gallery?.length
    ? detail.gallery
    : [
        {
          src: detail.image || place.image || "",
          alt: detail.alt || place.alt || detail.title,
          caption: "",
        },
      ];
  activeGlobeGalleryIndex = 0;
  renderGlobePointThumbnails();
  renderGlobePointImage();

  const mapModal = document.getElementById("regionMapModal");
  globePointSource = mapModal.classList.contains("open")
    ? "modal"
    : current === 1
      ? "main"
      : null;
  if (globePointSource) setGlobeActive(globePointSource, false);

  modal.hidden = false;
  modal.classList.add("open");
  document.getElementById("closeGlobePoint").focus();
}

function closeGlobePoint({ restoreFocus = true } = {}) {
  const modal = document.getElementById("globePointModal");
  modal.classList.remove("open");
  modal.hidden = true;

  if (globePointSource === "main") setGlobeActive("main", current === 1);
  if (globePointSource === "modal")
    setGlobeActive(
      "modal",
      document.getElementById("regionMapModal").classList.contains("open"),
    );
  globePointSource = null;

  if (restoreFocus && globePointReturnFocus?.isConnected)
    globePointReturnFocus.focus();
  globePointReturnFocus = null;
}

function openSelectedRegionMap() {
  const active = document.querySelector("#regionList .region-button.active");
  openRegionMap(active?.dataset.region || "kalmykia");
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
    image.width = 941;
    image.height = 1672;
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
  document.getElementById("volgaCaption").textContent = button.dataset.caption;
  if (resumeVolgaNarration)
    playVolgaNarration(slideTools.querySelector(".voice-button"));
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
  document.getElementById("regionCaption").textContent = button.dataset.name;
  selectedPlaceKey = button.dataset.region;
  const mapButton = document.getElementById("mapSelectedRegion");
  mapButton.setAttribute(
    "aria-label",
    `Показать ${mapLocations[selectedPlaceKey]?.label || "выбранный регион"} на глобусе`,
  );
}
function openImageViewer(imgId, captionId) {
  const img = document.getElementById(imgId);
  const viewerImage = document.getElementById("viewerImage");
  viewerImage.decoding = "async";
  viewerImage.src = img.src;
  viewerImage.alt = img.alt;
  document.getElementById("viewerCaption").textContent =
    document.getElementById(captionId).textContent;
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
document.getElementById("regionMapModal").addEventListener("click", (event) => {
  if (event.target.id === "regionMapModal") closeRegionMap();
});
const globePointModal = document.getElementById("globePointModal");
globePointModal.addEventListener("click", (event) => {
  if (event.target === globePointModal) closeGlobePoint();
});
let globePointTouchStartX = null;
globePointModal.querySelector(".globe-point-art").addEventListener(
  "touchstart",
  (event) => {
    globePointTouchStartX = event.changedTouches[0].clientX;
  },
  { passive: true },
);
globePointModal.querySelector(".globe-point-art").addEventListener(
  "touchend",
  (event) => {
    if (globePointTouchStartX === null) return;
    const delta = event.changedTouches[0].clientX - globePointTouchStartX;
    globePointTouchStartX = null;
    if (Math.abs(delta) < 55) return;
    stepGlobeImage(delta < 0 ? 1 : -1);
  },
  { passive: true },
);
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
window.openGlobePoint = openGlobePoint;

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
    case "play-narration":
      playNarration(Number(trigger.dataset.audioId), trigger);
      break;
    case "open-region-map":
      openRegionMap(trigger.dataset.regionKey);
      break;
    case "play-volga-narration":
      playVolgaNarration(trigger);
      break;
    case "open-selected-region-map":
      openSelectedRegionMap();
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
    case "close-globe-point":
      closeGlobePoint();
      break;
    case "select-globe-image":
      selectGlobeImage(Number(trigger.dataset.index));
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
  const globePointModal = document.getElementById("globePointModal");
  if (globePointModal.classList.contains("open")) {
    if (e.key === "Escape") closeGlobePoint();
    else if (e.key === "ArrowRight") {
      e.preventDefault();
      stepGlobeImage(1);
    } else if (e.key === "ArrowLeft") {
      e.preventDefault();
      stepGlobeImage(-1);
    } else if (e.key === "Tab") trapModalFocus(globePointModal, e);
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
  else if (e.key === "Escape" && document.fullscreenElement)
    document.exitFullscreen?.();
});
