import { useParams, useSearchParams } from "@solidjs/router";
import { createEffect, createMemo, createRenderEffect, createSignal, onCleanup, Show, untrack } from "solid-js";
import { createStore, reconcile } from "solid-js/store";
import { debounce } from "@solid-primitives/scheduled";
import { useUser } from "@/state/providers";
import { createCleanUpAbortController } from "@/utils/abortUtils";
import { createAnilistFetcher, sendAnilistFetcher } from "@/api/fetcherUtils";
import { queries } from "@/api/api";
import { capitalize } from "@/utils/formatUtils";
import UserMediaRelationsWorker from "@/workers/user-media-relations.js?worker";
import { safeStringifyJson } from "@/utils/jsonUtils";
import { hashKeyFNV32 } from "@/utils/hashUtils";
import { MediaCard } from "@/components/media/MediaCard.scoped";
import { MediaRowCard } from "@/components/media/MediaRowCard.scoped.jsx";
import { VirtualGrid } from "@/components/VirtualGrid.scoped.jsx";
import { VirtualList } from "@/components/VirtualList.scoped.jsx";
import { CardStyleToggle } from "@/components/search/CardStyleToggle.scoped.jsx";
import { historyNavigation, scrollToSubNavigation, setUserMediaListCardStyle, tabTime, userMediaListCardStyle } from "@/state/globalState";
import { arrayUtils } from "@/utils/utils.js";
import { scrollYBelowNavigation } from "@/utils/scrollUtils.js";
import { AdaptationSearchControls, ANY_LIST_STATUS, LIST_STATUS_DEFAULT, relationTexts } from "./AdaptationSearchControls.scoped.jsx";
import "./UserAdaptationsIndex.scoped.css";

const mediaIds = new Set();
const [store, setStore] = createStore({});

// Number of results by the filters, so going back in history renders as many skeleton cards and keeps the scroll position
const adaptationPageSizes = {};

/**
 * Adaptations or sources of the media on the user's list, that are not on the user's anime or manga list yet
 * @param {Object} props
 * @param {"ADAPTATION" | "SOURCE"} props.relationType
 */
