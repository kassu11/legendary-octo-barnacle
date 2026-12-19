import { createEffect, createMemo, createRenderEffect, createSignal, Match, onCleanup, Show, Switch, untrack } from "solid-js";
import { debounce } from "@solid-primitives/scheduled";
import "./NotificationsFeed.scoped.css";
import { NotificationCard } from "@/components/NotificationCard.scoped.jsx";
import { queries } from "@/api/api.js";
import { LoaderCircle } from "@/components/LoaderCircle.scoped.jsx";
import { Tooltip } from "@/components/Tooltip.scoped";
import { VirtualList } from "@/components/VirtualList.scoped";
import { createAnilistFetcher, sendAnilistFetcher } from "@/api/fetcherUtils";
import { getFetcherValueFromStorage, setFetcherValueToStorage } from "@/utils/storageUtils";
import { createCleanUpAbortController } from "@/utils/abortUtils";
import { authUserData, setAuthUserData, tabTime } from "@/state/globalState";

function typeToTypes(type) {
  if (type === "airing") return [ "AIRING" ];
  if (type === "activity") return [ "ACTIVITY_MESSAGE", "ACTIVITY_MENTION", "ACTIVITY_REPLY", "ACTIVITY_REPLY_SUBSCRIBED", "ACTIVITY_LIKE", "ACTIVITY_REPLY_LIKE" ];
  if (type === "forum") return [ "THREAD_COMMENT_REPLY", "THREAD_SUBSCRIBED", "THREAD_COMMENT_MENTION", "THREAD_LIKE", "THREAD_COMMENT_LIKE" ];
  if (type === "follows") return [ "FOLLOWING", "FOLLOW_REQUEST", "FOLLOW_REQUEST_ACCEPTED" ];
  if (type === "media") return [ "RELATED_MEDIA_ADDITION", "MEDIA_DATA_CHANGE", "MEDIA_MERGE", "MEDIA_DELETION", "MEDIA_SUBMISSION_UPDATE", "STAFF_SUBMISSION_UPDATE", "CHARACTER_SUBMISSION_UPDATE" ];
  if (type === "all") return undefined;
  return null;
}

const LOADER = 0;
const HISTORY_PLACEHOLDER = null;
const REQUESTED_PER_PAGE = 50;
const MAX_STALE_CHUNKS = 5;

// List lengths by the pageless cache key. The cache is loaded asynchronously, so placeholders of the same length
// keep the page height when navigating back, and the browser can restore the scroll position
const feedLayouts = {};

// Index of the first notification whose id is lower than the given id. Notifications are ordered from the highest id
function indexBelowId(notifications, id, start = 0) {
  let low = start, high = notifications.length;
  while (low < high) {
    const middle = (low + high) >> 1;
    if (notifications[middle].id < id) high = middle;
    else low = middle + 1;
  }
  return low;
}

// A stale chunk is connected when the fresh notifications reach down to its newest notification.
// The fresh notifications are newer data, so only the stale notifications below the last fresh one are kept
function connectStaleChunks({ fresh, stale, pinnedCount }) {
  let connected = 0;
  while (connected < stale.length && fresh.length > pinnedCount && fresh.at(-1).id <= stale[connected][0].id) {
    const chunk = stale[connected++];
    fresh = fresh.concat(chunk.slice(indexBelowId(chunk, fresh.at(-1).id)));
  }
  return { fresh, stale: stale.slice(connected), pinnedCount };
}

// The first page is always on top. It can start with pinned notifications, after which the ids are in order again
function mergeFirstPage({ fresh, stale, pinnedCount }, notifications, hasNextPage) {
  let newPinnedCount = 0;
  for (let i = 1; i < notifications.length && !newPinnedCount; i++) {
    if (notifications[i].id > notifications[i - 1].id) newPinnedCount = i;
  }

  if (!hasNextPage || !notifications.length) return { fresh: notifications, stale: [], pinnedCount: newPinnedCount };

  const lowestId = notifications.at(-1).id;
  if (fresh.length > pinnedCount && lowestId <= fresh[pinnedCount].id) {
    fresh = notifications.concat(fresh.slice(indexBelowId(fresh, lowestId, pinnedCount)));
  } else {
    if (fresh.length > pinnedCount) stale = [fresh.slice(pinnedCount), ...stale].slice(0, MAX_STALE_CHUNKS);
    fresh = notifications;
  }

  return connectStaleChunks({ fresh, stale, pinnedCount: newPinnedCount });
}

