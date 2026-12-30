import { useParams, useSearchParams } from "@solidjs/router";
import { batch, createEffect, createMemo, createRenderEffect, createSignal, onCleanup, Show } from "solid-js";
import { createStore, reconcile } from "solid-js/store";
import { debounce } from "@solid-primitives/scheduled";
import { useUser } from "@/state/providers";
import { createCleanUpAbortController } from "@/utils/abortUtils";
import { createAnilistFetcher, sendAnilistFetcher } from "@/api/fetcherUtils";
import { queries } from "@/api/api";
import { capitalize } from "@/utils/formatUtils";
import UserMediaRelationsWorker from "@/workers/user-media-relations.js?worker";
import { MediaCard } from "@/components/media/MediaCard.scoped";
import { MediaRowCard } from "@/components/media/MediaRowCard.scoped.jsx";
import { VirtualGrid } from "@/components/VirtualGrid.scoped.jsx";
import { VirtualList } from "@/components/VirtualList.scoped.jsx";
import { CardStyleToggle } from "@/components/search/CardStyleToggle.scoped.jsx";
import { setUserMediaListCardStyle, userMediaListCardStyle } from "@/state/globalState";
import { arrayUtils } from "@/utils/utils.js";
import { AdaptationSearchControls, ANY_LIST_STATUS, LIST_STATUS_DEFAULT, relationTexts } from "./AdaptationSearchControls.scoped.jsx";
import "./UserAdaptationsIndex.scoped.css";
import { createPageLoading } from "@/state/pageHeight";
import { setPageTitle } from "@/utils/setPageTitle";

const requestedMediaIds = new Set();
const [store, setStore] = createStore({});
// One Anilist page
const MEDIA_FETCH_SIZE = 50;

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
  const texts = () => relationTexts[props.relationType];

  const [userRelationsData, setUserRelationsData] = createSignal(undefined, { equals: false });
  const [userRelationsLoading, setUserRelationsLoading] = createSignal(false);

  createEffect(() => {
    setPageTitle(`${user().name} ${capitalize(params.type)} ${texts().title.toLowerCase()} - LOB`);
  });

  const userRelationsController = createCleanUpAbortController();
  let userRelationsFetcher;
  createRenderEffect(() => {
    const signal = userRelationsController.abortAndRenew();

    const userName = name();
    const type = params.type.toUpperCase();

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
      }
    });
  });

  // Adaptations and sources are usually of the other media type, so both lists are needed to hide the media the user already has
  const [userMediaIdsData, setUserMediaIdsData] = createSignal(undefined, { equals: false });
  const [userMediaIdsLoading, setUserMediaIdsLoading] = createSignal(false);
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
  const [listFiltering, setListFiltering] = createSignal(false);
  const showLists = lists => batch(() => {
    setListData(lists);
    setListFiltering(false);
  });
  const showListsDebounced = debounce(showLists, 100);
  createPageLoading(() => listFiltering() || (!listData.data && (userRelationsLoading() || userMediaIdsLoading())));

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

    setListFiltering(true);
    worker.postMessage(postObject);
    worker.onmessage = ({ data: { lists, formats } }) => {
      const dataDiff = reconcile({ data: lists, formats });
      listData.data ? showListsDebounced(dataDiff) : showLists(dataDiff);
    };
  };

  createRenderEffect(updateListInfo);

  onCleanup(() => {
    if (worker instanceof Worker) worker.terminate();
  });

  const [adaptationsBody, setAdaptationsBody] = createSignal();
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
        <Show when={listData.data}>
          <Show when={userMediaListCardStyle() === "rows"} fallback={
            <VirtualGrid each={listData.data.ALL}>{media => (
              <MediaCard showScore showStatus quickActions fetchListEntry hoverCard media={store[media.id]?.data ?? media} modified={store[media.id]?.modified ?? userRelationsData()?.modified} onHoverOpen={() => fetchMediaAround(media.id)} />
            )}</VirtualGrid>
          }>
            <VirtualList cacheKey={`adaptations-${name()}-${params.type}-${props.relationType}`} each={listData.data.ALL}>{media => (
              <MediaRowCard fetchListEntry showStatus media={store[media.id]?.data ?? media} modified={store[media.id]?.modified ?? userRelationsData()?.modified} onHoverOpen={() => fetchMediaAround(media.id)} />
            )}</VirtualList>
          </Show>
        </Show>
      </section>
    </div>
  );
}
