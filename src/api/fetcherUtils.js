import { assertTypeArray, assertTypeString } from "@/utils/asserts";
import { localizations, modes } from "@/constants/constants";
import { addFetcherToRateLimit, getRateLimitFromFetcher, setFetchResponseToRateLimit } from "@/api/fetchRateLimits";
import { allActiveTokens, logoutUser, onReloadedView, setMainLoadingCount, tabTime, token2 } from "@/state/globalState";
import { addApplicationNotification } from "@/state/notifications";
import { isTypeFunction } from "@/utils/functionUtils";
import { hashKeyFNV32 } from "@/utils/hashUtils";
import { safeStringifyJson } from "@/utils/jsonUtils";
import { isTypeObject, mergeObjects } from "@/utils/objectUtils";
import { getFetcherValueFromStorage, setFetcherValueToStorage } from "@/utils/storageUtils";
import { timeStringToMs } from "@/utils/timeUtils";

export function createFetcher(url, params, encode = baseEncoding) {
  assertTypeString(url);

  if (isTypeObject(params?.body)) params.body = JSON.stringify(params.body);
  const res = [url, params];

  res.cacheKey = encode(url, params);

  return res;
};

export function createJsonGetFetcher(query, variables, signal) {
  if (isTypeFunction(query)) {
    query =  query(variables);
  }

  assertTypeString(query);

  return createFetcher(query, {
    method: "GET",
    cache: "default",
    headers: { "Content-Type": "application/json" },
    signal,
  });
}

export function createAnilistFetcher(query, variables, signal) {
  assertTypeString(query);

  const t = token2();
  const headers = { "Content-Type": "application/json" };
  if (t) headers.Authorization = `Bearer ${t}`;

  const fetcher = createFetcher("https://graphql.anilist.co", {
    method: "POST",
    headers,
    signal,
    body: {
      query: query,
      variables
    },
  }, removeTokenFromEncode);
  fetcher.cost = anilistQueryCost(query);

  return fetcher;
}

// Every top-level field costs one request from the AniList rate limit, aliased or not. Nested fields are free
function anilistQueryCost(query) {
  let depth = 0;
  let parentheses = 0;
  let cost = 0;
  let inFragment = false;
  for (let i = 0; i < query.length; i++) {
    const char = query[i];
    if (char === "\"") {
      do i = query.indexOf("\"", i + 1); while (i > 0 && query[i - 1] === "\\");
      if (i < 0) break;
    }
    else if (char === "(") parentheses++;
    else if (char === ")") parentheses--;
    else if (parentheses) continue;
    else if (char === "{") depth++;
    else if (char === "}" && --depth === 0) {
      if (!inFragment) break;
      inFragment = false;
    }
    else if (depth <= 1 && /[_A-Za-z]/.test(char) && !/[\w@.$]/.test(query[i - 1] ?? " ")) {
      const name = query.slice(i).match(/^\w+/)[0];
      i += name.length - 1;
      if (depth === 0 && name === "fragment") inFragment = true;
      else if (depth === 1 && !inFragment && !query.slice(i + 1).trimStart().startsWith(":")) cost++;
    }
  }
  return Math.max(cost, 1);
}

export function createAnimeThemesFetcher(query, variables, signal) {
  assertTypeString(query);

  return createFetcher("https://rs.animethemes.moe/graphql", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    signal,
    body: {
      query: query,
      variables
    },
  });
}

function baseEncoding(url, params) {
  const { method, headers, body } = params;
  const paramsAsString = safeStringifyJson({ method, headers, body }, "missing");
  return hashKeyFNV32(url) + hashKeyFNV32(paramsAsString) + hashKeyFNV32(url + paramsAsString);
}

function removeTokenFromEncode(url, params) {
  const { method, headers, body } = params;
  let paramsAsString = safeStringifyJson({ method, headers, body }, "missing");
  const token = params.headers?.Authorization?.substring(7);
  const userId = allActiveTokens()[token];
  if (token && userId) paramsAsString = paramsAsString.replace(token, userId);
  return hashKeyFNV32(url) + hashKeyFNV32(paramsAsString) + hashKeyFNV32(url + paramsAsString);
}

export async function fetcherToFetch(fetcher) {
  try {
    setMainLoadingCount(v => v + 1);
    // For debugging you can enable random error end points
    if (Math.random() > 1) {
      console.log("Error route");
      switch (Math.ceil(Math.random() * 3)) {
        case 1: return await fetch("https://http.codes/429");
        case 2: return await fetch("https://http.codes/500");
        case 3: return await fetch("https://http.codes/cors");
      }
    }

    return await fetcherToFetchRetry(fetcher);
  } finally {
    setMainLoadingCount(v => v - 1);
  }
}

