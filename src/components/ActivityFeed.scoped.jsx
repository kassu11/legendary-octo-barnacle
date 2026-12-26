import { Button } from "@/components/ui/Button.scoped.jsx";
import { createEffect, createMemo, createRenderEffect, createSignal, ErrorBoundary, on, onCleanup, Show } from "solid-js";
import { debounce } from "@solid-primitives/scheduled";
import "./ActivityFeed.scoped.css";
import { ActivityCard } from "./Activity.scoped.jsx";
import { LoaderCircle } from "./LoaderCircle.scoped.jsx";
import { Tooltip } from "./Tooltip.scoped.jsx";
import { ActivityVirtualList } from "./ActivityVirtualList.scoped.jsx";
import { createAnilistFetcher, sendAnilistFetcher } from "@/api/fetcherUtils.js";
import { getFetcherValueFromStorage, setFetcherValueToStorage } from "@/utils/storageUtils.js";
import { createCleanUpAbortController } from "@/utils/abortUtils.js";
import { signals } from "@/utils/utils.js";
import { modes } from "@/constants/constants.js";
import { fetchLinkedEntries, isDeletedActivity, tabTime } from "@/state/globalState.js";
import { createPageLoading } from "@/state/pageHeight";
import { timeStringToMs } from "@/utils/timeUtils.js";

const LOADER = { type: "LOADER" };
const MAX_STALE_CHUNKS = 5;
const FIRST_PAGE_COOLDOWN = "1m 30s";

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

// Replaces the fresh activities that have an id from the highest id down to the last activity of the page
function mergeCursorPage({ fresh, stale, pinnedCount }, activities, highestId, hasNextPage) {
  const start = indexBelowId(fresh, highestId + 1, pinnedCount);
  if (!hasNextPage) return { fresh: fresh.slice(0, start).concat(activities), stale: [], pinnedCount };
  if (!activities.length) return { fresh, stale, pinnedCount };

  const end = indexBelowId(fresh, activities.at(-1).id, start);
  fresh = [...fresh.slice(0, start), ...activities, ...fresh.slice(end)];
  return connectStaleChunks({ fresh, stale, pinnedCount });
}

const activityText = activity => activity.text ?? activity.message;

