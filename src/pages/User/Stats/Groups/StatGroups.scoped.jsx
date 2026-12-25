import { useParams, useSearchParams } from "@solidjs/router";
import { createEffect, createMemo, createSignal, on, onCleanup, Show, untrack } from "solid-js";
import { queries } from "@/api/api.js";
import { setUserStatsSort, userStatsSort } from "@/state/globalState.js";
import { useResponsive, useUser } from "@/state/providers.js";
import { StatGroupItems } from "./StatGroupItems.scoped.jsx";
import { SortHeaderButtons } from "@/pages/User/Stats/SortHeaderButtons.scoped.jsx";
import { createAnilistFetcher, sendAnilistFetcher } from "@/api/fetcherUtils.js";
import { createCleanUpAbortController } from "@/utils/abortUtils.js";
import { LoaderCircle } from "@/components/LoaderCircle.scoped.jsx";
import { FilterSearchInput, MobileSearchBar } from "@/components/filters/FilterLayout.scoped.jsx";
import { arrayUtils } from "@/utils/utils.js";
import UserMediaStatGroupsWorker from "@/workers/user-media-stat-groups.js?worker";
import "./StatGroups.scoped.css";
import { createPageLoading } from "@/state/pageHeight";

// Same limit as the tag filter of the user media list
const MIN_TAG_RANK = 50;

const maxScores = {
  POINT_100: 100,
  POINT_10_DECIMAL: 10,
  POINT_10: 10,
  POINT_5: 5,
  POINT_3: 3,
};

export function StatGroups(props) {
  const params = useParams();
  const [searchParams] = useSearchParams();
  const { user } = useUser();

  const [userGroupsData, setUserGroupsData] = createSignal();
  const [searchMatches, setSearchMatches] = createSignal(null);
  const search = () => decodeURIComponent(arrayUtils.wrapToArray(searchParams.q).at(-1) || "").trim();
  const worker = new UserMediaStatGroupsWorker();
  onCleanup(() => worker.terminate());

  const [userListLoading, setUserListLoading] = createSignal(false);
  const [groupsCalculating, setGroupsCalculating] = createSignal(false);
  createPageLoading(() => groupsCalculating() || (userListLoading() && userGroupsData()?.type !== params.type));
  const userListController = createCleanUpAbortController();
  let userListFetcher;
  // Each post has its own media, so a late result of an older post can't take media from a newer list
  let requestId = 0;
  let mediaById = {};
  let mediaModified;
  worker.onmessage = ({ data }) => {
    if (data.requestId !== requestId) return;
    setSearchMatches(data.matches);
    if (!data.started) return;
    data.modified = mediaModified;
    for (const set of [data.started, data.planned]) {
      for (const group of set.groups) group.media = group.mediaIds.map(id => mediaById[id]);
    }
    setUserGroupsData(data);
    setGroupsCalculating(false);
  };

  let previousUserName;
  createEffect(() => {
    const signal = userListController.abortAndRenew();
    const type = params.type;
    const group = props.group;
    if (previousUserName !== user().name) setUserGroupsData(undefined);
    previousUserName = user().name;
    userListFetcher = createAnilistFetcher(queries.anilistUserMediaList, { userName: user().name, type: type.toUpperCase() }, signal);

    sendAnilistFetcher(userListFetcher, {
      name: "Anilist user media page",
      sessionCache: false,
      onFetch: () => userListController.disable(),
      onStart: () => setUserListLoading(true),
      onStop: () => setUserListLoading(false),
      setValue: (res, { fetcher: f }) => {
        if (f.cacheKey !== userListFetcher.cacheKey) return;
        const collection = res.data.data.MediaListCollection;
        mediaById = {};
        mediaModified = res.modified;
        const entries = [];
        // Custom lists repeat the entries of the status lists, and entries hidden from the status lists are only in the custom lists
        for (const list of collection.lists) {
          for (const entry of list.entries) {
            const { media } = entry;
            if (mediaById[media.id]) continue;
            mediaById[media.id] = media;
            const groups = [];
            if (group === "genre") {
              for (const genre of media.genres) groups.push({ name: genre });
            } else if (group === "tag") {
              for (const tag of media.tags) {
                if (tag.rank > MIN_TAG_RANK) groups.push({ name: tag.name });
              }
            } else if (group === "studio") {
              for (const studio of media.studios.edges) {
                if (studio.isMain) groups.push({ name: studio.node.name, id: studio.node.id });
              }
            }
            entries.push({
              id: media.id,
              status: entry.status,
              score: entry.score || 0,
              progress: entry.progress || 0,
              repeat: entry.repeat || 0,
              episodes: media.episodes || 0,
              duration: media.duration || 0,
              chapters: media.chapters || 0,
              popularity: media.popularity || 0,
              groups,
            });
          }
        }
        setGroupsCalculating(true);
        worker.postMessage({ entries, maxScore: maxScores[collection.user.mediaListOptions.scoreFormat] ?? 10, type, group, search: untrack(search), requestId: ++requestId });
      }
    });
  });

  createEffect(on(search, value => worker.postMessage({ search: value, requestId }), { defer: true }));

  return (
    <div class="groups-container" classList={{ loading: userGroupsData()?.type !== params.type }}>
      <LoaderCircle scoped class="loader-circle" />
      <Show when={userGroupsData()}>
        <StatGroupList title={props.title} group={props.group} userName={user().name} type={userGroupsData().type} maxScore={userGroupsData().maxScore} searchMatches={searchMatches()} started={userGroupsData().started} planned={userGroupsData().planned} modified={userGroupsData().modified} />
      </Show>
    </div>
  );
}

function StatGroupList(props) {
  const { isMobilLarge } = useResponsive();
  const [section, setSection] = createSignal();
  const planned = () => userStatsSort() === "planned";
  const metric = () => {
    if (userStatsSort() === "progress") return props.type === "anime" ? "minutesWatched" : "chaptersRead";
    return planned() ? "count" : userStatsSort();
  };
  const groupSet = () => planned() ? props.planned : props.started;
  // The shown groups are the same objects as the sorted groups, so the virtual grid keeps their cards rendered while searching
  const shownGroups = createMemo(() => {
    const groups = groupSet().sorted[metric()];
    return props.searchMatches ? groups.filter(group => props.searchMatches.has(group.name)) : groups;
  });

  return (
    <section class="groups" ref={setSection}>
      <div class="section-header">
        <h2>{props.title}</h2>
        <div class="settings">
          <SortHeaderButtons type={props.type} planned state={userStatsSort()} setState={setUserStatsSort} />
        </div>
      </div>
      <Show when={isMobilLarge()} fallback={
        <div class="search">
          <FilterSearchInput scrollTarget={section()} focusShortcut />
        </div>
      }>
        <MobileSearchBar scrollTarget={section()} focusShortcut />
      </Show>
      <Show when={shownGroups().length} fallback={
        <p class="empty">
          <Show when={props.searchMatches} fallback={"No " + props.title.toLowerCase() + "."}>No {props.title.toLowerCase()} match the search.</Show>
        </p>
      }>
        <StatGroupItems group={props.group} type={props.type} userName={props.userName} groups={shownGroups()} totals={groupSet().totals} metric={metric()} maxScore={props.maxScore} planned={planned()} modified={props.modified} />
      </Show>
    </section>
  );
}
