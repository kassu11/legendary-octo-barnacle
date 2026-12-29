import { batch, createEffect, createMemo, createRenderEffect, createRoot, createSignal, untrack } from "solid-js";
import { createLocalStorageBooleanSignal, createLocalStorageJsonSignal, createLocalStorageSignal } from "@/utils/localStorageUtils";
import { deleteIndexDBValue, setIndexedDBValue } from "@/utils/indexedDBUtils";
import { createOneTimeSessionStorageJsonSignal, createOneTimeSessionStorageSignal, getOrInsertSessionStorageInt, getSessionStorageJson, setSessionStorageJson } from "@/utils/sessionStorageUtils";
import { createAnilistFetcher, sendAnilistFetcher } from "@/api/fetcherUtils";
import { queries } from "@/api/api";
import { setFetcherValueToStorage } from "@/utils/storageUtils";
import { createStore, reconcile } from "solid-js/store";

export const tabTime = getOrInsertSessionStorageInt("LOB-session-time", new Date().getTime());
export const [onReloadedView, setOnReloadedView] = createSignal(sessionStorage.getItem("LOB-reloaded") === "true");
sessionStorage.removeItem("LOB-reloaded");
// True after back and forward navigation and page reloads, where the browser restores the scroll position
const pageLoadType = performance.getEntriesByType("navigation")[0]?.type;
export const [historyNavigation, setHistoryNavigation] = createSignal(pageLoadType === "reload" || pageLoadType === "back_forward");
window.addEventListener("popstate", () => setHistoryNavigation(true));

// Markdown shows AniList links as cards that read this store. The entries are empty while they are loading, and undefined when they aren't found
export const [linkedEntries, storeLinkedEntries] = createStore({ media: {}, character: {}, staff: {}, studio: {} });
const linkedEntryFetchers = {
  media: ids => createAnilistFetcher(queries.anilistGetMediasWithIds(ids.length), { id_in: ids }),
  character: ids => createAnilistFetcher(queries.anilistGetCharacterIds(ids.length), { ids }),
  staff: ids => createAnilistFetcher(queries.anilistGetStaffWithIds(ids.length), { ids }),
  studio: ids => createAnilistFetcher(queries.anilistGetStudiosWithIds(ids.length), { ids }),
};
const requestedLinks = new Set();
export const fetchLinkedEntries = texts => {
  const requests = { media: [], character: [], staff: [], studio: [] };
  for (const text of texts) {
    for (const [, page, id] of text?.matchAll(/anilist\.co\/(anime|manga|character|staff|studio)\/(\d{1,9})(?!\d)/g) ?? []) {
      const type = page === "anime" || page === "manga" ? "media" : page;
      const link = type + Number(id);
      if (requestedLinks.has(link)) continue;
      requestedLinks.add(link);
      requests[type].push(Number(id));
    }
  }

  for (const [type, ids] of Object.entries(requests)) {
    if (!ids.length) continue;
    batch(() => ids.forEach(id => storeLinkedEntries(type, id, {})));
    const missingIds = new Set(ids);

    sendAnilistFetcher(linkedEntryFetchers[type](ids), {
      name: "Anilist linked " + type,
      setValue: res => batch(() => {
        for (const page of Object.values(res.data.data)) {
          for (const entry of Object.values(page)[0]) {
            missingIds.delete(entry.id);
            storeLinkedEntries(type, entry.id, { data: entry, modified: res.modified });
          }
        }
      }),
      onStop: () => batch(() => missingIds.forEach(id => storeLinkedEntries(type, id, undefined))),
    });
  }
};

export const [authUserData, setAuthUserData] = createLocalStorageJsonSignal("LOB-authed-used-data");
export const [allActiveTokens, setAllActiveTokens] = createOneTimeSessionStorageJsonSignal("LOB-tokens", {});
export const [token2, setToken2] = createOneTimeSessionStorageSignal("LOB-token");

