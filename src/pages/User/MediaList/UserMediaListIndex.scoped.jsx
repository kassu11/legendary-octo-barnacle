import { Navigate, useLocation, useParams, useSearchParams } from "@solidjs/router";
import { batch, createEffect, createMemo, createSignal, on, onCleanup, Show, untrack } from "solid-js";
import "./UserMediaListIndex.scoped.css";
import { capitalize } from "@/utils/formatUtils.js";
import UserMediaListWorker from "@/workers/user-media-list.js?worker";
import { UserMediaListContext, useUser } from "@/state/providers.js";
import { debouncer } from "@/utils/scheduleUtils.js";
import { queries } from "@/api/api.js";
import { MediaListContainerScoped } from "./MediaListContainer.scoped.jsx";
import { SearchControlsScoped } from "./SearchControls.scoped.jsx";
import { EditModeBar } from "./EditModeBar.scoped.jsx";
import { createAnilistFetcher, fetcherToFetch, sendAnilistFetcher } from "@/api/fetcherUtils.js";
import { addApplicationNotification } from "@/state/notifications.js";
import { createTimer } from "@/hooks/createTimer.js";
import { formatMSToString } from "@/utils/timeUtils.js";
import { asserts, arrayUtils } from "@/utils/utils.js";
import { unwrap } from "solid-js/store";
import { authedUserId, authUserData, globalEdits, mediaEditNewerThan, setUserMediaListAutoSave, storeGlobalEditedMedia, userMediaListAutoSave, usersMediaIds } from "@/state/globalState";
import { createUsersMediaIdsFetch } from "@/hooks/createUsersMediaIdsFetch.js";
import { createCleanUpAbortController } from "@/utils/abortUtils";
import { COMBINED_LIST } from "@/constants/mediaLists.js";
import { createPageLoading } from "@/state/pageHeight";
import { setPageTitle } from "@/utils/setPageTitle";

// Every entry is its own aliased mutation, so big saves are split into many requests
const SCORE_SAVE_BATCH_SIZE = 10;
const AUTO_SAVE_DELAY = 15_000;
const SAVED_ENTRY_FIELDS = "id mediaId status score advancedScores progress progressVolumes repeat priority private hiddenFromStatusLists customLists notes updatedAt startedAt{year month day} completedAt{year month day}";