const fetchRequests = {};
async function fetcherToFetchRetry(fetcher) {
  const signal = fetcher?.[1]?.signal;
  for (let i = 0; i < 3 && !signal?.aborted; i++) {
    for (let wait = getRateLimitFromFetcher(fetcher); wait > 0 && !signal?.aborted; wait = getRateLimitFromFetcher(fetcher)) {
      await new Promise(res => setTimeout(res, wait));
    }

    try {
      const fetchRequest = fetchRequests[fetcher.cacheKey] ??= fetchWrapper(fetcher);
      var response = await fetchRequest;
    } catch {
      if (signal?.aborted) {
        return null;
      }
    } finally {
      delete fetchRequests[fetcher.cacheKey];
    }

    // Response was valid return response
    if (response?.ok) {
      setFetchResponseToRateLimit(fetcher, response);
      break;
    }

    // Check if error status can be handled by just waiting it out
    const { delay, message } = await retryDelay(fetcher, response, i);

    setFetchResponseToRateLimit(fetcher, response, delay);

    // Response was error, but we don't know how to handle the error, so return response
    if (!delay) break;

    // We can handle the error, but we still want to display a warning to the user
    if (message) addApplicationNotification({ type: "warning", message, duration: 3_000 });

    // Response was error, but we know that the error should be fixed after wayting the delay
    await new Promise(res => setTimeout(res, delay));
  }

  wrapResponseJson(response);

  return response;
}

function wrapResponseJson(response) {
  if (!response?.json) return;
  const originalJson = response.json.bind(response);
  let jsonPromise;

  response.json = async function(...args) {
    try {
      jsonPromise ??= originalJson(...args);
      var response = await jsonPromise;
    } catch (e) {
      console.error(e);
      return null;
    } finally {
      jsonPromise = null;
    }

    return response;
  };
}

function fetchWrapper(fetcher) {
  addFetcherToRateLimit(fetcher);
  return fetch(...fetcher);
}

async function retryDelay(fetcher, response, iteration) {
  const status = response?.status || "cors";
  const retry = response?.headers?.get("Retry-After");
  if (retry) return { delay: parseInt(retry) * 1000, message: "Too Many Requests. Wait for: " + parseInt(retry) + " seconds" };

  const [url] = fetcher;

  if (url.includes(localizations.anilist)) {
    switch (status) {
      // Anilist will sometimes give out Invalid Token errors when the token is in fact valid
      // This case will check if the error message is invalid token error and if the iteration is over 2, 
      // just return the error response, because it's probably a true error
      case 400: {
        if (iteration < 2) {
          const { errors } = await response.json();
          response.json = () => ({ errors }); // Bandage fix to "body stream already read"
          var invalidTokenError = errors.some(error => error.message === "Invalid token");
        }
        return { delay: invalidTokenError ? 3_000 : 0 };
      }
      case 429: return { delay: 25_000, message: "Anilist Too Many Request. Wait for 25 seconds." }; // Too Many Requests but Retry-After is missing?
      case 500: return { delay: 3_000, message: "Anilist request failed. Retrying again in 3 seconds" }; // Anilist will sometimes randomly give 500 internal Sever Error, usually retry will fix
      case 502: return { delay: 15_000, message: "Anilist has Bad Gateway. Wait for 15 seconds" }; // Bad Gateway, retry after 15 seconds
      case "cors": return { delay: 60_000, message: "You have send too many Anilist requests. Wait for 1 minute" }; // AniList CORS error should last one minute
    }
  }
  if (url.includes("api.tenrai.org")) {
    switch (status) {
      case 429: return { delay: 1_000, message: "Jikan API rate limit hit" }; // Too Many Requests and missing Retry-After
    }
  }
  if (url.includes(localizations.animethemes)) {
    switch (status) {
      case 429: return { delay: 25_000, message: "Animethemes API rate limit hit" }; // Too Many Requests and missing Retry-After
    }
  }

  return {};
}


const requestQueue = [
  { url: "https://graphql.anilist.co", queue: [], timeout: null },
  { url: "https://api.tenrai.org/v1", queue: [], timeout: null },
  { url: "https://rs.animethemes.moe/graphql", queue: [], timeout: null },
]

