/**
 * Service Worker для офлайн-работы «Волшебного путешествия».
 *
 * Сначала в событии `install` гарантированно сохраняются оболочка сайта,
 * данные слайдов и текст выступления (CORE_ASSETS — около 300 КиБ).
 * Затем по команде страницы или в фоне докачиваются изображения, глобус
 * и озвучка (MEDIA_ASSETS — около 14 МиБ).
 */

const CACHE_VERSION = "1.1.12";
const CACHE_PREFIX = "newyeartradition-";
const CACHE_NAME = `${CACHE_PREFIX}v${CACHE_VERSION}`;

const CORE_ASSETS = [
  "./",
  "./index.html",
  "./quest.html",
  "./tekst-vystupleniya.html",
  "./manifest.webmanifest",
  "./styles.css",
  "./app.js",
  "./deck-data.js",
  "./speaker-notes.js",
  "./icons/apple-touch-icon.png",
  "./icons/icon-192.png",
  "./icons/icon-512.png",
  "./images/naash-logo.png",
  "./images/presentation-qr.png",
];

const MEDIA_ASSETS = [
  "./globe.js",
  "./vendor/THREE-LICENSE.txt",
  "./vendor/three.core.js",
  "./vendor/three.module.js",
  "./images/buryat-sagaan-ubgen-storybook.jpg",
  "./images/city-cheboksary-bay-storybook.jpg",
  "./images/city-mercury-tower-storybook.jpg",
  "./images/city-moscow-city-panorama-storybook.jpg",
  "./images/city-moscow-red-square-storybook.jpg",
  "./images/city-nizhny-kremlin-storybook.jpg",
  "./images/city-petersburg-palace-square-storybook.jpg",
  "./images/cover-ded-moroz-proportioned.jpg",
  "./images/earth-blue-marble.jpg",
  "./images/globe-kazan-storybook.jpg",
  "./images/globe-moscow-storybook.jpg",
  "./images/globe-nizhny-storybook.jpg",
  "./images/globe-novosibirsk-storybook.jpg",
  "./images/globe-petersburg-storybook.jpg",
  "./images/globe-ulan-ude-storybook.jpg",
  "./images/globe-vladivostok-storybook.jpg",
  "./images/globe-yakutsk-storybook.jpg",
  "./images/journey-finale-storybook.jpg",
  "./images/lunar-altai-storybook.jpg",
  "./images/lunar-buryatia-storybook.jpg",
  "./images/lunar-kalmykia-storybook.jpg",
  "./images/lunar-tuva-storybook.jpg",
  "./images/newyear-family-storybook.jpg",
  "./images/old-new-year-calendar-storybook.jpg",
  "./images/sagaan-table-storybook.jpg",
  "./images/tatarstan-kysh-babai-storybook.jpg",
  "./images/tol-babai-storybook-v2.jpg",
  "./images/volga-chuvashia-storybook.jpg",
  "./images/volga-mari-el-storybook.jpg",
  "./images/volga-mordovia-storybook.jpg",
  "./images/ysyakh-summer-storybook.jpg",
  "./audio/city-01-moscow-red-square.mp3",
  "./audio/city-02-moscow-city-panorama.mp3",
  "./audio/city-03-mercury-tower.mp3",
  "./audio/city-04-nizhny-novgorod.mp3",
  "./audio/city-05-petersburg.mp3",
  "./audio/city-06-cheboksary.mp3",
  "./audio/narration-01.mp3",
  "./audio/narration-02.mp3",
  "./audio/narration-03.mp3",
  "./audio/narration-04.mp3",
  "./audio/narration-05.mp3",
  "./audio/narration-06.mp3",
  "./audio/narration-07.mp3",
  "./audio/narration-08.mp3",
  "./audio/narration-09.mp3",
  "./audio/narration-10.mp3",
  "./audio/narration-11.mp3",
  "./audio/narration-12.mp3",
  "./audio/narration-13.mp3",
  "./audio/volga-chuvashia.mp3",
  "./audio/volga-mari-el.mp3",
  "./audio/volga-mordovia.mp3",
];

const ALL_ASSETS = [...CORE_ASSETS, ...MEDIA_ASSETS];
const MEDIA_CONCURRENCY = 4;
let mediaSyncPromise = null;

function resolveCanonical(assetPath) {
  return new URL(assetPath, self.registration.scope).href;
}