export function UserAdaptations(props) {
  const { user } = useUser();
  const params = useParams();
  const name = createMemo(() => user().name?.toLowerCase());
  const [searchParams, _setSearchParams] = useSearchParams();
  const [previousHistoryCount, setPreviousHistoryCount] = createSignal();
  const texts = () => relationTexts[props.relationType];

  const [userRelationsLoading, setUserRelationsLoading] = createSignal(false);
  const [userRelationsData, setUserRelationsData] = createSignal(undefined, { equals: false });
  const userRelationsController = createCleanUpAbortController();
  let userRelationsFetcher;
  createRenderEffect(() => {
    const signal = userRelationsController.abortAndRenew();

    const userName = name();
    const type = params.type.toUpperCase();
    const title = texts().title.toLowerCase();

    if (!userName || !type) return;

    userRelationsFetcher = createAnilistFetcher(queries.anilistUserMediaRelations, { userName, type }, signal);

    sendAnilistFetcher(userRelationsFetcher, {
      name: "Anilist user relations",
      sessionCache: false,
      onFetch: () => userRelationsController.disable(),
      onStart: () => setUserRelationsLoading(true),
      onStop: () => setUserRelationsLoading(false),
      setValue: (res, { fetcher: f }) => {
        if (f.cacheKey !== userRelationsFetcher.cacheKey) return;
        setUserRelationsData(res);
        document.title = `${userName} ${capitalize(type)} ${title} - LOB`;
      }
    });
  });

  // Adaptations and sources are usually of the other media type, so both lists are needed to hide the media the user already has
  const [userMediaIdsLoading, setUserMediaIdsLoading] = createSignal(false);
  const [userMediaIdsData, setUserMediaIdsData] = createSignal(undefined, { equals: false });
  const userMediaIdsController = createCleanUpAbortController();
  let userMediaIdsFetcher;
  createRenderEffect(() => {
    const signal = userMediaIdsController.abortAndRenew();

    const userName = name();
    if (!userName) return;

    userMediaIdsFetcher = createAnilistFetcher(queries.anilistAllUserMediaIds, { userName }, signal);

    sendAnilistFetcher(userMediaIdsFetcher, {
      name: "Anilist user media ids",
      sessionCache: false,
      onFetch: () => userMediaIdsController.disable(),
      onStart: () => setUserMediaIdsLoading(true),
      onStop: () => setUserMediaIdsLoading(false),
      setValue: (res, { fetcher: f }) => {
        if (f.cacheKey !== userMediaIdsFetcher.cacheKey) return;
        setUserMediaIdsData(res);
      }
    });
  });

  const [listData, setListData] = createStore({});
  const setListDataDebounced = debounce(setListData, 100);

  const [mediaIdLoading, setMediaIdLoading] = createSignal(false);
  const mediaIdController = createCleanUpAbortController();
  let mediaIdFetcher;
  createEffect(() => {
    // Retriggers the fetcher until all ids are fetched
    if (mediaIdLoading()) return;
    const signal = mediaIdController.abortAndRenew();

    const data = listData.data?.ALL;
    if (!data?.length) return;

    const newIds = new Set();
    for (const entry of data) {
      if (mediaIds.has(entry.id)) continue;
      // Limits how many ids are sent to the api at one time
      if (newIds.size == 500) break;
      mediaIds.add(entry.id);
      newIds.add(entry.id);
    }

    if (newIds.size == 0) return;

    mediaIdFetcher = createAnilistFetcher(queries.anilistGetMediasWithIds(newIds.size), { id_in: [...newIds] }, signal);

    sendAnilistFetcher(mediaIdFetcher, {
      name: "Anilist mediaId",
      onStart: () => setMediaIdLoading(true),
      onStop: () => setMediaIdLoading(false),
      onFetch: () => mediaIdController.disable(),
      setValue: (res, { settings }) => {
        const ids = {};
        for (const entries of Object.values(res.data.data)) {
          for (const entry of entries.media) {
            ids[entry.id] = entry;
            entry.loaded = settings.debug ? true : res.modified >= tabTime;
          }
        }

        setStore(ids);
      }
    });
  });

  const setSearchParams = options => {
    _setSearchParams(options, { replace: true });
  };
  const multiParam = name => () => arrayUtils.wrapToArray(searchParams[name]).filter(Boolean);
  const search = () => decodeURIComponent(arrayUtils.wrapToArray(searchParams.q).at(-1) || "");
  const sortParam = multiParam("sort");
  const sort = () => sortParam().length ? sortParam() : ["averageScore"];
  // Without the param the defaults are used, so ANY_LIST_STATUS is the only way to show every status
  const listStatusParam = multiParam("listStatus");
  const listStatus = () => {
    if (!listStatusParam().length) return LIST_STATUS_DEFAULT;
    return listStatusParam().includes(ANY_LIST_STATUS) ? [] : listStatusParam();
  };
  const format = multiParam("format");
  const status = multiParam("status");
  const countryOfOrigin = multiParam("countryOfOrigin");
  const year = multiParam("year");
  const genre = multiParam("genre");
  const isAdult = () => searchParams.isAdult;

  let worker;
  const updateListInfo = () => {
    const postObject = {
      search: search(),
      sort: sort(),
      relationStatus: { [props.relationType]: listStatus() },
      format: format(),
      status: status(),
      countryOfOrigin: countryOfOrigin(),
      year: year(),
      genre: genre(),
      isAdult: isAdult(),
    };

    const key = hashKeyFNV32(safeStringifyJson(postObject) + userRelationsFetcher?.cacheKey);
    setPreviousHistoryCount(adaptationPageSizes[key]);

    if (!window.Worker) return;
    if (!userRelationsData() || !userMediaIdsData()) return;

    worker = worker instanceof Worker ? worker : new UserMediaRelationsWorker();

    const hiddenIds = [];
    for (const collection of Object.values(userMediaIdsData().data.data)) {
      for (const list of collection.lists) {
        for (const entry of list.entries) hiddenIds.push(entry.mediaId);
      }
    }

    postObject.data = userRelationsData().data.data.MediaListCollection;
    postObject.hiddenIds = hiddenIds;

    worker.postMessage(postObject);
    worker.onmessage = ({ data: { lists, formats } }) => {
      adaptationPageSizes[key] = lists.ALL.length;
      const dataDiff = reconcile({ data: lists, formats, loading: userRelationsLoading() || userMediaIdsLoading() });
      listData.data ? setListDataDebounced(dataDiff) : setListData(dataDiff);
    };
  };

  createRenderEffect(updateListInfo);

  onCleanup(() => {
    if (worker instanceof Worker) worker.terminate();
  });

  const [adaptationsBody, setAdaptationsBody] = createSignal();

  // Opening the page shows the list from the start, below the profile navigation, and hides the main navigation. History navigation only skips the profile banner, so the restored scroll position is kept
  // Waits for the list, so the page is tall enough to scroll
  let scrolledListKey;
  createEffect(() => {
    const target = adaptationsBody();
    const listKey = name() + "/" + params.type;
    if (!target || !listData.data || scrolledListKey === listKey) return;
    scrolledListKey = listKey;
    const targetY = scrollYBelowNavigation(target);
    if (!untrack(historyNavigation)) scrollToSubNavigation(targetY);
    else if (window.scrollY < targetY) window.scrollTo(0, targetY);
  });

  const skeletons = () => Array(previousHistoryCount() ?? 0).fill(null);
  const loading = media => listData.loading || !store[media.id]?.loaded;

  return (
    <div ref={setAdaptationsBody} class="adaptations">
      <AdaptationSearchControls
        relationType={props.relationType}
        scrollTarget={adaptationsBody()}
        setSearchParams={setSearchParams}
        sort={sort}
        listStatus={listStatus}
        format={format}
        formats={listData.formats}
        status={status}
        countryOfOrigin={countryOfOrigin}
        year={year}
        genre={genre}
        isAdult={isAdult}
      />
      <section class="adaptations-content">
        <div class="list-header">
          <h2>{texts().title} <Show when={listData.data}><span class="count">{listData.data.ALL.length}</span></Show></h2>
          <CardStyleToggle cardStyle={userMediaListCardStyle()} setCardStyle={setUserMediaListCardStyle} />
        </div>
        <Show when={listData.data} fallback={
          <Show when={userMediaListCardStyle() === "rows"} fallback={
            <VirtualGrid each={skeletons()}>{() => <MediaCard />}</VirtualGrid>
          }>
            <VirtualList each={skeletons()}>{() => <MediaRowCard />}</VirtualList>
          </Show>
        }>
          <Show when={userMediaListCardStyle() === "rows"} fallback={
            <VirtualGrid each={listData.data.ALL}>{media => (
              <MediaCard showScore showStatus quickActions hoverCard loading={loading(media)} media={store[media.id] ?? media} />
            )}</VirtualGrid>
          }>
            <VirtualList cacheKey={`adaptations-${name()}-${params.type}-${props.relationType}`} each={listData.data.ALL}>{media => (
              <MediaRowCard showStatus loading={loading(media)} media={store[media.id]} />
            )}</VirtualList>
          </Show>
        </Show>
      </section>
    </div>
  );
}