// Replaces the fresh notifications inside the id range of the page. Returns null when the page has newer notifications
// than the top of the fresh notifications, because then the first page is outdated and the page can't be placed
function mergeLaterPage({ fresh, stale, pinnedCount }, notifications, { currentPage, perPage, hasNextPage }) {
  if (!notifications.length) return { fresh, stale: hasNextPage ? stale : [], pinnedCount };
  if (fresh.length <= pinnedCount || notifications[0].id > fresh[pinnedCount].id) return null;

  const start = indexBelowId(fresh, notifications[0].id + 1, pinnedCount);
  // A page after the last fresh notification is only connected to it, when the page starts right after it
  if (start === fresh.length && (currentPage - 1) * perPage > fresh.length) return { fresh, stale, pinnedCount };
  if (!hasNextPage) return { fresh: fresh.slice(0, start).concat(notifications), stale: [], pinnedCount };

  const end = indexBelowId(fresh, notifications.at(-1).id, start);
  fresh = [...fresh.slice(0, start), ...notifications, ...fresh.slice(end)];
  return connectStaleChunks({ fresh, stale, pinnedCount });
}

export function NotificationsFeed(props) {
  const [pagelessCacheLoading, setPagelessCacheLoading] = createSignal(true);
  const [pagelessCacheData, setPagelessCacheData] = createSignal(undefined, { equals: false });
  const [hasNextPage, setHasNextPage] = createSignal(true);
  const [loadingPage, setLoadingPage] = createSignal();
  const [firstPageFetching, setFirstPageFetching] = createSignal(false);
  const [previousHistoryCount, setPreviousHistoryCount] = createSignal();
  const notificationsController = createCleanUpAbortController();
  let pagelessFetcher, notificationsFetcher, types, listRef, perPage;
  // Page numbers shift when new notifications arrive, so they are only trusted until the first page is fetched again
  let fetchedPages = new Set();
  // The first page is fetched first on every visit, so new notifications are shown
  let firstPageOutdated = true;

  createRenderEffect(async () => {
    types = typeToTypes(props.type);
    if (types === null) return;

    notificationsController.abortAndRenew();
    notificationsFetcher = undefined;
    fetchedPages = new Set();
    firstPageOutdated = true;
    setLoadingPage(undefined);
    setFirstPageFetching(false);
    setHasNextPage(true);
    setPagelessCacheLoading(true);

    pagelessFetcher = createAnilistFetcher(queries.anilistUserNotifications, { types, page: "pageless2" });
    const cacheKey = pagelessFetcher.cacheKey;
    if (untrack(previousHistoryCount) === undefined) setPreviousHistoryCount(feedLayouts[cacheKey] ?? 0);
    const data = await getFetcherValueFromStorage(pagelessFetcher, null, { sessionCache: false });
    if (cacheKey !== pagelessFetcher?.cacheKey) return;

    setPagelessCacheData(data || {
      data: { fresh: [], stale: [], pinnedCount: 0 },
      name: "Anilist notifications pageless",
      expires: new Date().setHours(24 * 365),
      modified: new Date().getTime(),
      cacheKey,
    });
    setPagelessCacheLoading(false);
    setPreviousHistoryCount(0);
    fetchVisibleStalePage();
  });

  function fetchPage(page) {
    const signal = notificationsController.abortAndRenew();
    const pagelessCacheKey = pagelessFetcher.cacheKey;
    const fetcher = notificationsFetcher = createAnilistFetcher(queries.anilistUserNotifications, { types, page, perPage: REQUESTED_PER_PAGE }, signal);
    let pageHandled = false;
    setFirstPageFetching(false);

    sendAnilistFetcher(fetcher, {
      name: "Anilist notifications",
      ...(page === 1
        ? { expires: "1m", sessionCache: false, active: res => !res || authUserData()?.data.unreadNotificationCount > 0 }
        : { cache: null }),
      onFetch: () => {
        notificationsController.disable();
        if (page === 1) setFirstPageFetching(true);
      },
      onStart: () => setLoadingPage(page),
      onStop: () => {
        if (fetcher !== notificationsFetcher) return;
        setLoadingPage(undefined);
        setFirstPageFetching(false);
        // Failed fetches aren't retried until the user scrolls, so a persistent error doesn't refetch the same page forever
        if (pageHandled) fetchVisibleStalePage();
      },
      setValue: (res, { refetching }) => {
        if (refetching || fetcher !== notificationsFetcher || pagelessCacheKey !== pagelessCacheData()?.cacheKey) return;
        const pageData = res.data.data?.Page;
        if (!pageData) return;

        if (res.cache === false && authUserData()?.data.unreadNotificationCount > 0) {
          setAuthUserData(userData => ({ ...userData, data: { ...userData.data, unreadNotificationCount: 0 } }));
        }

        const { pageInfo, notifications } = pageData;
        pageHandled = true;
        for (const notification of notifications) notification.modified = res.modified;

        const entry = pagelessCacheData();
        const current = entry.data;
        let data;
        if (pageInfo.currentPage === 1) {
          data = mergeFirstPage(current, notifications, pageInfo.hasNextPage);
          perPage = pageInfo.perPage;
          firstPageOutdated = false;
          fetchedPages = new Set();
        } else {
          // Page numbers point to different notifications when AniList changes the page size
          data = pageInfo.perPage === perPage ? mergeLaterPage(current, notifications, pageInfo) : null;
          if (!data) {
            firstPageOutdated = true;
            return;
          }
        }

        fetchedPages.add(pageInfo.currentPage);
        setHasNextPage(pageInfo.hasNextPage && notifications.length > 0);
        entry.data = data;
        setPagelessCacheData(entry);
        setFetcherValueToStorage(entry, { sessionCache: false });
      },
    });
  }

  // Fetches the page of the highest rendered notification that hasn't been fetched in this session.
  // Fresh notifications are only extended from their end, so the loader points to the page after the last fresh notification
  const fetchVisibleStalePage = debounce(() => {
    if (props.fetchesDisabled || loadingPage() || pagelessCacheLoading() || !listRef) return;
    if (firstPageOutdated || !perPage) return fetchPage(1);

    let topIndex = Infinity;
    for (const element of listRef.querySelectorAll("[data-fetch-index]")) {
      topIndex = Math.min(topIndex, Number(element.dataset.fetchIndex));
    }
    if (topIndex === Infinity) return;

    let page = Math.floor(topIndex / perPage) + 1;
    while (fetchedPages.has(page)) page++;
    if ((page - 1) * perPage > pagelessCacheData().data.fresh.length) return;

    fetchPage(page);
  }, 300);

  createEffect(() => {
    if (!props.fetchesDisabled) fetchVisibleStalePage();
  });

  const { signal } = createCleanUpAbortController();
  window.addEventListener("scroll", fetchVisibleStalePage, { signal, passive: true });

  const freshCount = () => pagelessCacheData()?.data.fresh.length ?? 0;
  const pinnedCount = () => pagelessCacheData()?.data.pinnedCount ?? 0;
  const notifications = createMemo(() => {
    const data = pagelessCacheData()?.data;
    if (pagelessCacheLoading() || !data) return Array(previousHistoryCount() ?? 0).fill(HISTORY_PLACEHOLDER);

    // Stale chunks aren't shown, because there can be missing notifications between them and the fresh notifications
    const items = [...data.fresh];
    if (hasNextPage()) items.push(LOADER);
    return items;
  });

  onCleanup(() => {
    // A fetch that already started isn't aborted, so its callbacks can run after the feed is gone
    notificationsFetcher = undefined;
    pagelessFetcher = undefined;
    const entry = pagelessCacheData();
    if (entry && !pagelessCacheLoading()) feedLayouts[entry.cacheKey] = entry.data.fresh.length + (hasNextPage() ? 1 : 0);
  });

  const listCacheKey = createMemo(() => {
    const types = typeToTypes(props.type);
    if (types !== null) return createAnilistFetcher(queries.anilistUserNotifications, { types, page: "pageless2" }).cacheKey;
  });

  const fetchIndex = (notification, index) => {
    if (!(notification.modified >= tabTime)) return index;
  };

  return (
    <div data-scope-root ref={elem => listRef = elem}>
      <Show when={firstPageFetching() && freshCount() > 0}>
        <LoaderCircle scoped class="loader-circle refresh">
          <Tooltip placements={["bottom", "top"]}>Fetching fresh notifications</Tooltip>
        </LoaderCircle>
      </Show>
      <VirtualList scoped class="notifications-container" cacheKey={listCacheKey()} each={notifications()}>{(notification, index) => (
        <Switch>
          <Match when={notification === HISTORY_PLACEHOLDER}>
            <div class="notification-placeholder" />
          </Match>
          <Match when={notification === LOADER}>
            <div class="notification-loader" data-fetch-index={freshCount()}>
              <LoaderCircle scoped class="loader-circle new">
                <Tooltip placements={["bottom", "top"]}>Loading notifications</Tooltip>
              </LoaderCircle>
            </div>
          </Match>
          <Match when>
            <div class="notification" data-fetch-index={fetchIndex(notification, index())}>
              <NotificationCard notification={notification} type={notification.type} pinned={index() < pinnedCount()} showTime />
            </div>
          </Match>
        </Switch>
      )}</VirtualList>
    </div>
  );
}
