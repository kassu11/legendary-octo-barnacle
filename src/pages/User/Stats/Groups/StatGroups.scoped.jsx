import { useParams, useSearchParams } from "@solidjs/router";
import { batch, createEffect, createMemo, createSignal, on, onCleanup, Show, untrack, useContext } from "solid-js";
import { queries } from "@/api/api.js";
import { setUserStatsSort, userStatsIncludeRepeats, userStatsMangaUnit, userStatsSort } from "@/state/globalState.js";
import { useUser } from "@/state/providers.js";
import { StatGroupItems } from "./StatGroupItems.scoped.jsx";
import { StatsYearsContext } from "@/pages/User/Stats/StatsYearsContext.js";
import { SortHeaderButtons } from "@/pages/User/Stats/SortHeaderButtons.scoped.jsx";
import { createAnilistFetcher, sendAnilistFetcher } from "@/api/fetcherUtils.js";
import { createCleanUpAbortController } from "@/utils/abortUtils.js";
import { LoaderCircle } from "@/components/LoaderCircle.scoped.jsx";
import { arrayUtils } from "@/utils/utils.js";
import { STATS_FILTER_PARAMS, statsUserColor } from "@/utils/userStatsUtils.js";
import UserMediaStatGroupsWorker from "@/workers/user-media-stat-groups.js?worker";
import "./StatGroups.scoped.css";
import { applyMediaListEdits } from "@/state/mediaListEdits.js";
import { createPageLoading } from "@/state/pageHeight";
import { createDelayedLoading } from "@/hooks/createDelayedLoading.js";