export function UserMediaList() {
  const { user } = useUser();
  const params = useParams();
  const location = useLocation();
  const name = createMemo(() => user().name);
  const [userMediaTime, startUserMediaTimer, stopUserMediaTimer] = createTimer();
  const [userMediaData, setUserMediaData] = createSignal(undefined, { equals: false });
  const [userMediaLoading, setUserMediaLoading] = createSignal(false);
  const [listData, setListData] = createSignal({});
  const [listFiltering, setListFiltering] = createSignal(false);
  createPageLoading(() => listFiltering() || (userMediaLoading() && !listData().data));

  createEffect(() => {
    setPageTitle(`${user().name} ${capitalize(params.type)} - LOB`);
  });

  const userMediaController = createCleanUpAbortController();
  let userMediaFetcher;
  createEffect(() => {
    const signal = userMediaController.abortAndRenew();

    const userName = name();
    const type = params.type.toUpperCase();

    if (!userName || !type) return;

    const previousCacheKey = userMediaFetcher?.cacheKey;
    userMediaFetcher = createAnilistFetcher(queries.anilistUserMediaList, { userName, type }, signal);
    if (previousCacheKey !== userMediaFetcher.cacheKey) {
      batch(() => {
        setUserMediaData(undefined);
        setListData({});
      });
    }

    sendAnilistFetcher(userMediaFetcher, {
      name: "Anilist user media page",
      sessionCache: false,
      onFetch: () => userMediaController.disable(),
      onStart: () => {
        startUserMediaTimer();
        setUserMediaLoading(true);
      },
      onStop: time => {
        stopUserMediaTimer(time);
        setUserMediaLoading(false);
      },
      setValue: (res, { fetcher: f }) => {
        if (f.cacheKey !== userMediaFetcher.cacheKey) return;
        setUserMediaData(res);
      }
    });
  });

  const isInList = (entry, list) => list.isCustomList
    ? !!entry.customLists?.[list.name]
    : !entry.hiddenFromStatusLists && list.name === converStatusToListName(entry.status, params.type);

  // Progress increases and auto saved scores pause the list updates, so the edited cards don't move under the pointer. Scrolling resumes them
  const [listUpdatesPaused, setListUpdatesPaused] = createSignal(false);
  const resumeListUpdates = () => setListUpdatesPaused(false);
  window.addEventListener("scroll", resumeListUpdates, { passive: true });
  onCleanup(() => window.removeEventListener("scroll", resumeListUpdates));

  // The session edits of the viewer are applied on top of the cached list, so the list doesn't need a refetch after an edit.
  // Edited entries stay in place in the lists they still belong to, so the indexes of the other entries don't change
  let editedCollectionSource;
  const mediaListCollection = createMemo(previous => {
    const collection = userMediaData()?.data.data.MediaListCollection;
    const modified = userMediaData()?.modified;
    if (listUpdatesPaused() && collection === editedCollectionSource) return previous;
    editedCollectionSource = collection;
    if (!collection || collection.user.id !== authedUserId()) return collection;

    const lists = collection.lists.map(list => ({ ...list, entries: [] }));
    const editedEntries = new Map();
    collection.lists.forEach((list, listIndex) => {
      for (const entry of list.entries) {
        const edit = mediaEditNewerThan(entry.media.id, modified);
        if (edit === undefined) {
          lists[listIndex].entries.push(entry);
          continue;
        }
        if (!editedEntries.has(entry.media.id)) editedEntries.set(entry.media.id, edit && { ...entry, ...unwrap(edit), media: entry.media });
        const editedEntry = editedEntries.get(entry.media.id);
        if (editedEntry && isInList(editedEntry, list)) lists[listIndex].entries.push(editedEntry);
      }
    });

    const addToList = (entry, name, isCustomList) => {
      let list = lists.find(list => list.name === name && list.isCustomList === isCustomList);
      if (!list) lists.push(list = { name, isCustomList, isCompletedList: false, entries: [] });
      if (!list.entries.includes(entry)) list.entries.push(entry);
    };
    const type = params.type.toUpperCase();
    for (const mediaId in globalEdits.media) {
      const edit = mediaEditNewerThan(mediaId, modified);
      const editedEntry = editedEntries.has(+mediaId) ? editedEntries.get(+mediaId) : edit?.media?.type === type && { ...unwrap(edit) };
      if (!editedEntry) continue;
      if (!editedEntry.hiddenFromStatusLists) addToList(editedEntry, converStatusToListName(editedEntry.status, params.type), false);
      for (const [name, enabled] of Object.entries(editedEntry.customLists ?? {})) {
        if (enabled) addToList(editedEntry, name, true);
      }
    }

    return { ...collection, lists };
  });

  const [searchParams, _setSearchParams] = useSearchParams();
  let worker;

  const setSearchParams = (options) => {
    _setSearchParams(options, { replace: true });
  }
  const multiParam = name => () => arrayUtils.wrapToArray(searchParams[name]).filter(Boolean);
  const search = () => decodeURIComponent(arrayUtils.wrapToArray(searchParams.q).at(-1) || "");
  const listParam = multiParam("list");
  // "All" list has the same entries as the other lists, so it is only shown when it is selected
  const isListVisible = name => listParam().length ? listParam().includes(name) : name !== COMBINED_LIST;
  // Old links have the list name in the path
  const legacyListUrl = () => {
    const newSearchParams = new URLSearchParams(location.search);
    newSearchParams.append("list", decodeURIComponent(params.list));
    return `/user/${name()}/${params.type}/list?${newSearchParams}`;
  };
  const format = multiParam("format");
  const status = multiParam("status");
  const genre = multiParam("genre");
  const countryOfOrigin = multiParam("countryOfOrigin");
  const isAdult = () => searchParams.isAdult;
  const year = multiParam("year");
  const season = multiParam("season");
  const seasonYear = multiParam("seasonYear");
  const length = multiParam("length");
  const scoreRange = multiParam("scoreRange");
  const startedYear = multiParam("startedYear");
  const completedYear = multiParam("completedYear");
  const privateFilter = () => searchParams.private;
  const notesFilter = () => searchParams.notes;
  const advancedScoresFilter = () => searchParams.advancedScores;
  const rewatchedFilter = () => searchParams.repeat;
  const startDateFilter = () => searchParams.startDate;
  const endDateFilter = () => searchParams.endDate;
  const scoreFilter = () => searchParams.score;
  const unfinishedFilter = () => searchParams.unfinished;
  const behindFilter = () => searchParams.behind;
  const sortParam = multiParam("sort");
  const sort = () => sortParam().length ? sortParam() : ["score"];
  const sortedByScoreDelta = createMemo(() => sort().some(value => value === "scoreDelta" || value === "scoreDelta_reverse"));
  const userStatus = multiParam("userStatus");
  const studio = multiParam("studio");
  const tag = multiParam("tag");
  const listUser = multiParam("listUser");
  const listUsers = () => listUser().filter(token => token[0] !== "-");
  const excludedListUsers = () => listUser().filter(token => token[0] === "-").map(token => token.slice(1));

  createUsersMediaIdsFetch(
    () => [...listUsers(), ...excludedListUsers()],
    userName => setSearchParams({ listUser: listUser().filter(token => (token[0] === "-" ? token.slice(1) : token).toLowerCase() !== userName) }),
  );

  // The worker keeps the list data, so it is sent only when it changes. The results are indexes to the entries that the worker sent with the data.
  // Reusing the same entry objects lets the cards of the entries that are still in the results stay rendered.
  // The indexes of the results point to the lists of the sent collection
  let sentCollection, sentUserMediaData, sentType, preparedData;
  // Only one filtering runs at a time. Filters that change during it wait for it, and its outdated result isn't rendered
  let workerBusy = false;
  let queuedPostObject;

  const postToWorker = postObject => {
    if (workerBusy) {
      queuedPostObject = postObject;
      return;
    }
    const { collection, userMediaData, ...message } = postObject;
    sentUserMediaData = userMediaData;
    if (collection !== sentCollection || message.type !== sentType) {
      message.data = collection;
      sentCollection = collection;
      sentType = message.type;
    }
    worker = worker instanceof Worker ? worker : new UserMediaListWorker();
    worker.onmessage = receiveFromWorker;
    workerBusy = true;
    setListFiltering(true);
    worker.postMessage(message);
  };

  const receiveFromWorker = ({ data: { prepared, total, lists } }) => {
    workerBusy = false;
    if (prepared) preparedData = prepared;
    if (queuedPostObject) {
      const postObject = queuedPostObject;
      queuedPostObject = undefined;
      postToWorker(postObject);
      return;
    }
    setListFiltering(false);
    if (sentUserMediaData !== untrack(userMediaData)) return;

    const { entries, indecies, studios, tags, startedYears, completedYears } = preparedData;
    setListData({
      data: {
        indecies,
        studios,
        tags,
        startedYears,
        completedYears,
        total,
        lists: lists.map(({ entryIds, ...list }) => ({ ...list, entries: Array.from(entryIds, id => entries[id]) })),
      },
    });
  };

  const updateListInfo = () => {
    if (window.Worker && userMediaData()) {
      // The list waits for the ids of every user in the user filter
      const mediaIds = usersMediaIds();
      let mediaIdIn, mediaIdNotIn;
      for (const name of listUsers()) {
        const ids = mediaIds[name.toLowerCase()]?.[params.type];
        if (!ids) return;
        mediaIdIn = mediaIdIn ? mediaIdIn.union(ids) : ids;
      }
      for (const name of excludedListUsers()) {
        const ids = mediaIds[name.toLowerCase()]?.[params.type];
        if (!ids) return;
        mediaIdNotIn = mediaIdNotIn ? mediaIdNotIn.union(ids) : ids;
      }

      const postObject = {
        userMediaData: userMediaData(),
        collection: mediaListCollection(),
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
        season: season(),
        seasonYear: seasonYear(),
        length: length(),
        scoreRange: scoreRange(),
        startedYear: startedYear(),
        completedYear: completedYear(),
        private: privateFilter(),
        notes: notesFilter(),
        advancedScores: advancedScoresFilter(),
        repeat: rewatchedFilter(),
        unfinished: unfinishedFilter(),
        behind: behindFilter(),
        sort: sort(),
        studio: studio(),
        type: params.type,
        userStatus: userStatus(),
        tag: tag(),
        mediaIdIn,
        mediaIdNotIn,
      };

      postToWorker(postObject);
    }
  }

  createEffect(updateListInfo);

  onCleanup(() => {
    if (worker instanceof Worker) worker.terminate();
  });

  function isOwnProfile() {
    return user().id === authUserData()?.data.id;
  }

  const [editMode, setEditMode] = createSignal(false);
  const [selectedIds, setSelectedIds] = createSignal(new Set());
  // Unsaved scores by media id, shown on the cards until they are saved
  const [pendingScores, setPendingScores] = createSignal(new Map());
  // Auto saved scores are shown on the cards without resorting the list, until the list data is replaced
  const [autoSavedScores, setAutoSavedScores] = createSignal(new Map());
  const shownScores = createMemo(() => autoSavedScores().size ? new Map([...autoSavedScores(), ...pendingScores()]) : pendingScores());
  const [scoresSaving, setScoresSaving] = createSignal(false);

  createEffect(on(listData, () => setAutoSavedScores(new Map()), { defer: true }));

  const changeEditMode = enabled => {
    if (!enabled) resumeListUpdates();
    setEditMode(enabled);
    setSelectedIds(new Set());
    setPendingScores(new Map());
  };
  createEffect(on([name, () => params.type, authedUserId], () => {
    setEditMode(false);
    setSelectedIds(new Set());
    setPendingScores(new Map());
  }, { defer: true }));

  const sentEntry = mediaId => {
    const [listIndex, entryIndex] = listData().data?.indecies[mediaId]?.[0] ?? [];
    return sentCollection?.lists[listIndex]?.entries[entryIndex];
  };
  // Scores saved after the list was sent are only in the edits
  const savedScore = mediaId => {
    const edit = mediaEditNewerThan(mediaId, sentUserMediaData?.modified);
    return edit ? edit.score : sentEntry(mediaId)?.score;
  };

  // Score shown in the score input, empty when the selected entries have different scores
  const selectedScore = createMemo(() => {
    let score;
    for (const mediaId of selectedIds()) {
      const entryScore = pendingScores().get(mediaId) ?? savedScore(mediaId);
      if (score === undefined) score = entryScore;
      else if (score !== entryScore) return "";
    }
    return score ?? "";
  });

  const changeSelectedScores = score => {
    setPendingScores(current => {
      const scores = new Map(current);
      for (const mediaId of selectedIds()) {
        if (savedScore(mediaId) === score) scores.delete(mediaId);
        else scores.set(mediaId, score);
      }
      return scores;
    });
  };

  const saveScores = async (resortList = true, firstBatchOnly = false) => {
    if (scoresSaving() || !pendingScores().size) return;
    setScoresSaving(true);
    const savingFetcher = userMediaFetcher;
    const changes = [...pendingScores()].slice(0, firstBatchOnly ? SCORE_SAVE_BATCH_SIZE : undefined);
    try {
      for (let i = 0; i < changes.length; i += SCORE_SAVE_BATCH_SIZE) {
        const batchChanges = changes.slice(i, i + SCORE_SAVE_BATCH_SIZE);
        const mutation = `mutation{${batchChanges.map(([mediaId, score]) => `m${mediaId}:SaveMediaListEntry(mediaId:${mediaId},score:${score}){${SAVED_ENTRY_FIELDS}}`).join(" ")}}`;
        const res = await fetcherToFetch(createAnilistFetcher(mutation, {}, AbortSignal.timeout(30_000)));
        if (res?.status !== 200) {
          addApplicationNotification({ type: "error", message: "Failed to save the scores", duration: 30_000 });
          return;
        }

        const json = await res.json();
        // The user list could have changed while saving
        if (savingFetcher !== userMediaFetcher) return;

        batch(() => {
          const savedEntries = Object.values(json.data ?? {}).filter(Boolean);
          setListUpdatesPaused(!resortList);
          // The saved entries don't have the media, the list merges them with its own entries. Entries that were added during this session keep their media
          for (const entry of savedEntries) storeGlobalEditedMedia(entry.mediaId, { ...unwrap(globalEdits.media[entry.mediaId]?.data), ...entry });

          if (!resortList) {
            setAutoSavedScores(current => {
              const scores = new Map(current);
              for (const entry of savedEntries) scores.set(entry.mediaId, entry.score);
              return scores;
            });
          }

          setPendingScores(current => {
            const scores = new Map(current);
            // Scores that were changed again during the save stay unsaved
            for (const [mediaId, score] of batchChanges) {
              if (scores.get(mediaId) === score) scores.delete(mediaId);
            }
            return scores;
          });
        });
      }
    } finally {
      setScoresSaving(false);
    }
  };

  const focusScoreInput = () => {
    // Star and smiley scores are radios that share the id with their wrapper, the checked one is the one arrow keys move from
    const scoreInput = document.querySelector("input#edit-mode-score:checked") ?? document.querySelector("input#edit-mode-score");
    scoreInput?.focus();
    if (scoreInput?.type === "number") scoreInput.select();
  };

  const autoSaveScores = debouncer(() => {
    if (userMediaListAutoSave()) saveScores(false);
  });
  createEffect(() => {
    if (!userMediaListAutoSave() || !pendingScores().size || scoresSaving()) return;
    // Saving a batch right away keeps the user from waiting on a long rate limited queue after they stop editing
    if (pendingScores().size > SCORE_SAVE_BATCH_SIZE * 2) saveScores(false, true);
    else autoSaveScores(AUTO_SAVE_DELAY);
  });

  const warnUnsavedScores = e => {
    if (pendingScores().size) e.preventDefault();
  };
  window.addEventListener("beforeunload", warnUnsavedScores);
  onCleanup(() => window.removeEventListener("beforeunload", warnUnsavedScores));

  const [listBody, setListBody] = createSignal();

  return (
    <UserMediaListContext.Provider value={{ isOwnProfile }}>
      <Show when={params.list}>
        <Navigate href={legacyListUrl()} />
      </Show>
      <Show when={editMode()}>
        <EditModeBar
          selectedCount={selectedIds().size}
          unsavedCount={pendingScores().size}
          score={selectedScore()}
          scoreFormat={user().mediaListOptions.scoreFormat}
          saving={scoresSaving()}
          autoSave={userMediaListAutoSave()}
          onScoreChange={changeSelectedScores}
          onSave={() => saveScores()}
          onAutoSaveChange={setUserMediaListAutoSave}
          onClearSelection={() => setSelectedIds(new Set())}
          onExit={() => changeEditMode(false)}
        />
      </Show>
      <div ref={setListBody} class="user-profile-media-list-body">
        <SearchControlsScoped
          listData={listData}
          scrollTarget={listBody()}
          setSearchParams={setSearchParams}
          list={listParam}
          format={format}
          status={status}
          genre={genre}
          countryOfOrigin={countryOfOrigin}
          isAdult={isAdult}
          year={year}
          season={season}
          seasonYear={seasonYear}
          length={length}
          scoreRange={scoreRange}
          startedYear={startedYear}
          completedYear={completedYear}
          privateFilter={privateFilter}
          notesFilter={notesFilter}
          advancedScoresFilter={advancedScoresFilter}
          rewatchedFilter={rewatchedFilter}
          startDateFilter={startDateFilter}
          endDateFilter={endDateFilter}
          scoreFilter={scoreFilter}
          unfinishedFilter={unfinishedFilter}
          behindFilter={behindFilter}
          sort={sort}
          userStatus={userStatus}
          studio={studio}
          tag={tag}
          listUsers={listUsers}
          excludedListUsers={excludedListUsers}
          editMode={editMode}
          setEditMode={changeEditMode}
        />
        <MediaListContainerScoped
          listData={listData}
          isListVisible={isListVisible}
          pauseListUpdates={() => setListUpdatesPaused(true)}
          resumeListUpdates={resumeListUpdates}
          timer={formatMSToString(userMediaTime())}
          editMode={editMode()}
          selectedIds={selectedIds()}
          setSelectedIds={setSelectedIds}
          shownScores={shownScores()}
          showScoreDelta={sortedByScoreDelta()}
          onMouseSelect={focusScoreInput}
        />
      </div>
    </UserMediaListContext.Provider>
  );
}

export function converStatusToListName(status, type) {
  switch (status) {
    case "COMPLETED": case "DROPPED": case "PAUSED": case "PLANNING":
      return capitalize(status)
    case "CURRENT":
      return type === "anime" ? "Watching" : "Reading";
    case "REPEATING":
      return type === "anime" ? "Rewatching" : "Rereading";
    default:
      asserts.throwAssert("Unkown status: " + status);
  }
}

