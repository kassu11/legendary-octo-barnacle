import { useParams, useSearchParams } from "@solidjs/router";
import { batch, createEffect, createMemo, createSignal, mapArray, Match, onCleanup, Show, Switch } from "solid-js";
import { unwrap } from "solid-js/store";
import { authedUserId, authUserData, comparePageCardStyle, globalEdits, mediaEditNewerThan, setCachedUserInfos, setComparePageCardStyle } from "@/state/globalState.js";
import CompareMediaListWorker from "@/workers/compare-media-list.js?worker";
import "./CompareIndex.scoped.css";
import { queries } from "@/api/api.js";
import { arrayUtils, numberUtils } from "@/utils/utils.js";
import { capitalize } from "@/utils/formatUtils.js";
import { createAnilistFetcher, sendAnilistFetcher } from "@/api/fetcherUtils.js";
import { createCleanUpAbortController } from "@/utils/abortUtils.js";
import { debouncer } from "@/utils/scheduleUtils.js";
import { addApplicationNotification } from "@/state/notifications.js";
import { MediaCard } from "@/components/media/MediaCard.scoped.jsx";
import { MediaRowCard } from "@/components/media/MediaRowCard.scoped.jsx";
import { MediaUsersCard } from "@/components/media/MediaUsersCard.scoped.jsx";
import { CardStyleToggle } from "@/components/search/CardStyleToggle.scoped.jsx";
import { VirtualGrid } from "@/components/VirtualGrid.scoped.jsx";
import { VirtualList } from "@/components/VirtualList.scoped.jsx";
import { CompareSearchControls } from "./CompareSearchControls.scoped.jsx";
import { createPageLoading } from "@/state/pageHeight";
import { setPageTitle } from "@/utils/setPageTitle";

const SKELETON_CARDS = Array(20).fill(undefined);