export function StatGroups(props) {
  const params = useParams();
  const [searchParams] = useSearchParams();
  const { user } = useUser();
  const { setStartedYears } = useContext(StatsYearsContext);
  const name = createMemo(() => user().name);

  const [userGroupsData, setUserGroupsData] = createSignal();
  const [userListData, setUserListData] = createSignal();
  const [searchMatches, setSearchMatches] = createSignal(null);
  const search = () => decodeURIComponent(arrayUtils.wrapToArray(searchParams.q).at(-1) || "").trim();
  const worker = new UserMediaStatGroupsWorker();
  onCleanup(() => worker.terminate());

  const [userListLoading, setUserListLoading] = createSignal(false);
  const [groupsCalculating, setGroupsCalculating] = createSignal(false);
  const groupsOutdated = () => userGroupsData()?.type !== params.type || userGroupsData().userName.toLowerCase() !== params.name.toLowerCase();
  createPageLoading(() => groupsCalculating() || (userListLoading() && groupsOutdated()));
  const loaderVisible = createDelayedLoading(() => groupsOutdated() && (!!userGroupsData() || userListLoading() || groupsCalculating()));
  const userListController = createCleanUpAbortController();
  let userListFetcher;
  let requestId = 0;
  let mediaById;
  worker.onmessage = ({ data }) => {
    if (data.requestId !== requestId) return;
    if (!data.started) return setSearchMatches(data.matches);
    for (const set of [data.started, data.planned]) {
      for (const group of set.groups) group.media = group.mediaIds.map(id => mediaById[id]);
    }
    batch(() => {
      setSearchMatches(data.matches);
      setUserGroupsData(data);
      setStartedYears(data.startedYears);
      setGroupsCalculating(false);
    });
  };

  createEffect(() => {
    const signal = userListController.abortAndRenew();
    const type = params.type;
    const userName = name();
    const previousCacheKey = userListFetcher?.cacheKey;
    userListFetcher = createAnilistFetcher(queries.anilistUserMediaList, { userName, type: type.toUpperCase() }, signal);
    const fetcher = userListFetcher;
    if (previousCacheKey !== userListFetcher.cacheKey) {
      requestId++;
      setUserListData(undefined);
      setGroupsCalculating(false);
    }

    sendAnilistFetcher(userListFetcher, {
      name: "Anilist user media page",
      sessionCache: false,
      onFetch: () => userListController.disable(),
      onStart: () => setUserListLoading(true),
      onStop: () => {
        setUserListLoading(false);
        // The groups of the previous user are kept only until the list of this user is loaded or it fails to load
        if (fetcher === userListFetcher && !userListData()) setUserGroupsData(undefined);
      },
      setValue: (res, { fetcher: f }) => {
        if (f.cacheKey !== userListFetcher.cacheKey) return;
        setUserListData({ collection: res.data.data.MediaListCollection, modified: res.modified, type, userName, userColor: statsUserColor(user()) });
      }
    });
  });

  // The router creates new arrays for the params on every url change, and the string keeps a search from changing the filters
  const filtersJson = createMemo(() => JSON.stringify(Object.fromEntries(STATS_FILTER_PARAMS.map(name => [name, arrayUtils.wrapToArray(searchParams[name]).filter(Boolean)]))));
  const filters = createMemo(() => JSON.parse(filtersJson()));
  const editedListData = createMemo(() => {
    const data = userListData();
    return data && { ...data, collection: applyMediaListEdits(data.collection, data.modified, data.type) };
  });
  let sentCollection;
  createEffect(() => {
    if (!editedListData()) return;
    const { collection, ...request } = editedListData();
    const message = { ...request, group: props.group, filters: filters(), includeRepeats: userStatsIncludeRepeats(), search: untrack(search), requestId: ++requestId };
    if (collection !== sentCollection) {
      message.data = sentCollection = collection;
      mediaById = {};
      for (const list of collection.lists) {
        for (const { media } of list.entries) mediaById[media.id] = media;
      }
    }
    setGroupsCalculating(true);
    worker.postMessage(message);
  });

  createEffect(on(search, value => worker.postMessage({ search: value, requestId }), { defer: true }));

  return (
    <div class="groups-container" classList={{ loading: loaderVisible() }} style={{ "--user-color": userGroupsData()?.userColor }}>
      <LoaderCircle scoped class="loader-circle" />
      <Show when={userGroupsData()}>
        <StatGroupList title={props.title} group={props.group} source={userGroupsData()} type={userGroupsData().type} maxScore={userGroupsData().maxScore} searchMatches={searchMatches()} started={userGroupsData().started} planned={userGroupsData().planned} modified={userGroupsData().modified} />
      </Show>
    </div>
  );
}

function StatGroupList(props) {
  const planned = () => userStatsSort() === "planned";
  const metric = () => {
    if (userStatsSort() === "progress") return props.type === "anime" ? "minutesWatched" : userStatsMangaUnit();
    return planned() ? "count" : userStatsSort();
  };
  const groupSet = () => planned() ? props.planned : props.started;
  // The shown groups are the same objects as the sorted groups, so the virtual grid keeps their cards rendered while searching
  const shownGroups = createMemo(() => {
    const groups = groupSet().sorted[metric()];
    return props.searchMatches ? groups.filter(group => props.searchMatches.has(group.name)) : groups;
  });

  return (
    <section class="groups">
      <div class="section-header">
        <h2>{props.title}</h2>
        <div class="settings">
          <SortHeaderButtons type={props.type} mangaUnit={userStatsMangaUnit()} planned state={userStatsSort()} setState={setUserStatsSort} />
        </div>
      </div>
      <Show when={shownGroups().length} fallback={
        <p class="empty">
          <Show when={props.searchMatches} fallback={"No " + props.title.toLowerCase() + "."}>No {props.title.toLowerCase()} match the search.</Show>
        </p>
      }>
        <StatGroupItems group={props.group} source={props.source} type={props.type} mangaUnit={userStatsMangaUnit()} groups={shownGroups()} totals={groupSet().totals} metric={metric()} maxScore={props.maxScore} planned={planned()} modified={props.modified} />
      </Show>
    </section>
  );
}
