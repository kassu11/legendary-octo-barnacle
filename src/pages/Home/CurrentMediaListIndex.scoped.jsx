import { createEffect, createMemo, createSignal, Show } from "solid-js";
import { useParams, useSearchParams } from "@solidjs/router";
import "./CurrentMediaListIndex.scoped.css";
import { queries } from "@/api/api.js";
import { createAnilistFetcher, sendAnilistFetcher } from "@/api/fetcherUtils.js";
import { authedUserId, authUserData, setCurrentMediaListCardStyle, token2, currentMediaListCardStyle } from "@/state/globalState.js";
import { createCleanUpAbortController } from "@/utils/abortUtils.js";
import { arrayUtils } from "@/utils/utils.js";
import { fuse } from "@/utils/stringUtils.js";
import { formatMediaStatus } from "@/utils/formatUtils.js";
import { createValueActiveQueries } from "@/utils/activeQueryUtils.js";
import { MediaCard } from "@/components/media/MediaCard.scoped.jsx";
import { MediaRowCard } from "@/components/media/MediaRowCard.scoped.jsx";
import { VirtualGrid } from "@/components/VirtualGrid.scoped.jsx";
import { VirtualList } from "@/components/VirtualList.scoped.jsx";
import { FilterSearchInput } from "@/components/filters/FilterLayout.scoped.jsx";
import { ActiveQueries } from "@/components/filters/ActiveQueries.scoped.jsx";
import { CardStyleToggle } from "@/components/search/CardStyleToggle.scoped.jsx";
import { ListIcon, StatusIcon } from "@/assets/icons.jsx";
import { skipAiredEpisodes } from "@/utils/timeUtils.js";
import { byNextAiring, updateCachedEntry } from "./CurrentWatchingMedia.scoped.jsx";

export function CurrentMediaList() {
  const params = useParams();
  const [searchParams, setSearchParams] = useSearchParams();
  const [currentMediaData, setCurrentMediaData] = createSignal(undefined, { equals: false });
  const [currentMediaLoading, setCurrentMediaLoading] = createSignal(false);

  const controller = createCleanUpAbortController();
  let fetcher;
  createEffect(() => {
    const id = authedUserId();
    if (!token2() || !id) return;

    const signal = controller.abortAndRenew();
    fetcher = createAnilistFetcher(queries.anilistCurrentWachingMedia2, { userId: id, statusIn: ["CURRENT", "REPEATING"] }, signal);

    sendAnilistFetcher(fetcher, {
      name: "Currently watching",
      sessionCache: false,
      onFetch: () => controller.disable(),
      onStart: () => setCurrentMediaLoading(true),
      onStop: () => setCurrentMediaLoading(false),
      setValue: (res, { fetcher: f }) => {
        if (f.cacheKey === fetcher.cacheKey) setCurrentMediaData(res);
      }
    });
  });

  const listParam = () => arrayUtils.wrapToArray(searchParams.list).filter(Boolean);
  const statusParam = () => arrayUtils.wrapToArray(searchParams.status).filter(Boolean);
  const search = () => decodeURIComponent(arrayUtils.wrapToArray(searchParams.q).at(-1) || "");

  // Airing entries come first in the order of their next episode, the rest are the most recently updated first
  const entries = createMemo(() => {
    const res = currentMediaData();
    if (!res) return;

    const now = Date.now() / 1000;
    const searchRegex = fuse(search());
    const mediaIds = new Set();
    const airing = [];
    const others = [];
    for (const list of res.data.data[params.type].lists) {
      if (listParam().length && !listParam().includes(list.name)) continue;
      for (const entry of list.entries) {
        // Custom lists repeat the entries of the status lists
        if (mediaIds.has(entry.media.id)) continue;
        mediaIds.add(entry.media.id);
        if (statusParam().length && !statusParam().includes(entry.media.status)) continue;
        if (searchRegex && !matchesSearch(entry.media, searchRegex)) continue;

        skipAiredEpisodes(entry.media, now);
        if (entry.media.nextAiringEpisode) airing.push(entry);
        else others.push(entry);
      }
    }

    airing.sort(byNextAiring);
    others.sort((a, b) => b.updatedAt - a.updatedAt);
    return airing.concat(others);
  });

  const title = () => listParam().join(", ") || (params.type === "anime" ? "Watching" : "Reading");

  createEffect(() => {
    document.title = `${title()} - LOB`;
  });

  const activeQueries = createMemo(() => [
    ...createValueActiveQueries("list", listParam(), name => ({ description: "List: " + name, icon: ListIcon }), setSearchParams),
    ...createValueActiveQueries("status", statusParam(), status => ({ description: "Status: " + formatMediaStatus(status), icon: StatusIcon }), setSearchParams),
  ]);

  const updateEntry = (mediaId, savedEntry) => {
    updateCachedEntry(currentMediaData(), mediaId, savedEntry);
    setCurrentMediaData(currentMediaData());
  };

  return (
    <div class="current-media-list">
      <div class="header">
        <h1>{title()}</h1>
        <CardStyleToggle cardStyle={currentMediaListCardStyle()} setCardStyle={setCurrentMediaListCardStyle} />
      </div>
      <div class="search">
        <FilterSearchInput focusShortcut />
      </div>
      <ActiveQueries activeQueries={activeQueries()} />
      <Show when={entries()}>
        <Show when={entries().length} fallback={<p class="empty">No entries found</p>}>
          <Show when={currentMediaListCardStyle() === "rows"} fallback={
            <VirtualGrid each={entries()}>{entry => (
              <MediaCard media={entry.media} mediaListEntry={entry} loading={currentMediaLoading()} coverFadeIn showScore hoverCard showDates showAdult showRepeats showNotes showHaltedStatus showFooter showEpisodesBehind showAdvancedScores scoreFormat={authUserData()?.data.mediaListOptions.scoreFormat} progressIncrement quickActions afterMutation={savedEntry => updateEntry(entry.media.id, savedEntry)} afterProgressMutation={savedEntry => updateCachedEntry(currentMediaData(), entry.media.id, savedEntry)} afterDelete={() => updateEntry(entry.media.id)} />
            )}</VirtualGrid>
          }>
            <VirtualList each={entries()}>{entry => (
              <MediaRowCard type={params.type} showDates showProgress showUserScore scoreFormat={authUserData()?.data.mediaListOptions.scoreFormat} media={entry.media} mediaListEntry={entry} afterMutation={savedEntry => updateEntry(entry.media.id, savedEntry)} afterDelete={() => updateEntry(entry.media.id)} />
            )}</VirtualList>
          </Show>
        </Show>
      </Show>
    </div>
  );
}

function matchesSearch(media, searchRegex) {
  return searchRegex.test(media.title.userPreferred)
    || searchRegex.test(media.title.romaji ?? "")
    || searchRegex.test(media.title.english ?? "")
    || searchRegex.test(media.title.native ?? "")
    || media.synonyms?.some(synonym => searchRegex.test(synonym));
}