export const authedUserId = createRoot(() => createMemo(() => authUserData()?.data.id));
export const [mainLoadingCount, setMainLoadingCount] = createSignal(0);
const [mainNavigationHiddenSignal, setMainNavigationHiddenSignal] = createSignal(false);
export const mainNavigationHidden = mainNavigationHiddenSignal;
// The page has an empty space for the main navigation at its top, so it can't stay hidden there
const MAIN_NAVIGATION_HEIGHT = 48;
export const setMainNavigationHidden = hidden => setMainNavigationHiddenSignal(wasHidden => hidden && window.scrollY > (wasHidden ? MAIN_NAVIGATION_HEIGHT : 200));
// Set keepOnNextScroll before a scroll that should leave the main navigation visible or hidden, as it was
export const mainNavigationScroll = { keepOnNextScroll: false };
export const [mediaPageAnilistData, setMediaPageAnilistData] = createSignal(undefined, { equals: false });
// The AniList media page clears its data when it is left, so the last data is kept for the MyAnimeList page of the same media
let lastMediaPageAnilistData;
createRoot(() => createRenderEffect(() => lastMediaPageAnilistData = mediaPageAnilistData() ?? lastMediaPageAnilistData));
export const getLastMediaPageAnilistData = () => lastMediaPageAnilistData;
// Media made with malMediaToAnilist. Links to the MyAnimeList media page set it, so the page shows it before its own data has loaded
export const [mediaPageMalPreload, setMediaPageMalPreload] = createSignal();

// "none", "format", "season" or "year"
export const [searchPageGroupBy, setSearchPageGroupBy] = createLocalStorageSignal("LOB-group-by", "none");
export const [searchPageGroupSeasonalBy, setSearchPageGroupSeasonalBy] = createLocalStorageSignal("LOB-group-seasons-by", "format");
export const [searchPageGroupTBABy, setSearchPageGroupTBABy] = createLocalStorageSignal("LOB-group-tba-by", "none");
// "cards" or "rows"
export const [searchPageCardStyle, setSearchPageCardStyle] = createLocalStorageSignal("LOB-search-card-style", "cards");
export const [userMediaListCardStyle, setUserMediaListCardStyle] = createLocalStorageSignal("LOB-user-media-list-card-style", "cards");
export const [currentMediaListCardStyle, setCurrentMediaListCardStyle] = createLocalStorageSignal("LOB-current-media-list-card-style", "cards");
// "themes", "cards" or "rows"
export const [artistPageCardStyle, setArtistPageCardStyle] = createLocalStorageSignal("LOB-artist-card-style", "themes");
// "users", "cards" or "rows"
export const [comparePageCardStyle, setComparePageCardStyle] = createLocalStorageSignal("LOB-compare-card-style", "users");
// Favourites tab that opens when the favourites url has no type. The last opened tab is saved here
export const [userFavouritesType, setUserFavouritesType] = createLocalStorageSignal("LOB-user-favourites-type", "anime");
// Stats page that opens from the profile navigation. The last opened media type and stats page are saved here
export const [userStatsType, setUserStatsType] = createLocalStorageSignal("LOB-user-stats-type", "anime");
export const [userStatsPage, setUserStatsPage] = createLocalStorageSignal("LOB-user-stats-page", "overview");
// "count", "progress" (hours watched or chapters read), "meanScore" or "planned". The staff and voice actor pages don't have planned
export const [userStatsSort, setUserStatsSort] = createLocalStorageSignal("LOB-user-stats-sort", "count");
// "media" or "characters"
export const [userStatsVoiceActorView, setUserStatsVoiceActorView] = createLocalStorageSignal("LOB-user-stats-voice-actor-view", "media");
// Metrics of the stats overview charts: "count", "progress" or "meanScore". The score chart doesn't have meanScore
export const [userStatsScoreMetric, setUserStatsScoreMetric] = createLocalStorageSignal("LOB-user-stats-score-metric", "count");
export const [userStatsLengthMetric, setUserStatsLengthMetric] = createLocalStorageSignal("LOB-user-stats-length-metric", "count");
export const [userStatsReleaseYearMetric, setUserStatsReleaseYearMetric] = createLocalStorageSignal("LOB-user-stats-release-year-metric", "count");
export const [userStatsStartYearMetric, setUserStatsStartYearMetric] = createLocalStorageSignal("LOB-user-stats-start-year-metric", "count");
export const [userStatsSeasonMetric, setUserStatsSeasonMetric] = createLocalStorageSignal("LOB-user-stats-season-metric", "count");
export const [userStatsMangaUnit, setUserStatsMangaUnit] = createLocalStorageSignal("LOB-user-stats-manga-unit", "chaptersRead");
export const [userStatsIncludeRepeats, setUserStatsIncludeRepeats] = createLocalStorageBooleanSignal("LOB-user-stats-include-repeats", true);
// Small screens show only the main numbers of the stats overview before this is turned on
export const [userStatsShowMore, setUserStatsShowMore] = createLocalStorageBooleanSignal("LOB-user-stats-show-more", false);
// { id, name, avatar, color } of the profiles opened after the page load, in the order they are switched
export const [visitedProfiles, setVisitedProfiles] = createSignal([]);
// Scrolling down hides the profile switcher when it is not pinned
export const [profileSwitcherPinned, setProfileSwitcherPinned] = createLocalStorageBooleanSignal("LOB-profile-switcher-pinned", false);
export const [userMediaListAutoSave, setUserMediaListAutoSave] = createLocalStorageBooleanSignal("LOB-user-media-list-auto-save", false);
export const [voiceActorLanguages, setVoiceActorLanguages] = createLocalStorageJsonSignal("LOB-voice-actor-languages", ["Japanese"]);
export const [cachedUserInfos, setCachedUserInfos] = createLocalStorageJsonSignal("LOB-media-search-user-cache", {}, { equals: false });
// Anime and manga id sets of the users that the media filters use, by lowercase user name
export const [usersMediaIds, setUsersMediaIds] = createSignal({}, { equals: false });
export const [settingsShowDevBranch, setSettingsShowDevBranch] = createLocalStorageBooleanSignal("LOB-settings-debug-branch");
// { theme, video, queue, href }: queue is the list of { theme, href } that plays in sequence, href opens the theme on its themes page
export const [themePlayerTrack, setThemePlayerTrack] = createSignal();
// "small", "medium" or "full"
export const [themePlayerSize, setThemePlayerSize] = createLocalStorageSignal("LOB-theme-player-size", "small");