// const response = await fetch("/legendary-octo-barnacle/offline.json");
// const reader = response.body.getReader();
//
// try {
//   while (true) {
//     const { done, value } = await reader.read();
const baseSettings = {
  active: (res, settings) => {
    if (!res) return true;
    if (settings.debug) return false;
    const age = Date.now() - res.modified;
    if (onReloadedView()) return age > timeStringToMs(settings.reloadCooldown);
    if (settings.freshFor === "session") return res.modified < tabTime;
    return age > timeStringToMs(settings.freshFor);
  },
  freshFor: "session",
  reloadCooldown: "10s",
  expires: "30d",
  cacheOnly: false,
  debug: modes.debug,
  loadingBar: true,
  cache: {
    get: async (fetcher, settings) => {
      const res = await getFetcherValueFromStorage(fetcher, null, settings);
      if (!(res?.expires < Date.now())) return res;
    },
    set: (res, { settings }) => {
      setFetcherValueToStorage(res, settings);
    }
  },
  setValue: (res) => console.error("Missing setValue", res),
  parse: res => res.json(),
  queue: true,
  onStart: () => { },
  onError: (res, { fetcher }) => {
    if (!res) {
      if (fetcher[1]?.signal?.aborted) return;
      addApplicationNotification({ type: "error", message: "CORS error", duration: 10_000 });
    } else {
      addApplicationNotification({ type: "error", message: `Error status code: ${res.status}.`, duration: 30_000 });
    }
  },
  onFetch: () => { },
};

// TODO: How to handle inactive windows
//  allowBlur: true
//  Mayme we add 500ms to every ms call extra if window is blurred
//  This way we can still fetch on every tab, but this should prioritize the main page
//  If the user does not do anything on the main page the other tabs are allowes to fetch
//  Maybe this will cause raise condition if multiple tabs are opened
// TODO: How to handle

// TODO: Remove quickCache and the alwaysUseQuickCache setting when a proper architecture for scroll positions on history navigation is designed.
//       This is a hack that makes nested requests (e.g. the user page) load fast enough to keep the scroll position.

// Quick cache should only be used, when response body is small, and the request cache needs to respond immediately.
// For example user page, has nested requests, so we want the top level user id request to be quick cached, so all the child requests that depend on the result, will load faster
// Without this, its not possible to keep scroll position on user media list etc, when using history navigation.
// NOTE: Every request is quick cached by default inside session storage, in production, but not in debug.
//       So this settings should only be used inside debug, when you have confirmed that the loading delay causes problems
//       This will also work in production, but it's kind of useless, because most of not all request should be already quick cached.
const quickCache = {};

/**
 * This is as close as normal fetch as you can get
 * The only difference is, that this function does not return anything
 * We will always pass values with setValue and cache.get hooks
 * We will also make sure that the fetch rate limits are not broken
 */
