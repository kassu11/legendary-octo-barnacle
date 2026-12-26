self.__OFFLINE_BUILD__ = {"base":"/legendary-octo-barnacle/branches/improve-drag-hovering/","version":"bf5b7401efe0","files":["/legendary-octo-barnacle/branches/improve-drag-hovering/assets/compare-media-list-CcOzvotK.js","/legendary-octo-barnacle/branches/improve-drag-hovering/assets/index-D1Wazuj8.js","/legendary-octo-barnacle/branches/improve-drag-hovering/assets/index-dLSmzTdS.css","/legendary-octo-barnacle/branches/improve-drag-hovering/assets/noto-sans-cyrillic-ext-wght-italic-BEUtylq8.woff2","/legendary-octo-barnacle/branches/improve-drag-hovering/assets/noto-sans-cyrillic-ext-wght-normal-DSNfmdVt.woff2","/legendary-octo-barnacle/branches/improve-drag-hovering/assets/noto-sans-cyrillic-wght-italic-DUY4X2Kc.woff2","/legendary-octo-barnacle/branches/improve-drag-hovering/assets/noto-sans-cyrillic-wght-normal-B2hlT84T.woff2","/legendary-octo-barnacle/branches/improve-drag-hovering/assets/noto-sans-greek-ext-wght-italic-CTqACPO-.woff2","/legendary-octo-barnacle/branches/improve-drag-hovering/assets/noto-sans-greek-ext-wght-normal-12T8GTDR.woff2","/legendary-octo-barnacle/branches/improve-drag-hovering/assets/noto-sans-greek-wght-italic-BmnDwaTw.woff2","/legendary-octo-barnacle/branches/improve-drag-hovering/assets/noto-sans-greek-wght-normal-Ymb6dZNd.woff2","/legendary-octo-barnacle/branches/improve-drag-hovering/assets/noto-sans-latin-ext-wght-italic-mMxaVeWH.woff2","/legendary-octo-barnacle/branches/improve-drag-hovering/assets/noto-sans-latin-ext-wght-normal-W1qJv59z.woff2","/legendary-octo-barnacle/branches/improve-drag-hovering/assets/noto-sans-latin-wght-italic-BrPwkqMp.woff2","/legendary-octo-barnacle/branches/improve-drag-hovering/assets/noto-sans-latin-wght-normal-BYSzYMf3.woff2","/legendary-octo-barnacle/branches/improve-drag-hovering/assets/noto-sans-vietnamese-wght-italic-DqZhVOm6.woff2","/legendary-octo-barnacle/branches/improve-drag-hovering/assets/noto-sans-vietnamese-wght-normal-DLTJy58D.woff2","/legendary-octo-barnacle/branches/improve-drag-hovering/assets/user-media-list-BdlgtAMf.js","/legendary-octo-barnacle/branches/improve-drag-hovering/assets/user-media-relations-XC3Wlnsh.js","/legendary-octo-barnacle/branches/improve-drag-hovering/assets/user-media-stat-groups-srVMb3EH.js","/legendary-octo-barnacle/branches/improve-drag-hovering/assets/user-media-stats-BbtaNaGk.js","/legendary-octo-barnacle/branches/improve-drag-hovering/favicon-192x192.png","/legendary-octo-barnacle/branches/improve-drag-hovering/favicon-512x512.png","/legendary-octo-barnacle/branches/improve-drag-hovering/manifest.json","/legendary-octo-barnacle/branches/improve-drag-hovering/vite.svg"],"indexHtml":"<!doctype html>\n<html lang=\"en\">\n  <head>\n    <meta charset=\"UTF-8\" />\n    <link rel=\"icon\" type=\"image/svg+xml\" href=\"/legendary-octo-barnacle/branches/improve-drag-hovering/vite.svg\" />\n    <link rel=\"manifest\" href=\"/legendary-octo-barnacle/branches/improve-drag-hovering/manifest.json\" />\n    <meta name=\"theme-color\" content=\"#000000\">\n    <meta name=\"viewport\" content=\"width=device-width, initial-scale=1.0, interactive-widget=resizes-content\" />\n    <title>LOB</title>\n    <script type=\"text/javascript\">\n      // A manual reload starts a new session, so cached data is fetched again. The 404 redirect hides the reload from the app, so it's marked here\n      if (performance.getEntriesByType(\"navigation\")[0]?.type === \"reload\") {\n        window.sessionStorage.removeItem(\"LOB-session-time\");\n        window.sessionStorage.setItem(\"LOB-reloaded\", \"true\");\n      }\n    </script>\n    <script type=\"text/javascript\">\n      // Single Page Apps for GitHub Pages\n      // MIT License\n      // https://github.com/rafgraph/spa-github-pages\n      // This script checks to see if a redirect is present in the query string,\n      // converts it back into the correct url and adds it to the\n      // browser's history using window.history.replaceState(...),\n      // which won't cause the browser to attempt to load the new url.\n      // When the single page app is loaded further down in this file,\n      // the correct url will be waiting in the browser's history for\n      // the single page app to route accordingly.\n      (l => {\n        const pathSegmentsToKeep = 1;\n        // Remove dev-branch and set the value to localStorage\n        let search = l.search.replace(/dev-branch=([^&]+)&?|&?dev-branch=([^&]+)/g, (match, n, name = n) => {\n          if (name) window.localStorage.LOB_DEV_BRANCH = name\n          return \"\";\n        });\n        if (search === \"?\") search = \"\";\n\n        const sb = window.sessionStorage.LOB_DEV_BRANCH;\n        const lb = window.localStorage.LOB_DEV_BRANCH;\n        delete window.sessionStorage.LOB_DEV_BRANCH;\n        const path = l.pathname.split('/').slice(0, 1 + pathSegmentsToKeep).join('/');\n\n        // If branch was found inside sessionStorage we were redirected to this index page\n        if (sb) {\n          // Redirect cleared localStorage so lets save this branch again\n          window.localStorage.LOB_DEV_BRANCH = sb;\n        }\n        // You landed on index.html file without redirect, but\n        // 1. you are on wrong branch html file\n        // 2. you wanted to go to main, but are on a branch html file\n        else if ((lb && !l.pathname.endsWith(\"/\" + lb + \"/\")) || (!lb && l.pathname.includes(\"/branches/\"))) {\n          if (lb) window.sessionStorage.LOB_DEV_BRANCH = lb;\n\n          // If this redirect forwards you to 404 page the 404 page will clear localStorage and redirect you back to main branch\n          const branch = lb ? \"/branches/\" + lb : \"\";\n          return l.replace(\n            l.protocol + '//' + l.hostname + (l.port ? ':' + l.port : '') +\n            path + branch + '/?/' +\n            l.pathname.slice(1).split('/').slice(pathSegmentsToKeep).join('/').replace(/&/g, '~and~') +\n            (search ? '&' + search.slice(1).replace(/&/g, '~and~') : '') +\n            l.hash\n          );\n        }\n\n        if (search[1] === '/' ) {\n          var decoded = search.slice(1).split('&').map(s => s.replace(/~and~/g, '&')).join('?');\n          window.history.replaceState(null, null, path + decoded + l.hash);\n        }\n      })(window.location)\n\n    </script>\n    <script type=\"module\" crossorigin src=\"/legendary-octo-barnacle/branches/improve-drag-hovering/assets/index-D1Wazuj8.js\"></script>\n    <link rel=\"stylesheet\" crossorigin href=\"/legendary-octo-barnacle/branches/improve-drag-hovering/assets/index-dLSmzTdS.css\">\n  </head>\n  <body>\n    <div id=\"root\"></div>\n  </body>\n</html>\n"};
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
