import { createEffect, createSignal, For } from "solid-js";
import { A } from "@solidjs/router";
import "./CurrentWatchingMedia.scoped.css";
import { queries } from "@/api/api.js";
import { createAnilistFetcher, sendAnilistFetcher } from "@/api/fetcherUtils.js";
import { authedUserId, authUserData, token2 } from "@/state/globalState.js";
import { setFetcherValueToStorage } from "@/utils/storageUtils.js";
import { mergeObjects } from "@/utils/objectUtils.js";
import { weekInSeconds } from "@/constants/time.js";
import { createCleanUpAbortController } from "@/utils/abortUtils.js";
import { MediaCard } from "@/components/media/MediaCard.scoped.jsx";
import { GridReelAutoFill } from "@/components/ui/GridReelAutoFill.scoped.jsx";
import { ArrowRightIcon } from "@/assets/icons.jsx";

export function CurrentWatchingMediaScoped() {
  const [currentMediaData, setCurrentMediaData] = createSignal();
  const [currentMediaLoading, setCurrentMediaLoading] = createSignal(false);

  const controller = createCleanUpAbortController();
  let fetcher;
  let cacheData;
  createEffect(() => {
    const id = authedUserId();
    if (!token2() || !id) return;

    const signal = controller.abortAndRenew();
    fetcher = createAnilistFetcher(queries.anilistCurrentWachingMedia2, { userId: id, statusIn: ["CURRENT", "REPEATING"] }, signal);

    sendAnilistFetcher(fetcher, {
      name: "Currently watching",
      onFetch: () => controller.disable(),
      onStart: () => setCurrentMediaLoading(true),
      onStop: () => setCurrentMediaLoading(false),
      setValue: (res, { fetcher: f }) => {
        if (f.cacheKey !== fetcher.cacheKey) return;
        cacheData = res;
        setCurrentMediaData(parseCurrentlyWatching(res));
      }
    });
  });

  const updateEntry = (mediaId, savedEntry) => {
    updateCachedEntry(cacheData, mediaId, savedEntry);
    setCurrentMediaData(parseCurrentlyWatching(cacheData));
  };

  return (
    <div class="current-media">
      <For each={currentMediaData()}>{list => (
        <section>
          <div class="header">
            <h2>
              <A class="link" href={list.href}>{list.name}</A>
            </h2>
            <A scoped class="show-all" href={list.href}>
              <span>Show all</span>
              <ArrowRightIcon scoped />
            </A>
          </div>
          <GridReelAutoFill scoped class="grid-reel-auto-fill">
            <For each={list.entries}>{entry => (
              <MediaCard media={entry.media} mediaListEntry={entry} loading={currentMediaLoading()} coverFadeIn showScore hoverCard showDates showAdult showRepeats showNotes showHaltedStatus showFooter showEpisodesBehind showAdvancedScores scoreFormat={authUserData()?.data.mediaListOptions.scoreFormat} progressIncrement quickActions afterMutation={savedEntry => updateEntry(entry.media.id, savedEntry)} afterProgressMutation={savedEntry => updateCachedEntry(cacheData, entry.media.id, savedEntry)} afterDelete={() => updateEntry(entry.media.id)} />
            )}</For>
          </GridReelAutoFill>
        </section>
      )}</For>
    </div>
  );
}

// Saves the edited entry to the cached response. Entries that were deleted or are no longer current are removed
export function updateCachedEntry(cacheData, mediaId, savedEntry) {
  if (!cacheData?.cacheKey) return;
  for (const { lists } of Object.values(cacheData.data.data)) {
    for (const list of lists) {
      list.entries = list.entries.filter(entry => {
        if (entry.media.id !== mediaId) return true;
        if (!savedEntry) return false;
        mergeObjects(entry, savedEntry);
        return entry.status === "CURRENT" || entry.status === "REPEATING";
      });
    }
  }
  setFetcherValueToStorage(cacheData);
}

// Airing times in the cache can be weeks old, so assume that the series has kept releasing weekly since then
export function skipAiredEpisodes(media, now) {
  if (!(media.nextAiringEpisode?.airingAt < now)) return;
  // How many episodes can still air (if not known cap to 99999)
  const max = Math.max((media.episodes || 99999) - media.nextAiringEpisode.episode, 0);
  const weeksBehind = Math.min(Math.ceil((now - media.nextAiringEpisode.airingAt) / weekInSeconds), max);
  if (weeksBehind === max) {
    media.nextAiringEpisode = null;
  } else {
    media.nextAiringEpisode.airingAt += weekInSeconds * weeksBehind;
    media.nextAiringEpisode.episode += weeksBehind;
  }
}

export const byNextAiring = (a, b) => a.media.nextAiringEpisode.airingAt - b.media.nextAiringEpisode.airingAt;

function parseCurrentlyWatching(res) {
  const lists = [];
  const splitCount = 5;
  const now = Date.now() / 1000;

  for (const [type, row] of Object.entries(res.data.data)) {
    for (const { name, entries } of row.lists) {
      const airing = [];
      const list = { name, href: `/current/${type}?list=${encodeURIComponent(name)}`, entries: [] };
      entries.sort((a, b) => b.updatedAt - a.updatedAt);
      for (const entry of entries) {
        skipAiredEpisodes(entry.media, now);
        if (entry.media.nextAiringEpisode) airing.push(entry);
        else list.entries.push(entry);
      }

      airing.sort(byNextAiring);

      // Many airing entries get their own reel
      if (airing.length < splitCount) list.entries.unshift(...airing);
      else lists.push({ name: name + " (Airing)", href: `/current/${type}?status=RELEASING`, entries: airing });

      if (list.entries.length) lists.push(list);
    }
  }

  return lists;
}