export default function ComparePage() {
  const [searchParams, _setSearchParams] = useSearchParams();
  const params = useParams();
  // { collection, modified } by type and lowercase user name
  const [userListsData, setUserListsData] = createSignal({ anime: {}, manga: {} }, { equals: false });
  const [userListsLoading, setUserListsLoading] = createSignal(0);
  const [listData, setListData] = createSignal(undefined);
  const [loading, setLoading] = createSignal(true);

  const setSearchParams = options => {
    _setSearchParams(options, { replace: true });
  };
  const multiParam = name => () => arrayUtils.wrapToArray(searchParams[name]).filter(Boolean);
  const search = () => decodeURIComponent(arrayUtils.wrapToArray(searchParams.q).at(-1) || "");
  const excludedUsers = multiParam("exclude");
  const comparedUsers = createMemo(() => {
    const excludedNames = new Set(excludedUsers().map(name => name.toLowerCase()));
    const names = new Map();
    for (const name of multiParam("user")()) {
      if (!excludedNames.has(name.toLowerCase())) names.set(name.toLowerCase(), name);
    }
    return [...names.values()];
  });
  const usersNeeded = () => Math.min(numberUtils.parse(searchParams.reviewsNeeded, comparedUsers().length) || comparedUsers().length, comparedUsers().length);
  const format = multiParam("format");
  const status = multiParam("status");
  const genre = multiParam("genre");
  const countryOfOrigin = multiParam("countryOfOrigin");
  const isAdult = () => searchParams.isAdult;
  const year = multiParam("year");
  const startedYear = multiParam("startedYear");
  const completedYear = multiParam("completedYear");
  const privateFilter = () => searchParams.private;
  const notesFilter = () => searchParams.notes;
  const rewatchedFilter = () => searchParams.repeat;
  const startDateFilter = () => searchParams.startDate;
  const endDateFilter = () => searchParams.endDate;
  const scoreFilter = () => searchParams.score;
  const sortParam = multiParam("sort");
  const sort = () => sortParam().length ? sortParam() : ["score"];
  const userStatus = multiParam("userStatus");
  const studio = multiParam("studio");
  const tag = multiParam("tag");

  const fetchedUserNames = createMemo(() => [...new Set([...comparedUsers(), ...excludedUsers()].map(name => name.toLowerCase()))]);

  createMemo(mapArray(fetchedUserNames, userName => {
    const userListController = createCleanUpAbortController();
    let userListFetcher;
    createEffect(() => {
      const signal = userListController.abortAndRenew();
      const type = params.type;

      userListFetcher = createAnilistFetcher(queries.anilistUserMediaList, { userName, type: type.toUpperCase() }, signal);

      sendAnilistFetcher(userListFetcher, {
        name: "Anilist user media list",
        sessionCache: false,
        onFetch: () => userListController.disable(),
        onStart: () => setUserListsLoading(count => count + 1),
        onStop: () => setUserListsLoading(count => count - 1),
        onError: async res => {
          if (!res || Error.isError(res)) return;
          const { errors } = await res.json().catch(() => ({}));
          if (errors?.some(error => error.status === 404)) {
            addApplicationNotification({ type: "info", message: `Anilist did not find a valid user with a name: "${userName}".`, duration: 10_000 });
            setSearchParams({
              user: arrayUtils.wrapToArray(searchParams.user).filter(name => name.toLowerCase() !== userName),
              exclude: arrayUtils.wrapToArray(searchParams.exclude).filter(name => name.toLowerCase() !== userName),
            });
          } else {
            addApplicationNotification({ type: "error", message: `Anilist errored with a status code: ${res.status}.`, duration: 10_000 });
          }
        },
        setValue: (res, { fetcher: f }) => {
          if (f.cacheKey !== userListFetcher.cacheKey) return;
          const collection = res.data.data.MediaListCollection;
          const { id, name, avatar } = collection.user;
          batch(() => {
            setUserListsData(data => {
              data[type][userName] = { collection, modified: res.modified };
              return data;
            });
            setCachedUserInfos(infos => {
              infos[id] = { name, avatar: avatar.large };
              return infos;
            });
          });
        }
      });
    });
  }));

  const contentLoading = () => loading() || (userListsLoading() > 0 && fetchedUserNames().some(name => !userListsData()[params.type][name]));
  createPageLoading(contentLoading);

  // The session edits of the viewer are applied on top of the cached list, so the cards show the edits without a refetch
  const viewerCollection = createMemo(() => {
    const viewerList = userListsData()[params.type][authUserData()?.data.name.toLowerCase()];
    if (!viewerList || viewerList.collection.user.id !== authedUserId()) return;
    const { collection, modified } = viewerList;

    const listedIds = new Set();
    const lists = [];
    for (const list of collection.lists) {
      const entries = [];
      for (const entry of list.entries) {
        const edit = mediaEditNewerThan(entry.media?.id, modified);
        if (edit === undefined) {
          entries.push(entry);
          continue;
        }
        listedIds.add(entry.media.id);
        if (edit) entries.push({ ...entry, ...unwrap(edit), media: entry.media });
      }
      lists.push({ ...list, entries });
    }

    const addedEntries = [];
    for (const mediaId in globalEdits.media) {
      const edit = mediaEditNewerThan(mediaId, modified);
      if (edit?.media?.type === params.type.toUpperCase() && !listedIds.has(+mediaId)) addedEntries.push({ ...unwrap(edit) });
    }
    lists.push({ entries: addedEntries });

    return { ...collection, lists };
  });

  const loadedCollections = names => {
    const collections = [];
    for (const name of names) {
      const collection = userListsData()[params.type][name.toLowerCase()]?.collection;
      if (!collection) continue;
      collections.push(collection.user.id === viewerCollection()?.user.id ? viewerCollection() : collection);
    }
    return collections;
  };

  let worker;
  const postToWorker = debouncer(postObject => {
    worker = worker instanceof Worker ? worker : new CompareMediaListWorker();
    worker.postMessage(postObject);
    worker.onmessage = message => {
      batch(() => {
        setLoading(false);
        setListData(message.data);
      });
    };
  });

  createEffect(() => {
    if (!window.Worker) return;

    setLoading(true);
    postToWorker(100, {
      includedLists: loadedCollections(comparedUsers()),
      excludedLists: loadedCollections(excludedUsers()),
      usersNeeded: usersNeeded(),
      search: search(),
      format: format(),
      status: status(),
      genre: genre(),
      countryOfOrigin: countryOfOrigin(),
      startDate: startDateFilter(),
      endDate: endDateFilter(),
      score: scoreFilter(),
      isAdult: isAdult(),
      year: year(),
      startedYear: startedYear(),
      completedYear: completedYear(),
      private: privateFilter(),
      notes: notesFilter(),
      repeat: rewatchedFilter(),
      sort: sort(),
      studio: studio(),
      userStatus: userStatus(),
      tag: tag(),
    });
  });

  onCleanup(() => {
    if (worker instanceof Worker) worker.terminate();
  });

  createEffect(() => setPageTitle(`Compare ${params.type} - LOB`));

  const mediaList = () => listData()?.entries ?? [];
  const shownMedia = () => !mediaList().length && comparedUsers().length && contentLoading() ? SKELETON_CARDS : mediaList();
  const [contentTarget, setContentTarget] = createSignal();

  return (
    <div class="pg-compare">
      <CompareSearchControls
        listData={listData}
        scrollTarget={contentTarget()}
        setSearchParams={setSearchParams}
        users={comparedUsers}
        excludedUsers={excludedUsers}
        usersNeeded={usersNeeded}
        format={format}
        status={status}
        genre={genre}
        countryOfOrigin={countryOfOrigin}
        isAdult={isAdult}
        year={year}
        startedYear={startedYear}
        completedYear={completedYear}
        privateFilter={privateFilter}
        notesFilter={notesFilter}
        rewatchedFilter={rewatchedFilter}
        startDateFilter={startDateFilter}
        endDateFilter={endDateFilter}
        scoreFilter={scoreFilter}
        sort={sort}
        userStatus={userStatus}
        studio={studio}
        tag={tag}
      />
      <div ref={setContentTarget} class="pg-compare-body">
        <div class="list-header">
          <h1>{capitalize(params.type)} <span class="count">{mediaList().length}</span></h1>
          <CardStyleToggle users cardStyle={comparePageCardStyle()} setCardStyle={setComparePageCardStyle} />
        </div>
        <Show when={shownMedia().length} fallback={<p>{comparedUsers().length ? `No ${params.type} found` : "No users selected"}</p>}>
          <div class="results" classList={{ loading: loading() }} style={{ "--compared-users": comparedUsers().length }}>
            <Switch>
              <Match when={comparePageCardStyle() === "users"}>
                <VirtualGrid wide each={shownMedia()}>{media => (
                  <MediaUsersCard showScore showAdult showHaltedStatus showFooter hoverCard quickActions showRepeats showNotes showAdvancedScores media={media} userEntries={media?.mediaEntries} combinedEntry={media && { score: media.score, repeat: media.repeat }} />
                )}</VirtualGrid>
              </Match>
              <Match when={comparePageCardStyle() === "cards"}>
                <VirtualGrid each={shownMedia()}>{media => (
                  <MediaCard showScore showAdult showHaltedStatus showFooter footerTotal hoverCard quickActions otherUsersEntry fetchListEntry ignoreGlobalEdits media={media} mediaListEntry={media && { score: media.score }} />
                )}</VirtualGrid>
              </Match>
              <Match when={comparePageCardStyle() === "rows"}>
                <VirtualList cacheKey={`compare-${params.type}-${comparedUsers().join()}`} each={shownMedia()}>{media => (
                  <MediaRowCard type={params.type} showUserScore otherUsersEntry fetchListEntry ignoreGlobalEdits media={media} mediaListEntry={media && { score: media.score }} />
                )}</VirtualList>
              </Match>
            </Switch>
          </div>
        </Show>
      </div>
    </div>
  );
}
