import { A } from "@solidjs/router";
import { createEffect, createMemo, createRenderEffect, createSignal, Match, Show, Switch } from "solid-js";
import { debounce } from "@solid-primitives/scheduled";
import "./NotificationsIndex.scoped.css";
import { mediaUrl } from "@/utils/formatUtils.js";
import { CreatedAt } from "@/components/CreatedAt.jsx";
import { signals } from "@/utils/utils.js";
import { queries } from "@/api/api.js";
import { modes } from "@/constants/constants.js";
import { LoaderCircle } from "@/components/LoaderCircle.scoped.jsx";
import { Tooltip } from "@/components/Tooltip.scoped";
import { VirtualList } from "@/components/VirtualList.scoped";
import { createAnilistFetcher, sendAnilistFetcher } from "@/api/fetcherUtils";
import { getFetcherValueFromStorage, setFetcherValueToStorage } from "@/utils/storageUtils";
import { createCleanUpAbortController } from "@/utils/abortUtils";
import { tabTime } from "@/state/globalState";

export function typeToTypes(type) {
  if (type === "airing") return [ "AIRING" ];
  if (type === "activity") return [ "ACTIVITY_MESSAGE", "ACTIVITY_MENTION", "ACTIVITY_REPLY", "ACTIVITY_REPLY_SUBSCRIBED", "ACTIVITY_LIKE", "ACTIVITY_REPLY_LIKE" ];
  if (type === "forum") return [ "THREAD_COMMENT_REPLY", "THREAD_SUBSCRIBED", "THREAD_COMMENT_MENTION", "THREAD_LIKE", "THREAD_COMMENT_LIKE" ];
  if (type === "follows") return [ "FOLLOWING", "FOLLOW_REQUEST", "FOLLOW_REQUEST_ACCEPTED" ];
  if (type === "media") return [ "RELATED_MEDIA_ADDITION", "MEDIA_DATA_CHANGE", "MEDIA_MERGE", "MEDIA_DELETION", "MEDIA_SUBMISSION_UPDATE", "STAFF_SUBMISSION_UPDATE", "CHARACTER_SUBMISSION_UPDATE" ];
  if (type === "all") return undefined;
  return null;
}

const LOADER = 0;
const REQUESTED_PER_PAGE = 50;
const MAX_STALE_CHUNKS = 5;

export default function Notifications() {
  const [type, setType] = createSignal("all");
  const [isDebug, setIsDebug] = signals.debug();

  document.title = "Notifications - LOB";

  return (
    <div class="notification-page">
      <ol class="flex-space-between">
        <li><button onClick={() => setType("all")}>All</button></li>
        <li><button onClick={() => setType("airing")}>Airing</button></li>
        <li><button onClick={() => setType("activity")}>Activity</button></li>
        <li><button onClick={() => setType("forum")}>Forum</button></li>
        <li><button onClick={() => setType("follows")}>Follows</button></li>
        <li><button onClick={() => setType("media")}>Media</button></li>
      </ol>
      <Show when={modes.debug}>
        <button onClick={() => setIsDebug(s => !s)}>Page fetches: {isDebug() ? "off" : "on"}</button>
      </Show>
      <NotificationsFeed type={type()} fetchesDisabled={isDebug()} />
    </div>
  );
}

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

