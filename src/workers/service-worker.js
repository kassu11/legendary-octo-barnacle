// Built by vite-plugins/service-worker.js, which adds the details of the build to the start of the file
const { base, version, files, indexHtml } = self.__OFFLINE_BUILD__;

const CACHE_PREFIX = `LOB-build:${base}:`;
const CACHE_NAME = CACHE_PREFIX + version;
const NAVIGATION_TIMEOUT = 4_000;

const isHashedFile = path => path.startsWith(base + "assets/");

self.addEventListener("install", e => {
  self.skipWaiting();
  e.waitUntil(cacheBuild());
});

self.addEventListener("activate", e => {
  e.waitUntil(Promise.all([deleteOldBuilds(), self.clients.claim()]));
});

self.addEventListener("fetch", e => {
  const { request } = e;
  const { origin, pathname } = new URL(request.url);
  if (request.method !== "GET" || origin !== location.origin) return;

  if (files.includes(pathname) || isHashedFile(pathname)) e.respondWith(cachedFile(request));
  // Previews have their own service workers
  else if (request.mode === "navigate" && !pathname.startsWith(base + "branches")) e.respondWith(indexPage());
});

async function cacheBuild() {
  const cache = await caches.open(CACHE_NAME);
  try {
    await Promise.all(files.map(async path => {
      const unchangedFile = isHashedFile(path) && await caches.match(path, { ignoreVary: true });
      const response = unchangedFile || await fetch(path, { cache: "no-cache" });
      if (!response.ok) throw new Error(`Caching ${path} failed with status ${response.status}`);
      await cache.put(path, response);
    }));
  } catch (error) {
    await caches.delete(CACHE_NAME);
    throw error;
  }
}

// Tabs that were opened before the update can still load the workers of the previous build, which the server no longer has
async function deleteOldBuilds() {
  const builds = (await caches.keys()).filter(name => name.startsWith(CACHE_PREFIX));
  await Promise.all(builds.slice(0, -2).map(name => caches.delete(name)));
}

async function cachedFile(request) {
  const cache = await caches.open(CACHE_NAME);
  return await cache.match(request, { ignoreVary: true })
    ?? await caches.match(request, { ignoreVary: true })
    ?? fetch(request);
}

// Every page of the app is the same index.html, so the newest one is used when online and the cached build otherwise
async function indexPage() {
  try {
    const response = await fetch(base, { cache: "no-cache", signal: AbortSignal.timeout(NAVIGATION_TIMEOUT) });
    if (response.status < 500) return new Response(await response.arrayBuffer(), response);
  } catch {
    // Offline or too slow
  }
  return new Response(indexHtml, { headers: { "Content-Type": "text/html; charset=utf-8" } });
}