function canonicalKeyForUrl(url) {
  return `${url.origin}${url.pathname}`;
}

async function cacheAsset(cache, assetPath, { reload = false } = {}) {
  const canonicalUrl = resolveCanonical(assetPath);
  const request = new Request(canonicalUrl, {
    cache: reload ? "reload" : "default",
    credentials: "same-origin",
  });
  const response = await fetch(request);
  if (!response.ok || response.status !== 200) {
    throw new Error(`HTTP ${response.status} for ${assetPath}`);
  }
  await cache.put(canonicalUrl, response);
}

async function cacheCoreAssets() {
  const cache = await caches.open(CACHE_NAME);
  await Promise.all(
    CORE_ASSETS.map((assetPath) =>
      cacheAsset(cache, assetPath, { reload: true }),
    ),
  );
}

async function getOfflineStatus() {
  const cache = await caches.open(CACHE_NAME);
  let coreCached = 0;
  for (const assetPath of CORE_ASSETS) {
    if (await cache.match(resolveCanonical(assetPath))) coreCached += 1;
  }
  let cached = coreCached;
  for (const assetPath of MEDIA_ASSETS) {
    if (await cache.match(resolveCanonical(assetPath))) cached += 1;
  }
  const total = ALL_ASSETS.length;
  return {
    type: "OFFLINE_STATUS",
    version: CACHE_VERSION,
    coreReady: coreCached === CORE_ASSETS.length,
    cached,
    total,
    failed: 0,
    state:
      cached === total ? "ready" : mediaSyncPromise ? "syncing" : "partial",
  };
}

async function broadcast(message) {
  const clients = await self.clients.matchAll({
    type: "window",
    includeUncontrolled: true,
  });
  for (const client of clients) client.postMessage(message);
}

async function syncAllAssets({ retry = false } = {}) {
  if (mediaSyncPromise) return mediaSyncPromise;
  mediaSyncPromise = (async () => {
    const cache = await caches.open(CACHE_NAME);
    const total = ALL_ASSETS.length;
    const missing = [];
    let cached = 0;
    let coreCached = 0;

    for (const assetPath of CORE_ASSETS) {
      if (await cache.match(resolveCanonical(assetPath))) {
        cached += 1;
        coreCached += 1;
      } else {
        missing.push(assetPath);
      }
    }
    for (const assetPath of MEDIA_ASSETS) {
      if (await cache.match(resolveCanonical(assetPath))) cached += 1;
      else missing.push(assetPath);
    }

    if (!missing.length) {
      const status = {
        type: "OFFLINE_STATUS",
        version: CACHE_VERSION,
        coreReady: true,
        cached: total,
        total,
        failed: 0,
        state: "ready",
      };
      await broadcast(status);
      return status;
    }

    let failed = 0;
    let cursor = 0;
    await broadcast({
      type: "OFFLINE_STATUS",
      version: CACHE_VERSION,
      coreReady: coreCached === CORE_ASSETS.length,
      cached,
      total,
      failed: 0,
      state: "syncing",
    });

    const coreSet = new Set(CORE_ASSETS);
    async function worker() {
      while (cursor < missing.length) {
        const assetPath = missing[cursor];
        cursor += 1;
        try {
          await cacheAsset(cache, assetPath, { reload: retry });
          cached += 1;
          if (coreSet.has(assetPath)) coreCached += 1;
        } catch (error) {
          failed += 1;
        }
        if (cached % 4 === 0 || cached + failed === total) {
          await broadcast({
            type: "OFFLINE_STATUS",
            version: CACHE_VERSION,
            coreReady: coreCached === CORE_ASSETS.length,
            cached,
            total,
            failed,
            state: "syncing",
          });
        }
      }
    }

    const workers = Array.from(
      { length: Math.min(MEDIA_CONCURRENCY, missing.length) },
      () => worker(),
    );
    await Promise.all(workers);

    const status = {
      type: "OFFLINE_STATUS",
      version: CACHE_VERSION,
      coreReady: coreCached === CORE_ASSETS.length,
      cached,
      total,
      failed,
      state: cached === total ? "ready" : "partial",
    };
    await broadcast(status);
    return status;
  })().finally(() => {
    mediaSyncPromise = null;
  });
  return mediaSyncPromise;
}

