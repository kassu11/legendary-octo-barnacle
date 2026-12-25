import { createEffect, createMemo, createSignal, For, Index } from "solid-js";
import { unwrap } from "solid-js/store";
import "./CurrentWatchingMedia.scoped.css";
import { queries } from "@/api/api.js";
import { createAnilistFetcher, sendAnilistFetcher } from "@/api/fetcherUtils.js";
import { authedUserId, globalEdits, mediaEditNewerThan, token2 } from "@/state/globalState.js";
import { createCleanUpAbortController } from "@/utils/abortUtils.js";
import { skipAiredEpisodes } from "@/utils/timeUtils.js";
import { MediaCard } from "@/components/media/MediaCard.scoped.jsx";
import { GridReelAutoFill } from "@/components/ui/GridReelAutoFill.scoped.jsx";
import { SectionHeader } from "@/components/ui/SectionHeader.scoped.jsx";
import { createPageLoading } from "@/state/pageHeight";

export function CurrentWatchingMediaScoped() {
  const [currentMediaData, setCurrentMediaData] = createSignal();
  const currentMediaLists = createMemo(() => currentMediaData() && parseCurrentlyWatching(currentListsWithEdits(currentMediaData())));
  const [currentMediaLoading, setCurrentMediaLoading] = createSignal(false);

  createPageLoading(() => currentMediaLoading() && !currentMediaData());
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
        if (f.cacheKey !== fetcher.cacheKey) return;
        setCurrentMediaData(res);
      }
    });
  });

  return (
    <div class="current-media">
      <Index each={currentMediaLists()}>{list => (
        <section>
          <SectionHeader scoped class="section-header" href={list().href} title={list().name} />
          <GridReelAutoFill scoped class="grid-reel-auto-fill">
            <For each={list().entries}>{entry => (
              <MediaCard media={entry.media} mediaListEntry={entry} modified={currentMediaData().modified} loading={currentMediaLoading()} coverFadeIn showScore hoverCard showDates showAdult showRepeats showNotes showHaltedStatus showFooter hideFooterScore showEpisodesBehind progressIncrement quickActions />
            )}</For>
          </GridReelAutoFill>
        </section>
      )}</Index>
    </div>
  );
}

const STATUS_LIST_NAMES = {
  anime: { CURRENT: "Watching", REPEATING: "Rewatching" },
  manga: { CURRENT: "Reading", REPEATING: "Rereading" },
};
const isCurrentEntry = entry => entry?.status === "CURRENT" || entry?.status === "REPEATING";

// Returns the lists by media type with the session edits applied. Entries that are no longer current are left out and new current entries are added.
// The other edited entries stay the same objects in the same order, the cards show their edits
export function currentListsWithEdits(res) {
  const listsByType = {};
  const listedMediaIds = new Set();
  for (const [type, collection] of Object.entries(res.data.data)) {
    listsByType[type] = collection.lists.map(list => ({
      name: list.name,
      entries: list.entries.filter(entry => {
        listedMediaIds.add(entry.media.id);
        const edit = mediaEditNewerThan(entry.media.id, res.modified);
        return edit === undefined || isCurrentEntry(edit);
      }),
    }));
  }

  for (const mediaId in globalEdits.media) {
    const edit = mediaEditNewerThan(mediaId, res.modified);
    if (!isCurrentEntry(edit) || !edit.media || listedMediaIds.has(+mediaId)) continue;
    const entry = unwrap(edit);
    const type = entry.media.type.toLowerCase();
    const listNames = Object.keys(entry.customLists ?? {}).filter(name => entry.customLists[name]);
    if (!entry.hiddenFromStatusLists) listNames.unshift(STATUS_LIST_NAMES[type][entry.status]);
    for (const name of listNames) {
      let list = listsByType[type].find(list => list.name === name);
      if (!list) listsByType[type].push(list = { name, entries: [] });
      list.entries.push(entry);
    }
  }

  return listsByType;
}

export const byNextAiring = (a, b) => a.media.nextAiringEpisode.airingAt - b.media.nextAiringEpisode.airingAt;

function parseCurrentlyWatching(listsByType) {
  const lists = [];
  const splitCount = 5;
  const now = Date.now() / 1000;

  for (const [type, typeLists] of Object.entries(listsByType)) {
    for (const { name, entries } of typeLists) {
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
