import { Button } from "@/components/ui/Button.scoped.jsx";
import { createEffect, createMemo, createRenderEffect, createSignal, Match, onCleanup, Show, Switch, untrack } from "solid-js";
import { debounce } from "@solid-primitives/scheduled";
import "./UserActivityReel.scoped.css";
import { queries } from "@/api/api.js";
import { ActivityCard } from "@/components/Activity.scoped.jsx";
import { LoaderCircle } from "@/components/LoaderCircle.scoped.jsx";
import { Tooltip } from "@/components/Tooltip.scoped";
import { VirtualList } from "@/components/VirtualList.scoped.jsx";
import { createAnilistFetcher, sendAnilistFetcher } from "@/api/fetcherUtils.js";
import { getFetcherValueFromStorage, setFetcherValueToStorage } from "@/utils/storageUtils.js";
import { createCleanUpAbortController } from "@/utils/abortUtils.js";
import { signals } from "@/utils/utils.js";
import { modes } from "@/constants/constants.js";
import { fetchActivityLinkedMedia, isDeletedActivity, tabTime } from "@/state/globalState.js";

const LOADER = 0;
const HISTORY_PLACEHOLDER = null;
// AniList gives an error when going over 5000 entries, but the last allowed page still claims to have a next page
const MAX_ACTIVITY_COUNT = 5000;
const MAX_STALE_CHUNKS = 5;

// List lengths by the pageless cache key. The cache is loaded asynchronously, so placeholders of the same length
// keep the page height when navigating back, and the browser can restore the scroll position
const feedLayouts = {};

// Index of the first activity whose id is lower than the given id. Activities are ordered from the highest id
function indexBelowId(activities, id, start = 0) {
  let low = start, high = activities.length;
  while (low < high) {
    const middle = (low + high) >> 1;
    if (activities[middle].id < id) high = middle;
    else low = middle + 1;
  }
  return low;
}

// A stale chunk is connected when the fresh activities reach down to its newest activity.
// The fresh activities are newer data, so only the stale activities below the last fresh one are kept
function connectStaleChunks({ fresh, stale, pinnedCount }) {
  let connected = 0;
  while (connected < stale.length && fresh.length > pinnedCount && fresh.at(-1).id <= stale[connected][0].id) {
    const chunk = stale[connected++];
    fresh = fresh.concat(chunk.slice(indexBelowId(chunk, fresh.at(-1).id)));
  }
  return { fresh, stale: stale.slice(connected), pinnedCount };
}

// The first page is always on top. It can start with pinned activities, after which the ids are in order again
function mergeFirstPage({ fresh, stale, pinnedCount }, activities, hasNextPage) {
  let newPinnedCount = 0;
  while (newPinnedCount < activities.length && activities[newPinnedCount].isPinned) newPinnedCount++;

  if (!hasNextPage || !activities.length) return { fresh: activities, stale: [], pinnedCount: newPinnedCount };

  const lowestId = activities.at(-1).id;
  if (fresh.length > pinnedCount && lowestId <= fresh[pinnedCount].id) {
    fresh = activities.concat(fresh.slice(indexBelowId(fresh, lowestId, pinnedCount)));
  } else {
    if (fresh.length > pinnedCount) stale = [fresh.slice(pinnedCount), ...stale].slice(0, MAX_STALE_CHUNKS);
    fresh = activities;
  }

  return connectStaleChunks({ fresh, stale, pinnedCount: newPinnedCount });
}

// Replaces the fresh activities inside the id range of the page. Returns null when the page has newer activities
// than the top of the fresh activities, because then the first page is outdated and the page can't be placed
function mergeLaterPage({ fresh, stale, pinnedCount }, activities, { currentPage, perPage, hasNextPage }) {
  if (!activities.length) return { fresh, stale: hasNextPage ? stale : [], pinnedCount };
  if (fresh.length <= pinnedCount || activities[0].id > fresh[pinnedCount].id) return null;

  const start = indexBelowId(fresh, activities[0].id + 1, pinnedCount);
  // A page after the last fresh activity is only connected to it, when the page starts right after it
  if (start === fresh.length && (currentPage - 1) * perPage > fresh.length) return { fresh, stale, pinnedCount };
  if (!hasNextPage) return { fresh: fresh.slice(0, start).concat(activities), stale: [], pinnedCount };

  const end = indexBelowId(fresh, activities.at(-1).id, start);
  fresh = [...fresh.slice(0, start), ...activities, ...fresh.slice(end)];
  return connectStaleChunks({ fresh, stale, pinnedCount });
}