export async function sendFetcher(fetcher, settings = {}) {
  if (!fetcher) return;

  assertTypeArray(fetcher);

  // File is used to imitate actual fetch, so we want to disable debug fetching
  if (settings.file) settings.debug = false;

  settings = mergeObjects({ ...baseSettings, cache: { ...baseSettings.cache } }, settings);

  if (settings.delay) await new Promise(res => setTimeout(res, settings.delay));

  const start = performance.now();
  settings.onStart?.(performance.now() - start);

  let res;
  if (settings.alwaysUseQuickCache && fetcher.cacheKey in quickCache) res = quickCache[fetcher.cacheKey];
  else res = await settings.cache?.get?.(fetcher, settings);

  const [url, { signal }] = fetcher;
  const active = !settings.cacheOnly && settings.active?.(res, settings) && signal?.aborted !== true;

  if (res) settings.setValue(res, { fetcher, settings, refetching: active });

  if (settings.alwaysUseQuickCache && res) quickCache[fetcher.cacheKey] = res;

  // Fetcher is not active, so it can't fetch, early exit
  if (!active || signal?.aborted === true) {
    settings.onStop?.(performance.now() - start);
    return;
  }

  if (settings.file) {
    const response = await fetch(__BASE__ + "/" + settings.file);
    const data = await settings.parse(response);
    settings.onFetch?.(performance.now() - start, { fetcher });
    // Fake fetch delay
    await new Promise(res => setTimeout(res, 600));
    const res = {
      cacheKey: fetcher.cacheKey,
      data,
      expires: Date.now() + timeStringToMs(settings.expires),
      modified: new Date().getTime(),
    };

    if (settings.name) res.name = settings.name;
    settings.setValue({ ...res, cache: false }, { fetcher, settings });
    if (data) settings.cache?.set?.(res, { fetcher, settings });
    if (data && settings.alwaysUseQuickCache) quickCache[fetcher.cacheKey] = res;
    settings.onStop?.(performance.now() - start);
    return;
  }


  if (settings.loadingBar) setMainLoadingCount(v => v + 1);

  const queueTarget = requestQueue.find(que => url.includes(que.url));

  async function event() {
    if (signal?.aborted !== true) {
      settings.onFetch?.(performance.now() - start, { fetcher });
      try {
        const response = await fetcherToFetch(fetcher);

        if (!response?.ok) throw response;

        const data = await settings.parse(response);
        const res = {
          cacheKey: fetcher.cacheKey,
          data,
          expires: Date.now() + timeStringToMs(settings.expires),
          modified: new Date().getTime(),
        };

        if (settings.name) res.name = settings.name;

        settings.setValue({ ...res, cache: false }, { fetcher, settings });
        if (data) settings.cache?.set?.(res, { fetcher, settings });
        if (data && settings.alwaysUseQuickCache) quickCache[fetcher.cacheKey] = res;
      } catch (err) {
        if (modes.debug) console.error(err);
        settings.onError?.(err, { fetcher });
      }
    }

    settings.onStop?.(performance.now() - start);
    if (settings.loadingBar) setMainLoadingCount(v => v - 1);

    clearTimeout(queueTarget.timeout);
    queueTarget.timeout = setTimeout(loop, 10);
  }

  let couldHaveFetchedStreak = 0;
  if (settings.queue === false) {
    event();
    return;
  } else {
    queueTarget.queue.push({ event, fetcher });
    loop();
  }

  function loop() {
    if (!queueTarget.queue.length) return;
    const { event, fetcher } = queueTarget.queue.at(-1);

    const ms = getRateLimitFromFetcher(fetcher);
    if (ms === 0) couldHaveFetchedStreak++;
    else couldHaveFetchedStreak = 0;

    if (ms === 0 && (!document.hidden || couldHaveFetchedStreak > 10)) {
      queueTarget.queue.pop();
      event();
    } else {
      clearTimeout(queueTarget.timeout);
      const inactiveTabPenalty = document.hidden ? 1000 + Math.random() * 500 : 0;
      queueTarget.timeout = setTimeout(loop, Math.min(ms, 200) + inactiveTabPenalty);
    }
  }
}

const anilistBaseFetcherSettings = {
  name: "AniList fetch",
  onError: async res => {
    if (!res) return;
    if (Error.isError(res)) {
      console.error(res);
      return;
    }
    try {
      const { errors } = await res.json();
      for (const { message, status } of errors) {
        // Token has expired so lets log out the user
        if (status === 400 && message === "Invalid token") {
          addApplicationNotification({ type: "info", message: "Anilist authentication token has expired. Sign in again", duration: 10_000 });
          logoutUser();
        } else {
          addApplicationNotification({ type: "error", message: `Anilist errored with a status code: ${status}. ${message}`, duration: 10_000 });
        }
      }
    } catch (err) {
      console.error(err);
      addApplicationNotification({ type: "error", message: `Anilist errored with a status code: ${res.status || "404"}.`, duration: 10_000 });
    }
  },
};

export function sendAnilistFetcher(fetcher, settings = anilistBaseFetcherSettings) {
  if (settings) {
    const { cache, ...rest } = anilistBaseFetcherSettings;
    settings = mergeObjects({ ...rest, cache: { ...cache } }, settings);
  }
  sendFetcher(fetcher, settings);
}

const animeThemesBaseFetcherSettings = {
  name: "AnimeThemes fetch",
  // GraphQL errors (too deep, too complex, etc.) are returned with status 200, so don't cache them
  parse: async res => {
    const data = await res.json();
    if (!data?.errors?.length) return data;
    res.json = () => data; // The body has already been read, so onError needs this to read the errors
    throw res;
  },
  onError: async res => {
    if (!res) return;
    if (Error.isError(res)) {
      console.error(res);
      return;
    }
    try {
      const { errors } = await res.json();
      for (const { message } of errors) {
        addApplicationNotification({ type: "error", message: `AnimeThemes errored with a status code: ${res.status}. ${message}`, duration: 10_000 });
      }
    } catch (err) {
      console.error(err);
      addApplicationNotification({ type: "error", message: `AnimeThemes errored with a status code: ${res.status || "404"}.`, duration: 10_000 });
    }
  },
};

export function sendAnimeThemesFetcher(fetcher, settings = animeThemesBaseFetcherSettings) {
  if (settings) settings = mergeObjects({ ...animeThemesBaseFetcherSettings }, settings);
  sendFetcher(fetcher, settings);
}

