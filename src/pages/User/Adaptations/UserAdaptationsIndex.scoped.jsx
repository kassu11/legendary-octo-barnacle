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
import { historyNavigation, scrollToSubNavigation, setUserMediaListCardStyle, userMediaListCardStyle } from "@/state/globalState";
import { arrayUtils } from "@/utils/utils.js";
import { scrollYBelowNavigation } from "@/utils/scrollUtils.js";
import { AdaptationSearchControls, ANY_LIST_STATUS, LIST_STATUS_DEFAULT, relationTexts } from "./AdaptationSearchControls.scoped.jsx";
import "./UserAdaptationsIndex.scoped.css";

const requestedMediaIds = new Set();
const [store, setStore] = createStore({});
// One Anilist page
const MEDIA_FETCH_SIZE = 50;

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
      setValue: (res, { fetcher: f }) => {
        if (f.cacheKey !== userRelationsFetcher.cacheKey) return;
        setUserRelationsData(res);
        document.title = `${userName} ${capitalize(type)} ${title} - LOB`;
      }
    });
  });

  // Adaptations and sources are usually of the other media type, so both lists are needed to hide the media the user already has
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
      setValue: (res, { fetcher: f }) => {
        if (f.cacheKey !== userMediaIdsFetcher.cacheKey) return;
        setUserMediaIdsData(res);
      }
    });
  });

  const [listData, setListData] = createStore({});
  const setListDataDebounced = debounce(setListData, 100);

  // The relations have the data for the cards, the full media is only needed by the hover card and the quick actions.
  // It is fetched for the media closest to the hovered card, so one request fills a full page
  const mediaController = createCleanUpAbortController();
  const fetchMediaAround = mediaId => {
    if (requestedMediaIds.has(mediaId)) return;
    const list = listData.data.ALL;
    const index = list.findIndex(media => media.id === mediaId);
    if (index === -1) return;

    const ids = [];
    for (let distance = 0; ids.length < MEDIA_FETCH_SIZE && distance < list.length; distance++) {
      for (const id of [list[index + distance]?.id, distance ? list[index - distance]?.id : undefined]) {
        if (id === undefined || requestedMediaIds.has(id) || ids.length === MEDIA_FETCH_SIZE) continue;
        requestedMediaIds.add(id);
        ids.push(id);
      }
    }

    const fetcher = createAnilistFetcher(queries.anilistGetMediasWithIds(ids.length), { id_in: ids }, mediaController.signal);
    sendAnilistFetcher(fetcher, {
      name: "Anilist mediaId",
      setValue: res => {
        const media = {};
        for (const page of Object.values(res.data.data)) {
          for (const entry of page.media) media[entry.id] = { data: entry, modified: res.modified };
        }
        setStore(media);
      },
      onStop: () => {
        // Failed and aborted requests are sent again on the next hover
        for (const id of ids) {
          if (!store[id]) requestedMediaIds.delete(id);
        }
      },
    });
  };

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
      planning: "false",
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
      const dataDiff = reconcile({ data: lists, formats });
      listData.data ? setListDataDebounced(dataDiff) : setListData(dataDiff);
    };
  };

  createRenderEffect(updateListInfo);

  onCleanup(() => {
    if (worker instanceof Worker) worker.terminate();
  });

  const [adaptationsBody, setAdaptationsBody] = createSignal();

  // Opening the page shows the list from the start, below the profile navigation, and hides the main navigation. History navigation only skips the profile banner, so the restored scroll position is kept
  let scrolledListKey;
  createEffect(() => {
    const target = adaptationsBody();
    const listKey = name() + "/" + params.type;
    if (!target || scrolledListKey === listKey) return;
    scrolledListKey = listKey;
    const targetY = scrollYBelowNavigation(target);
    if (!untrack(historyNavigation)) scrollToSubNavigation(targetY);
    else if (window.scrollY < targetY) window.scrollTo(0, targetY);
  });

  const skeletons = () => Array(previousHistoryCount() ?? 0).fill(null);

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
              <MediaCard showScore showStatus quickActions hoverCard media={store[media.id]?.data ?? media} modified={store[media.id]?.modified ?? userRelationsData()?.modified} onHoverOpen={() => fetchMediaAround(media.id)} />
            )}</VirtualGrid>
          }>
            <VirtualList cacheKey={`adaptations-${name()}-${params.type}-${props.relationType}`} each={listData.data.ALL}>{media => (
              <MediaRowCard showStatus media={store[media.id]?.data ?? media} modified={store[media.id]?.modified ?? userRelationsData()?.modified} onHoverOpen={() => fetchMediaAround(media.id)} />
            )}</VirtualList>
          </Show>
        </Show>
      </section>
    </div>
  );
}