function NotificationsFeed(props) {
  const [pagelessCacheLoading, setPagelessCacheLoading] = createSignal(true);
  const [pagelessCacheData, setPagelessCacheData] = createSignal(undefined, { equals: false });
  const [hasNextPage, setHasNextPage] = createSignal(true);
  const [loadingPage, setLoadingPage] = createSignal();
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
    setHasNextPage(true);
    setPagelessCacheLoading(true);

    pagelessFetcher = createAnilistFetcher(queries.anilistUserNotifications, { types, page: "pageless2" });
    const cacheKey = pagelessFetcher.cacheKey;
    const data = await getFetcherValueFromStorage(pagelessFetcher);
    if (cacheKey !== pagelessFetcher.cacheKey) return;

    setPagelessCacheData(data || {
      data: { fresh: [], stale: [], pinnedCount: 0 },
      name: "Anilist notifications pageless",
      expires: new Date().setHours(24 * 365),
      modified: new Date().getTime(),
      cacheKey,
    });
    setPagelessCacheLoading(false);
    fetchVisibleStalePage();
  });

  function fetchPage(page) {
    const signal = notificationsController.abortAndRenew();
    const pagelessCacheKey = pagelessFetcher.cacheKey;
    const fetcher = notificationsFetcher = createAnilistFetcher(queries.anilistUserNotifications, { types, page, perPage: REQUESTED_PER_PAGE }, signal);

    sendAnilistFetcher(fetcher, {
      name: "Anilist notifications",
      cache: null,
      onFetch: () => notificationsController.disable(),
      onStart: () => setLoadingPage(page),
      onStop: () => {
        if (fetcher !== notificationsFetcher) return;
        setLoadingPage(undefined);
        fetchVisibleStalePage();
      },
      setValue: res => {
        if (fetcher !== notificationsFetcher || pagelessCacheKey !== pagelessCacheData()?.cacheKey) return;
        const pageData = res.data.data?.Page;
        if (!pageData) return;

        const { pageInfo, notifications } = pageData;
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
        setFetcherValueToStorage(entry);
      },
    });
  }

  // Fetches the page of the highest rendered notification that hasn't been fetched in this session.
  // Fresh notifications are only extended from their end, so everything after them points to the page after the last fresh notification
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
  const notifications = createMemo(() => {
    const data = pagelessCacheData()?.data;
    if (pagelessCacheLoading() || !data) return [];

    const items = [...data.fresh];
    for (const chunk of data.stale) items.push(...chunk);
    if (hasNextPage()) items.push(LOADER);
    return items;
  });

  const fetchIndex = (notification, index) => {
    if (index >= freshCount()) return freshCount();
    if (!(notification.modified >= tabTime)) return index;
  };

  return (
    <div ref={elem => listRef = elem}>
      <Show when={loadingPage() === 1}>
        <LoaderCircle scoped class="loader-circle refresh">
          <Tooltip placements={["bottom", "top"]}>
            <Show when={freshCount() === 0} fallback="Fetching fresh notifications">
              Loading notifications
            </Show>
          </Tooltip>
        </LoaderCircle>
      </Show>
      <VirtualList scoped class="notifications-container" each={notifications()}>{(notification, index) => (
        <Show when={notification !== LOADER} fallback={
          <div class="notification-loader" data-fetch-index={freshCount()}>
            <LoaderCircle scoped class="loader-circle new">
              <Tooltip placements={["bottom", "top"]}>Loading notifications</Tooltip>
            </LoaderCircle>
          </div>
        }>
          <div class="notification" data-fetch-index={fetchIndex(notification, index())}>
            <Switch fallback={"Notification type \"" + notification.type + "\" not supported."}>
              <Match when={notification.type === "RELATED_MEDIA_ADDITION"}>
                <A href={mediaUrl(notification.media)}>
                  <img src={notification.media.coverImage.large} alt="Media cover" />
                </A>
                <div class="content">
                  <p>
                    <A href={mediaUrl(notification.media)}>
                      {notification.media.title.userPreferred}
                    </A>
                    {notification.context}
                  </p>
                  <CreatedAt scoped class="created-at" createdAt={notification.createdAt} />
                </div>
              </Match>
              <Match when={notification.type === "AIRING"}>
                <A href={mediaUrl(notification.media)}>
                  <img src={notification.media.coverImage.large} alt="Media cover" />
                </A>
                <div class="content">
                  <p>
                    {notification.contexts[0]}
                    {notification.episode}
                    {notification.contexts[1]}
                    <A href={mediaUrl(notification.media)}>
                      {notification.media.title.userPreferred}
                    </A>
                    {notification.contexts[2]}
                  </p>
                  <CreatedAt scoped class="created-at" createdAt={notification.createdAt} />
                </div>
              </Match>
              <Match when={notification.type === "ACTIVITY_REPLY_LIKE" || notification.type === "ACTIVITY_LIKE" || notification.type === "ACTIVITY_REPLY"}>
                <A href={"/user/" + notification.user.name}>
                  <img src={notification.user.avatar.large} alt="Media cover" />
                </A>
                <div class="content">
                  <A href={"/activity/" + notification.activityId}>
                    {notification.user.name}
                    {notification.context}
                  </A>
                  <CreatedAt scoped class="created-at" createdAt={notification.createdAt} />
                </div>
              </Match>
              <Match when={notification.type === "FOLLOWING"}>
                <A href={"/user/" + notification.user.name}>
                  <img src={notification.user.avatar.large} alt="Media cover" />
                </A>
                <div class="content">
                  <p>
                    <A href={"/user/" + notification.user.name}>
                      {notification.user.name}
                    </A>
                    {notification.context}
                  </p>
                  <CreatedAt scoped class="created-at" createdAt={notification.createdAt} />
                </div>
              </Match>
            </Switch>
          </div>
        </Show>
      )}</VirtualList>
    </div>
  );
}
