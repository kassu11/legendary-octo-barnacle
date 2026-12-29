self.__OFFLINE_BUILD__ = {"base":"/legendary-octo-barnacle/branches/tenrai-testing/","version":"f824b46cf1af","files":["/legendary-octo-barnacle/branches/tenrai-testing/assets/compare-media-list-CAQ_B7hM.js","/legendary-octo-barnacle/branches/tenrai-testing/assets/index-BxIYJfnE.js","/legendary-octo-barnacle/branches/tenrai-testing/assets/index-CRK2oORO.css","/legendary-octo-barnacle/branches/tenrai-testing/assets/noto-sans-cyrillic-ext-wght-italic-BEUtylq8.woff2","/legendary-octo-barnacle/branches/tenrai-testing/assets/noto-sans-cyrillic-ext-wght-normal-DSNfmdVt.woff2","/legendary-octo-barnacle/branches/tenrai-testing/assets/noto-sans-cyrillic-wght-italic-DUY4X2Kc.woff2","/legendary-octo-barnacle/branches/tenrai-testing/assets/noto-sans-cyrillic-wght-normal-B2hlT84T.woff2","/legendary-octo-barnacle/branches/tenrai-testing/assets/noto-sans-greek-ext-wght-italic-CTqACPO-.woff2","/legendary-octo-barnacle/branches/tenrai-testing/assets/noto-sans-greek-ext-wght-normal-12T8GTDR.woff2","/legendary-octo-barnacle/branches/tenrai-testing/assets/noto-sans-greek-wght-italic-BmnDwaTw.woff2","/legendary-octo-barnacle/branches/tenrai-testing/assets/noto-sans-greek-wght-normal-Ymb6dZNd.woff2","/legendary-octo-barnacle/branches/tenrai-testing/assets/noto-sans-latin-ext-wght-italic-mMxaVeWH.woff2","/legendary-octo-barnacle/branches/tenrai-testing/assets/noto-sans-latin-ext-wght-normal-W1qJv59z.woff2","/legendary-octo-barnacle/branches/tenrai-testing/assets/noto-sans-latin-wght-italic-BrPwkqMp.woff2","/legendary-octo-barnacle/branches/tenrai-testing/assets/noto-sans-latin-wght-normal-BYSzYMf3.woff2","/legendary-octo-barnacle/branches/tenrai-testing/assets/noto-sans-vietnamese-wght-italic-DqZhVOm6.woff2","/legendary-octo-barnacle/branches/tenrai-testing/assets/noto-sans-vietnamese-wght-normal-DLTJy58D.woff2","/legendary-octo-barnacle/branches/tenrai-testing/assets/user-media-list-BejtYv_2.js","/legendary-octo-barnacle/branches/tenrai-testing/assets/user-media-relations-XC3Wlnsh.js","/legendary-octo-barnacle/branches/tenrai-testing/assets/user-media-stat-groups-CZh7lcw2.js","/legendary-octo-barnacle/branches/tenrai-testing/assets/user-media-stats-D1VbIu3B.js","/legendary-octo-barnacle/branches/tenrai-testing/favicon-192x192.png","/legendary-octo-barnacle/branches/tenrai-testing/favicon-512x512.png","/legendary-octo-barnacle/branches/tenrai-testing/manifest.json","/legendary-octo-barnacle/branches/tenrai-testing/vite.svg"],"indexHtml":"<!doctype html>\r\n<html lang=\"en\">\r\n  <head>\r\n    <meta charset=\"UTF-8\" />\r\n    <link rel=\"icon\" type=\"image/svg+xml\" href=\"/legendary-octo-barnacle/branches/tenrai-testing/vite.svg\" />\r\n    <link rel=\"manifest\" href=\"/legendary-octo-barnacle/branches/tenrai-testing/manifest.json\" />\r\n    <meta name=\"theme-color\" content=\"#000000\">\r\n    <meta name=\"viewport\" content=\"width=device-width, initial-scale=1.0, interactive-widget=resizes-content\" />\r\n    <title>LOB</title>\r\n    <script type=\"text/javascript\">\r\n      // A manual reload starts a new session, so cached data is fetched again. The 404 redirect hides the reload from the app, so it's marked here\r\n      if (performance.getEntriesByType(\"navigation\")[0]?.type === \"reload\") {\r\n        window.sessionStorage.removeItem(\"LOB-session-time\");\r\n        window.sessionStorage.setItem(\"LOB-reloaded\", \"true\");\r\n      }\r\n    </script>\r\n    <script type=\"text/javascript\">\r\n      // Single Page Apps for GitHub Pages\r\n      // MIT License\r\n      // https://github.com/rafgraph/spa-github-pages\r\n      // This script checks to see if a redirect is present in the query string,\r\n      // converts it back into the correct url and adds it to the\r\n      // browser's history using window.history.replaceState(...),\r\n      // which won't cause the browser to attempt to load the new url.\r\n      // When the single page app is loaded further down in this file,\r\n      // the correct url will be waiting in the browser's history for\r\n      // the single page app to route accordingly.\r\n      (l => {\r\n        const pathSegmentsToKeep = 1;\r\n        // Remove dev-branch and set the value to localStorage\r\n        let search = l.search.replace(/dev-branch=([^&]+)&?|&?dev-branch=([^&]+)/g, (match, n, name = n) => {\r\n          if (name) window.localStorage.LOB_DEV_BRANCH = name\r\n          return \"\";\r\n        });\r\n        if (search === \"?\") search = \"\";\r\n\r\n        const sb = window.sessionStorage.LOB_DEV_BRANCH;\r\n        const lb = window.localStorage.LOB_DEV_BRANCH;\r\n        delete window.sessionStorage.LOB_DEV_BRANCH;\r\n        const path = l.pathname.split('/').slice(0, 1 + pathSegmentsToKeep).join('/');\r\n\r\n        // If branch was found inside sessionStorage we were redirected to this index page\r\n        if (sb) {\r\n          // Redirect cleared localStorage so lets save this branch again\r\n          window.localStorage.LOB_DEV_BRANCH = sb;\r\n        }\r\n        // You landed on index.html file without redirect, but\r\n        // 1. you are on wrong branch html file\r\n        // 2. you wanted to go to main, but are on a branch html file\r\n        else if ((lb && !l.pathname.endsWith(\"/\" + lb + \"/\")) || (!lb && l.pathname.includes(\"/branches/\"))) {\r\n          if (lb) window.sessionStorage.LOB_DEV_BRANCH = lb;\r\n\r\n          // If this redirect forwards you to 404 page the 404 page will clear localStorage and redirect you back to main branch\r\n          const branch = lb ? \"/branches/\" + lb : \"\";\r\n          return l.replace(\r\n            l.protocol + '//' + l.hostname + (l.port ? ':' + l.port : '') +\r\n            path + branch + '/?/' +\r\n            l.pathname.slice(1).split('/').slice(pathSegmentsToKeep).join('/').replace(/&/g, '~and~') +\r\n            (search ? '&' + search.slice(1).replace(/&/g, '~and~') : '') +\r\n            l.hash\r\n          );\r\n        }\r\n\r\n        if (search[1] === '/' ) {\r\n          var decoded = search.slice(1).split('&').map(s => s.replace(/~and~/g, '&')).join('?');\r\n          window.history.replaceState(null, null, path + decoded + l.hash);\r\n        }\r\n      })(window.location)\r\n\r\n    </script>\r\n    <script type=\"module\" crossorigin src=\"/legendary-octo-barnacle/branches/tenrai-testing/assets/index-BxIYJfnE.js\"></script>\n    <link rel=\"stylesheet\" crossorigin href=\"/legendary-octo-barnacle/branches/tenrai-testing/assets/index-CRK2oORO.css\">\n  </head>\r\n  <body>\r\n    <div id=\"root\"></div>\r\r\n  </body>\r\n</html>\r\n"};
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