export function ActivityFeed(props) {
  const [pagelessCacheLoading, setPagelessCacheLoading] = createSignal(true);
  const [pagelessCacheData, setPagelessCacheData] = createSignal(undefined, { equals: false });
  const [hasNextPage, setHasNextPage] = createSignal(true);
  const [activitiesLoading, setActivitiesLoading] = createSignal(false);
  const [firstPageFetching, setFirstPageFetching] = createSignal(false);
  const [isDebug, setIsDebug] = signals.debug();
  const activitiesController = createCleanUpAbortController();
  createPageLoading(pagelessCacheLoading);
  let pagelessFetcher, activitiesFetcher, listRef;

  createRenderEffect(async () => {
    activitiesController.abortAndRenew();
    activitiesFetcher = undefined;
    setActivitiesLoading(false);
    setFirstPageFetching(false);
    setHasNextPage(true);
    setPagelessCacheLoading(true);

    pagelessFetcher = createAnilistFetcher(props.query, { ...props.variables, page: "pageless2" });
    const cacheKey = pagelessFetcher.cacheKey;
    const data = await getFetcherValueFromStorage(pagelessFetcher, null, { sessionCache: false });
    if (cacheKey !== pagelessFetcher?.cacheKey) return;
    if (data) fetchLinkedEntries(data.data.fresh.map(activityText));

    setPagelessCacheData(data || {
      data: { fresh: [], stale: [], pinnedCount: 0 },
      name: "Anilist activities pageless",
      expires: new Date().setHours(24 * 365),
      modified: new Date().getTime(),
      cacheKey,
    });
    setPagelessCacheLoading(false);
    fetchVisibleActivities();
  });

  // Without a cursor, fetches the first page. With a cursor, fetches the activities from the cursor activity down.
  // Page numbers point to other activities when new activities are created, so the page is selected with the creation time.
  // Many activities can have the same creation time, so the activities of the same second that come before the cursor activity are skipped.
  // When a whole page is from the same second, the rest of that second is skipped
  function fetchActivities(cursor, ignoreCooldown = false) {
    const signal = activitiesController.abortAndRenew();
    const pagelessCacheKey = pagelessFetcher.cacheKey;
    const variables = { ...props.variables, page: 1 };
    if (cursor) variables.createdAtLesser = cursor.activity.createdAt + (cursor.skipSecond ? 0 : 1);
    const highestId = cursor && (cursor.inclusive ? cursor.activity.id : cursor.activity.id - 1);
    const fetcher = activitiesFetcher = createAnilistFetcher(props.query, variables, signal);
    let handled = false;
    let retryCursor;
    setFirstPageFetching(false);

    sendAnilistFetcher(fetcher, {
      name: "Anilist activities",
      ...(cursor ? { cache: null } : { expires: FIRST_PAGE_COOLDOWN, sessionCache: false }),
      ...(ignoreCooldown && { active: () => true }),
      onFetch: () => {
        activitiesController.disable();
        if (!cursor) setFirstPageFetching(true);
      },
      onStart: () => setActivitiesLoading(true),
      onStop: () => {
        if (fetcher !== activitiesFetcher) return;
        setActivitiesLoading(false);
        setFirstPageFetching(false);
        if (retryCursor) fetchActivities(retryCursor);
        // Failed fetches aren't retried until the user scrolls, so a persistent error doesn't fetch the same activities forever
        else if (handled) fetchVisibleActivities();
      },
      setValue: (res, { refetching }) => {
        if (refetching || fetcher !== activitiesFetcher || pagelessCacheKey !== pagelessCacheData()?.cacheKey) return;
        const pageData = res.data.data?.Page;
        if (!pageData) return;

        handled = true;
        const activities = [];
        for (const activity of pageData.activities) {
          // The response could have been sent before the activity was deleted
          if (isDeletedActivity(activity.id)) continue;
          // Pinned activities are only on the first page
          if (cursor && (activity.isPinned || activity.id > highestId)) continue;
          activity.modified = res.modified;
          activities.push(activity);
        }
        fetchLinkedEntries(activities.map(activityText));

        let { hasNextPage } = pageData.pageInfo;
        if (cursor && !activities.length && hasNextPage) {
          if (!cursor.skipSecond) {
            retryCursor = { ...cursor, skipSecond: true };
            return;
          }
          hasNextPage = false;
        }

        const entry = pagelessCacheData();
        if (cursor) {
          entry.data = mergeCursorPage(entry.data, activities, highestId, hasNextPage);
        } else {
          entry.data = mergeFirstPage(entry.data, activities, hasNextPage);
          entry.firstPageModified = res.modified;
        }
        // New activities can disconnect the first page from an already fully loaded feed, so the first page can also set this back to true
        if (!cursor || !hasNextPage) setHasNextPage(hasNextPage);
        setPagelessCacheData(entry);
        setFetcherValueToStorage(entry, { sessionCache: false });
      },
    });
  }

  // Fetches the highest rendered activity that hasn't been fetched in this session.
  // The first page is only fetched when the top of the list is rendered, so returning to a scrolled feed keeps the cached activities.
  // It's fetched again after the cooldown, so new activities are shown while the app is running.
  // Fresh activities are only extended from their end, so the loader continues from the last fresh activity
  const fetchVisibleActivities = debounce(() => {
    if (isDebug() || activitiesLoading() || pagelessCacheLoading() || !listRef) return;

    let topIndex = Infinity;
    for (const element of listRef.querySelectorAll("[data-fetch-index]")) {
      topIndex = Math.min(topIndex, Number(element.dataset.fetchIndex));
    }
    const { data: { fresh, pinnedCount }, firstPageModified = 0 } = pagelessCacheData();
    const firstPageOutdated = navigator.onLine && Date.now() - firstPageModified > timeStringToMs(FIRST_PAGE_COOLDOWN);
    if (topIndex <= pinnedCount || (firstPageOutdated && listRef.querySelector("[data-list-top]"))) return fetchActivities();
    if (topIndex < fresh.length) {
      // The DOM can keep an old fetch index when rendering fails. Fetching the same activity again would never change it
      if (fresh[topIndex].modified >= tabTime) return;
      return fetchActivities({ activity: fresh[topIndex], inclusive: true });
    }
    if (topIndex !== Infinity && hasNextPage() && fresh.length > pinnedCount) fetchActivities({ activity: fresh.at(-1), inclusive: false });
  }, 300);

  createEffect(() => {
    if (!isDebug()) fetchVisibleActivities();
  });

  createEffect(on(() => props.publishedActivityId, () => {
    if (!pagelessCacheLoading()) fetchActivities(undefined, true);
  }, { defer: true }));

  const { signal } = createCleanUpAbortController();
  window.addEventListener("scroll", fetchVisibleActivities, { signal, passive: true });
  document.addEventListener("visibilitychange", () => {
    if (!document.hidden) fetchVisibleActivities();
  }, { signal });

  // A fetch that already started isn't aborted, so its callbacks can run after the feed is gone.
  // Without this, they keep fetching the activities of the removed list elements
  onCleanup(() => {
    activitiesFetcher = undefined;
    pagelessFetcher = undefined;
  });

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
    if (pagelessCacheLoading() || !data) return [];

    // Stale chunks aren't shown, because there can be missing activities between them and the fresh activities
    const items = [...data.fresh];
    if (hasNextPage()) items.push(LOADER);
    return items;
  });

  const listCacheKey = createMemo(() => createAnilistFetcher(props.query, { ...props.variables, page: "pageless2" }).cacheKey);

  const fetchIndex = (activity, index) => {
    if (!(activity.modified >= tabTime)) return index;
  };

  return (
    <div data-scope-root class="activity-feed" ref={elem => listRef = elem}>
      <Show when={modes.debug}>
        <Button onClick={() => setIsDebug(s => !s)}>debug: {"" + isDebug()}</Button>
      </Show>
      <Show when={firstPageFetching() && freshCount() > 0}>
        <LoaderCircle scoped class="loader-circle refresh">
          <Tooltip placements={["bottom", "top"]}>Fetching fresh activities</Tooltip>
        </LoaderCircle>
      </Show>
      <Show when={!pagelessCacheLoading() && !hasNextPage() && !activities().length}>
        <p class="empty">No activities yet</p>
      </Show>
      <ActivityVirtualList cacheKey={listCacheKey()} each={activities()}>{(activity, index) => (
        <Show when={activity() !== LOADER} fallback={
          <div class="activity-loader" data-fetch-index={freshCount()}>
            <LoaderCircle scoped class="loader-circle new">
              <Tooltip placements={["bottom", "top"]}>Loading activities</Tooltip>
            </LoaderCircle>
          </div>
        }>
          <div class="activity" data-fetch-index={fetchIndex(activity(), index())} data-list-top={index() === 0 ? "" : undefined}>
            <ErrorBoundary fallback={(error, reset) => {
              console.error(error, activity());
              createEffect(on(activity, reset, { defer: true }));
              return <p class="error">This activity can't be shown</p>;
            }}>
              <ActivityCard activity={activity()} mutateCache={saveCache} onDelete={deleteActivity} hideProfile={props.hideProfile} />
            </ErrorBoundary>
          </div>
        </Show>
      )}</ActivityVirtualList>
    </div>
  );
}