/**
 * Safari на iPhone отправляет HTTP Range-запросы при воспроизведении MP3.
 * Отдаём корректный ответ 206 Partial Content из кэша, иначе звук не играет.
 */
async function handleRangeRequest(request, cachedResponse) {
  const rangeHeader = request.headers.get("range");
  const match = /bytes=(\d*)-(\d*)/.exec(rangeHeader || "");
  if (!match) return cachedResponse;

  const buffer = await cachedResponse.arrayBuffer();
  const total = buffer.byteLength;
  let start = match[1] === "" ? 0 : Number.parseInt(match[1], 10);
  let end = match[2] === "" ? total - 1 : Number.parseInt(match[2], 10);
  if (match[1] === "" && match[2] !== "") {
    start = Math.max(0, total - Number.parseInt(match[2], 10));
    end = total - 1;
  }
  if (
    !Number.isFinite(start) ||
    !Number.isFinite(end) ||
    start > end ||
    start >= total
  ) {
    return new Response(null, {
      status: 416,
      headers: { "Content-Range": `bytes */${total}` },
    });
  }
  end = Math.min(end, total - 1);
  const sliced = buffer.slice(start, end + 1);
  return new Response(sliced, {
    status: 206,
    statusText: "Partial Content",
    headers: {
      "Content-Type":
        cachedResponse.headers.get("Content-Type") || "audio/mpeg",
      "Accept-Ranges": "bytes",
      "Content-Range": `bytes ${start}-${end}/${total}`,
      "Content-Length": String(sliced.byteLength),
    },
  });
}

self.addEventListener("install", (event) => {
  event.waitUntil(cacheCoreAssets().then(() => self.skipWaiting()));
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      const names = await caches.keys();
      await Promise.all(
        names
          .filter(
            (name) => name.startsWith(CACHE_PREFIX) && name !== CACHE_NAME,
          )
          .map((name) => caches.delete(name)),
      );
      await self.clients.claim();
      await broadcast(await getOfflineStatus());
    })(),
  );
});

self.addEventListener("message", (event) => {
  const data = event.data;
  if (!data || typeof data !== "object") return;
  if (data.type === "GET_STATUS") {
    event.waitUntil(
      getOfflineStatus().then((status) => {
        if (event.source && "postMessage" in event.source) {
          event.source.postMessage(status);
        }
      }),
    );
  } else if (data.type === "CACHE_ALL") {
    event.waitUntil(syncAllAssets({ retry: Boolean(data.retry) }));
  }
});

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET") return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;
  if (!url.href.startsWith(self.registration.scope)) return;

  const swUrl = new URL("./sw.js", self.registration.scope);
  if (url.pathname === swUrl.pathname) return;

  if (request.mode === "navigate") {
    event.respondWith(
      (async () => {
        const cache = await caches.open(CACHE_NAME);
        const speechUrl = resolveCanonical("./tekst-vystupleniya.html");
        const targetUrl = url.pathname.endsWith("/tekst-vystupleniya.html")
          ? speechUrl
          : resolveCanonical("./quest.html");
        const cached = await cache.match(targetUrl, { ignoreSearch: true });
        if (cached) return cached;
        try {
          const response = await fetch(request);
          if (response.ok && response.status === 200) {
            await cache.put(canonicalKeyForUrl(url), response.clone());
          }
          return response;
        } catch (error) {
          const fallback = await cache.match(resolveCanonical("./quest.html"), {
            ignoreSearch: true,
          });
          if (fallback) return fallback;
          const speechFallback = await cache.match(speechUrl, {
            ignoreSearch: true,
          });
          if (speechFallback) return speechFallback;
          return Response.error();
        }
      })(),
    );
    return;
  }

  const canonicalUrl = canonicalKeyForUrl(url);
  event.respondWith(
    (async () => {
      const cache = await caches.open(CACHE_NAME);
      const cached = await cache.match(canonicalUrl, { ignoreSearch: true });
      if (cached) {
        if (request.headers.has("range")) {
          return handleRangeRequest(request, cached);
        }
        return cached;
      }

      if (request.headers.has("range")) {
        // Не кэшируем 206 Partial Content: Cache.put() отклоняет частичные ответы.
        return fetch(request);
      }

      const response = await fetch(request);
      if (response.ok && response.status === 200 && response.type === "basic") {
        await cache.put(canonicalUrl, response.clone());
      }
      return response;
    })(),
  );
});