export function UserActivityReel(props) {
  const [pagelessCacheLoading, setPagelessCacheLoading] = createSignal(true);
  const [pagelessCacheData, setPagelessCacheData] = createSignal(undefined, { equals: false });
  const [hasNextPage, setHasNextPage] = createSignal(true);
  const [loadingPage, setLoadingPage] = createSignal();
  const [firstPageFetching, setFirstPageFetching] = createSignal(false);
  const [previousHistoryCount, setPreviousHistoryCount] = createSignal();
  const [isDebug, setIsDebug] = signals.debug();
  const activitiesController = createCleanUpAbortController();
  let pagelessFetcher, activitiesFetcher, listRef, perPage;
  // Page numbers shift when new activities arrive, so they are only trusted until the first page is fetched again
  let fetchedPages = new Set();
  // The first page is fetched first on every visit, so new activities are shown
  let firstPageOutdated = true;

  createRenderEffect(async () => {
    activitiesController.abortAndRenew();
    activitiesFetcher = undefined;
    fetchedPages = new Set();
    firstPageOutdated = true;
    setLoadingPage(undefined);
    setFirstPageFetching(false);
    setHasNextPage(true);
    setPagelessCacheLoading(true);

    pagelessFetcher = createAnilistFetcher(queries.profileActivity, { id: props.userId, page: "pageless2" });
    const cacheKey = pagelessFetcher.cacheKey;
    if (untrack(previousHistoryCount) === undefined) setPreviousHistoryCount(feedLayouts[cacheKey] ?? 0);
    const data = await getFetcherValueFromStorage(pagelessFetcher, null, { sessionCache: false });
    if (cacheKey !== pagelessFetcher.cacheKey) return;
    if (data) fetchActivityLinkedMedia([...data.data.fresh, ...data.data.stale.flat()]);

    setPagelessCacheData(data || {
      data: { fresh: [], stale: [], pinnedCount: 0 },
      name: "Anilist profile activities pageless",
      expires: new Date().setHours(24 * 365),
      modified: new Date().getTime(),
      cacheKey,
    });
    setPagelessCacheLoading(false);
    setPreviousHistoryCount(0);
    fetchVisibleStalePage();
  });

  function fetchPage(page) {
    const signal = activitiesController.abortAndRenew();
    const pagelessCacheKey = pagelessFetcher.cacheKey;
    const fetcher = activitiesFetcher = createAnilistFetcher(queries.profileActivity, { id: props.userId, page }, signal);
    let pageHandled = false;
    setFirstPageFetching(false);

    sendAnilistFetcher(fetcher, {
      name: "Anilist profile activities",
      ...(page === 1 ? { expires: "1m", sessionCache: false } : { cache: null }),
      onFetch: () => {
        activitiesController.disable();
        if (page === 1) setFirstPageFetching(true);
      },
      onStart: () => setLoadingPage(page),
      onStop: () => {
        if (fetcher !== activitiesFetcher) return;
        setLoadingPage(undefined);
        setFirstPageFetching(false);
        // Failed fetches aren't retried until the user scrolls, so a persistent error doesn't refetch the same page forever
        if (pageHandled) fetchVisibleStalePage();
      },
      setValue: (res, { refetching }) => {
        if (refetching || fetcher !== activitiesFetcher || pagelessCacheKey !== pagelessCacheData()?.cacheKey) return;
        const pageData = res.data.data?.Page;
        if (!pageData) return;

        const { pageInfo } = pageData;
        pageHandled = true;
        // The response could have been sent before the activity was deleted
        const activities = [];
        for (const activity of pageData.activities) {
          if (isDeletedActivity(activity.id)) continue;
          activity.modified = res.modified;
          activities.push(activity);
        }
        fetchActivityLinkedMedia(activities);

        const entry = pagelessCacheData();
        const current = entry.data;
        let data;
        if (pageInfo.currentPage === 1) {
          data = mergeFirstPage(current, activities, pageInfo.hasNextPage);
          perPage = pageInfo.perPage;
          firstPageOutdated = false;
          fetchedPages = new Set();
        } else {
          // Page numbers point to different activities when AniList changes the page size
          data = pageInfo.perPage === perPage ? mergeLaterPage(current, activities, pageInfo) : null;
          if (!data) {
            firstPageOutdated = true;
            return;
          }
        }

        fetchedPages.add(pageInfo.currentPage);
        setHasNextPage(pageInfo.hasNextPage && pageData.activities.length > 0 && pageInfo.currentPage * pageInfo.perPage < MAX_ACTIVITY_COUNT);
        entry.data = data;
        setPagelessCacheData(entry);
        setFetcherValueToStorage(entry, { sessionCache: false });
      },
    });
  }

  // Fetches the page of the highest rendered activity that hasn't been fetched in this session.
  // Fresh activities are only extended from their end, so everything after them points to the page after the last fresh activity
  const fetchVisibleStalePage = debounce(() => {
    if (isDebug() || loadingPage() || pagelessCacheLoading() || !listRef) return;
    if (firstPageOutdated || !perPage) return fetchPage(1);

    let topIndex = Infinity;
    for (const element of listRef.querySelectorAll("[data-fetch-index]")) {
      topIndex = Math.min(topIndex, Number(element.dataset.fetchIndex));
    }
    if (topIndex === Infinity) return;

    let page = Math.floor(topIndex / perPage) + 1;
    while (fetchedPages.has(page)) page++;
    if ((page - 1) * perPage > pagelessCacheData().data.fresh.length || (page - 1) * perPage >= MAX_ACTIVITY_COUNT) return;

    fetchPage(page);
  }, 300);

  createEffect(() => {
    if (!isDebug()) fetchVisibleStalePage();
  });

  const { signal } = createCleanUpAbortController();
  window.addEventListener("scroll", fetchVisibleStalePage, { signal, passive: true });

  const saveCache = () => {
    if (!pagelessCacheLoading()) setFetcherValueToStorage(pagelessCacheData(), { sessionCache: false });
  };

  const deleteActivity = id => {
    if (pagelessCacheLoading()) return;
    const entry = pagelessCacheData();
    const { pinnedCount } = entry.data;
    const fresh = [];
    let newPinnedCount = pinnedCount;
    entry.data.fresh.forEach((activity, index) => {
      if (activity.id !== id) fresh.push(activity);
      else if (index < pinnedCount) newPinnedCount--;
    });
    const stale = [];
    for (const chunk of entry.data.stale) {
      const activities = chunk.filter(activity => activity.id !== id);
      if (activities.length) stale.push(activities);
    }

    entry.data = { fresh, stale, pinnedCount: newPinnedCount };
    setPagelessCacheData(entry);
    setFetcherValueToStorage(entry, { sessionCache: false });
  };

  const freshCount = () => pagelessCacheData()?.data.fresh.length ?? 0;
  const activities = createMemo(() => {
    const data = pagelessCacheData()?.data;
    if (pagelessCacheLoading() || !data) return Array(previousHistoryCount() ?? 0).fill(HISTORY_PLACEHOLDER);

    const items = [...data.fresh];
    for (const chunk of data.stale) items.push(...chunk);
    if (hasNextPage()) items.push(LOADER);
    return items;
  });

  onCleanup(() => {
    const entry = pagelessCacheData();
    if (entry && !pagelessCacheLoading()) feedLayouts[entry.cacheKey] = entry.data.fresh.length + entry.data.stale.reduce((count, chunk) => count + chunk.length, 0) + (hasNextPage() ? 1 : 0);
  });

  const listCacheKey = createMemo(() => createAnilistFetcher(queries.profileActivity, { id: props.userId, page: "pageless2" }).cacheKey);

  const fetchIndex = (activity, index) => {
    if (index >= freshCount()) return freshCount();
    if (!(activity.modified >= tabTime)) return index;
  };

  return (
    <div data-scope-root class="user-activity-reel" ref={elem => listRef = elem}>
      <Show when={modes.debug}>
        <Button onClick={() => setIsDebug(s => !s)}>debug: {"" + isDebug()}</Button>
      </Show>
      <Show when={firstPageFetching() && freshCount() > 0}>
        <LoaderCircle scoped class="loader-circle refresh">
          <Tooltip placements={["bottom", "top"]}>Fetching fresh activities</Tooltip>
        </LoaderCircle>
      </Show>
      <VirtualList scoped class="activities-container" cacheKey={listCacheKey()} each={activities()}>{(activity, index) => (
        <Switch>
          <Match when={activity === HISTORY_PLACEHOLDER}>
            <div class="activity-placeholder" />
          </Match>
          <Match when={activity === LOADER}>
            <div class="activity-loader" data-fetch-index={freshCount()}>
              <LoaderCircle scoped class="loader-circle new">
                <Tooltip placements={["bottom", "top"]}>Loading activities</Tooltip>
              </LoaderCircle>
            </div>
          </Match>
          <Match when>
            <div class="activity" data-fetch-index={fetchIndex(activity, index())}>
              <ActivityCard activity={activity} mutateCache={saveCache} onDelete={deleteActivity} hideProfile small />
            </div>
          </Match>
        </Switch>
      )}</VirtualList>
    </div>
  );
}
