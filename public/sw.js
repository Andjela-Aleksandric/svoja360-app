const VERSION = "v5-workouts";
const STATIC_CACHE = `na-static-${VERSION}`;
const WORKOUT_CACHE = `na-workouts-${VERSION}`;
const OFFLINE_URL = "/offline";
const WORKOUTS = "/klijent/treninzi";
const OWNER_KEY = new URL("/.offline-workout-owner", self.location.origin).href;
const PRECACHE = [OFFLINE_URL, "/icons/icon-192.png", "/brand/logo-180.png", "/manifest.webmanifest"];

let generation = 0;
let preparing;

function isWorkout(url) {
  if (url.origin !== self.location.origin) return false;
  if (url.pathname === WORKOUTS) return !url.search || /^\?nedelja=\d+$/.test(url.search);
  return !url.search && /^\/klijent\/treninzi\/[0-9a-f-]{36}$/i.test(url.pathname);
}

function isBuildAsset(url) {
  return url.origin === self.location.origin && url.pathname.startsWith("/_next/static/");
}

self.addEventListener("install", (event) => {
  event.waitUntil(caches.open(STATIC_CACHE).then((cache) => cache.addAll(PRECACHE)).then(() => self.skipWaiting()));
});

self.addEventListener("activate", (event) => {
  event.waitUntil((async () => {
    for (const name of await caches.keys()) {
      if (name.startsWith("na-") && name !== STATIC_CACHE && name !== WORKOUT_CACHE) await caches.delete(name);
    }
    await self.clients.claim();
  })());
});

async function clearWorkouts() {
  generation++;
  preparing = undefined;
  await caches.delete(WORKOUT_CACHE);
}

async function fetchPlan(owner) {
  const response = await fetch(`${WORKOUTS}/priprema`, { cache: "no-store", redirect: "error" });
  if (!response.ok) throw new Error("Workout plan is unavailable");
  const manifest = await response.json();
  if (manifest.owner !== owner) throw new Error("Workout plan owner changed");
  return manifest.paths;
}

async function cacheAsset(url) {
  const cache = await caches.open(STATIC_CACHE);
  const cached = await cache.match(url);
  if (cached) return cached;
  const response = await fetch(url);
  if (!response.ok || response.redirected) throw new Error("Build asset is unavailable");
  await cache.put(url, response.clone());
  return response;
}

async function prepareWorkouts(owner) {
  const requestGeneration = generation;
  const paths = await fetchPlan(owner);
  if (generation !== requestGeneration) return;

  let cache = await caches.open(WORKOUT_CACHE);
  const savedOwner = await (await cache.match(OWNER_KEY))?.text();
  if (generation !== requestGeneration) return;
  if (savedOwner !== owner) {
    await caches.delete(WORKOUT_CACHE);
    if (generation !== requestGeneration) return;
    cache = await caches.open(WORKOUT_CACHE);
  }

  const urls = paths.map((path) => new URL(path, self.location.origin)).filter(isWorkout);
  const keep = new Set(urls.map((url) => url.href));

  for (const url of urls) {
    if (generation !== requestGeneration) return;
    const response = await fetch(url, { cache: "no-store", redirect: "error", headers: { "X-Prepare-Workout": "1" } });
    if (!response.ok || response.headers.get("X-Workout-Owner") !== owner
      || !response.headers.get("content-type")?.startsWith("text/html")) {
      throw new Error("Workout page is unavailable");
    }
    const html = await response.clone().text();
    const assets = new Set(
      [...html.matchAll(/(?:src|href)="([^"]+)"/g)]
        .map((match) => new URL(match[1].replaceAll("&amp;", "&"), url))
        .filter(isBuildAsset)
        .map((asset) => asset.href),
    );
    await Promise.all([...assets].map(cacheAsset));
    if (generation !== requestGeneration) return;
    await cache.put(url, response);
  }

  // Recheck the active session before making a newly prepared plan available offline.
  await fetchPlan(owner);
  if (generation !== requestGeneration) return;
  await cache.put(OWNER_KEY, new Response(owner));
  for (const request of await cache.keys()) {
    if (request.url !== OWNER_KEY && !keep.has(request.url)) await cache.delete(request);
  }
}

self.addEventListener("message", (event) => {
  if (event.data?.type === "CLEAR_USER_CACHE") {
    event.waitUntil(clearWorkouts());
  }
  if (event.data?.type === "PREPARE_WORKOUTS" && typeof event.data.owner === "string") {
    const { owner } = event.data;
    if (preparing?.owner === owner) {
      event.waitUntil(preparing.promise);
      return;
    }
    if (preparing) generation++;
    const promise = prepareWorkouts(owner).catch(() => {}).finally(() => {
      if (preparing?.promise === promise) preparing = undefined;
    });
    preparing = { owner, promise };
    event.waitUntil(promise);
  }
});

async function offlineNavigation(url) {
  const cache = await caches.open(WORKOUT_CACHE);
  if (await cache.match(OWNER_KEY)) {
    if (isWorkout(url)) {
      const response = await cache.match(url);
      if (response) return response;
    }
    if (["/", "/klijent", "/klijent/", WORKOUTS].includes(url.pathname)
      && await cache.match(new URL(WORKOUTS, self.location.origin))) {
      return Response.redirect(new URL(WORKOUTS, self.location.origin), 302);
    }
  }
  return (await caches.match(OFFLINE_URL, { cacheName: STATIC_CACHE })) || Response.error();
}

self.addEventListener("fetch", (event) => {
  const request = event.request;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  if (request.method === "POST" && ["/auth/odjava", "/auth/confirm"].includes(url.pathname)) {
    event.respondWith(clearWorkouts().then(() => fetch(request)));
    return;
  }
  if (request.method !== "GET") return;

  if (isBuildAsset(url)) {
    event.respondWith(cacheAsset(request.url).catch(() => Response.error()));
    return;
  }
  if (request.mode === "navigate") {
    if (url.pathname === "/auth/callback") {
      event.respondWith(clearWorkouts().then(() => fetch(request)));
      return;
    }
    event.respondWith(fetch(request).then(async (response) => {
      if (["/prijava", "/potvrdi-prijavu", "/uslovi", "/bez-pristupa", "/trener"].includes(new URL(response.url || url).pathname)) {
        await clearWorkouts();
      }
      return response;
    }).catch(() => offlineNavigation(url)));
  }
});