export const logoutUser = () => {
  deleteIndexDBValue("tokens", `anilist-${untrack(authedUserId)}`);
  batch(() => {
    setToken2(null);
    setAuthUserData(null);
    setGlobalEdits(reconcile({ media: {} }));
  });
};

// Cached responses are not refetched after every reload, so edits have to outlive the page to keep hiding stale cache data.
// Lists apply these edits on top of their cached data, so the edits replace the cached data without a refetch.
// Each edit is { data, modified } like a fetcher response. Deleted entries have null data
const [globalEdits, setGlobalEdits] = createStore(getSessionStorageJson("LOB-global-edits", { media: {} }));
export { globalEdits };
// The whole edit is replaced, so readers that track only the media id also see edits to nested fields like the dates
export const storeGlobalEditedMedia = (mediaId, entry) => setGlobalEdits("media", { [mediaId]: { data: entry, modified: Date.now() } });
createRoot(() => {
  createEffect(() => setSessionStorageJson("LOB-global-edits", globalEdits));
});
// Edits from before the last reload are only newer than responses that were fetched before them.
// Fresh responses can have newer edits from other devices that the old edit would hide. Responses without a time (preloaded data) always get the edit
export const mediaEditNewerThan = (mediaId, modified) => {
  const edit = globalEdits.media[mediaId];
  if (edit && (edit.modified > tabTime || !(edit.modified <= modified))) return edit.data;
};

// Home activity feeds that are not currently open can still have these activities inside their cache
const deletedActivityIds = new Set(getSessionStorageJson("LOB-deleted-activity-ids", []));
export const isDeletedActivity = id => deletedActivityIds.has(id);
export const addDeletedActivityId = id => {
  deletedActivityIds.add(id);
  setSessionStorageJson("LOB-deleted-activity-ids", [...deletedActivityIds]);
};

export const storeAccessToken = async (token, expires) => {
  setToken2(token || null);
  const fetcher = createAnilistFetcher(queries.currentUser, {});
  sendAnilistFetcher(fetcher, {
    name: "AniList authed user",
    setValue: async (res) => {
      const id = res.data.data.Viewer.id;

      // Because we store what token the user uses, the fetcher can now swap the token to user id
      // This makes it possible to keep your cache, even when tokens update
      setAllActiveTokens(tokens => {
        tokens[`anilist-${id}`] = token;
        tokens[token] = `anilist-${id}`;
        return tokens;
      });

      // Because new token is now linked, if we generate the same fetcher, the token should be swapped with id
      // Store the user data to this tokenless cacheKey
      const fetcherWithoutToken = createAnilistFetcher(queries.currentUser, {});
      res.cacheKey = fetcherWithoutToken.cacheKey;
      setFetcherValueToStorage(res);

      setIndexedDBValue("tokens", {
        data: token,
        expires: new Date().getTime() + expires * 1000,
        modified: new Date(),
      }, `anilist-${id}`);

      batch(() => {
        setAuthUserData({ data: res.data.data.Viewer })
        setToken2(token);
      });
    }
  });
};
