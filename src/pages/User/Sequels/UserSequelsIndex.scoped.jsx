import { useParams, useSearchParams } from "@solidjs/router";
import { useUser } from "@/state/providers";
import { createEffect, createMemo, createRenderEffect, createSignal, For, onCleanup, Show, untrack } from "solid-js";
import { createCleanUpAbortController } from "@/utils/abortUtils";
import { createAnilistFetcher, sendAnilistFetcher } from "@/api/fetcherUtils";
import { queries } from "@/api/api";
import { capitalize  } from "@/utils/formatUtils";
import UserMediaRelationsWorker from "@/workers/user-media-relations.js?worker";
import { debounce } from "@solid-primitives/scheduled";
import "./UserSequelsIndex.scoped.css";
import { safeStringifyJson } from "@/utils/jsonUtils";
import { hashKeyFNV32 } from "@/utils/hashUtils";
import { createStore, reconcile } from "solid-js/store";
import { MediaCard } from "@/components/media/MediaCard.scoped";
import { MediaRowCard } from "@/components/media/MediaRowCard.scoped.jsx";
import { VirtualGrid } from "@/components/VirtualGrid.scoped.jsx";
import { VirtualList } from "@/components/VirtualList.scoped.jsx";
import { CardStyleToggle } from "@/components/search/CardStyleToggle.scoped.jsx";
import { historyNavigation, scrollToSubNavigation, setUserMediaListCardStyle, userMediaListCardStyle } from "@/state/globalState";
import { arrayUtils } from "@/utils/utils.js";
import { scrollYBelowNavigation } from "@/utils/scrollUtils.js";
import { ALL_RELATIONS, ANY_STATUS, PREQUEL_STATUS_DEFAULT, relationListOptions, SEQUEL_STATUS_DEFAULT, SequelSearchControls } from "./SequelSearchControls.scoped.jsx";

const requestedMediaIds = new Set();
const [store, setStore] = createStore({});
// One Anilist page
const MEDIA_FETCH_SIZE = 50;

// Number of results in each list by the filters, so going back in history renders as many skeleton cards and keeps the scroll position
const sequelPageSizes = {}
export function UserSequels() {
  const { user } = useUser();
  const params = useParams();
  const name = createMemo(() => user().name?.toLowerCase());
  const [searchParams, _setSearchParams] = useSearchParams();
  const [previousHistoryCounts, setPreviousHistoryCounts] = createSignal();

  const [userSequelsData, setUserSequelsData] = createSignal(undefined, { equals: false });
  const [listData, setListData] = createStore({});
  const setListDataDebounced = debounce(setListData, 100);
  const userSequelsController = createCleanUpAbortController();
  let userSequelsFetcher;
  createRenderEffect(() => {
    const signal = userSequelsController.abortAndRenew();

    const userName = name();
    const type = params.type.toUpperCase();

    if (!userName || !type) return;

    userSequelsFetcher = createAnilistFetcher(queries.anilistUserMediaRelations, { userName, type }, signal);

    sendAnilistFetcher(userSequelsFetcher, {
      name: "Anilist user sequels",
      // debug: false,
      onFetch: () => userSequelsController.disable(),
      setValue: (res, { fetcher: f }) => {
        if (f.cacheKey !== userSequelsFetcher.cacheKey) return;
        setUserSequelsData(res);
        document.title = `${userName} ${capitalize(type)} sequels - LOB`;
      }
    });
  });

  // The relations have the data for the cards, the full media is only needed by the hover card and the quick actions.
  // It is fetched for the media closest to the hovered card, so one request fills a full page
  const mediaController = createCleanUpAbortController();
  const fetchMediaAround = (list, mediaId) => {
    if (requestedMediaIds.has(mediaId)) return;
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
  const listParam = multiParam("list");
  const list = () => listParam().length ? listParam() : [ALL_RELATIONS];
  // Without the param the defaults are used, so ANY_STATUS is the only way to show every status
  const statusParam = (name, defaults) => {
    const param = multiParam(name);
    return () => {
      if (!param().length) return defaults;
      return param().includes(ANY_STATUS) ? [] : param();
    };
  };
  const sequelStatus = statusParam("sequelStatus", SEQUEL_STATUS_DEFAULT);
  const prequelStatus = statusParam("prequelStatus", PREQUEL_STATUS_DEFAULT);
  const matchFormat = () => searchParams.matchFormat;
  const planning = () => searchParams.planning;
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
      relationStatus: { SEQUEL: sequelStatus(), PREQUEL: prequelStatus() },
      matchFormat: matchFormat(),
      planning: planning(),
      format: format(),
      status: status(),
      countryOfOrigin: countryOfOrigin(),
      year: year(),
      genre: genre(),
      isAdult: isAdult(),
    };

    const key = hashKeyFNV32(safeStringifyJson(postObject) + userSequelsFetcher?.cacheKey);
    setPreviousHistoryCounts(sequelPageSizes[key]);

    if (!window.Worker) return;
    if (!userSequelsData()) return;

    worker = worker instanceof Worker ? worker : new UserMediaRelationsWorker();

    postObject.data = userSequelsData()?.data.data.MediaListCollection;

    worker.postMessage(postObject);
    worker.onmessage = ({ data: { lists, formats } }) => {
      sequelPageSizes[key] = Object.fromEntries(Object.entries(lists).map(([id, media]) => [id, media.length]));
      const dataDiff = reconcile({ data: lists, formats });
      listData.data ? setListDataDebounced(dataDiff) : setListData(dataDiff)
    };
  }

  createRenderEffect(updateListInfo);

  onCleanup(() => {
    if (worker instanceof Worker) worker.terminate();
  });

  const [sequelsBody, setSequelsBody] = createSignal();

  // Opening the page shows the lists from the start, below the profile navigation, and hides the main navigation. History navigation only skips the profile banner, so the restored scroll position is kept
  let scrolledListKey;
  createEffect(() => {
    const target = sequelsBody();
    const listKey = name() + "/" + params.type;
    if (!target || scrolledListKey === listKey) return;
    scrolledListKey = listKey;
    const targetY = scrollYBelowNavigation(target);
    if (!untrack(historyNavigation)) scrollToSubNavigation(targetY);
    else if (window.scrollY < targetY) window.scrollTo(0, targetY);
  });
  // Sequels are shown above prequels, no matter the order they were selected in
  const shownLists = createMemo(() => relationListOptions.filter(option => list().includes(option.id)));
  const skeletons = id => Array(previousHistoryCounts()?.[id] ?? 0).fill(null);

  return (
    <div ref={setSequelsBody} class="sequels">
      <SequelSearchControls
        scrollTarget={sequelsBody()}
        setSearchParams={setSearchParams}
        sort={sort}
        list={list}
        listCount={id => listData.data?.[id]?.length}
        sequelStatus={sequelStatus}
        prequelStatus={prequelStatus}
        matchFormat={matchFormat}
        planning={planning}
        format={format}
        formats={listData.formats}
        status={status}
        countryOfOrigin={countryOfOrigin}
        year={year}
        genre={genre}
        isAdult={isAdult}
      />
      <div class="sequels-content">
        <For each={shownLists()}>{(relationList, index) => (
          <section>
            <div class="list-header">
              <h2>{relationList.title} <Show when={listData.data}><span class="count">{listData.data[relationList.id].length}</span></Show></h2>
              <Show when={index() === 0}>
                <CardStyleToggle cardStyle={userMediaListCardStyle()} setCardStyle={setUserMediaListCardStyle} />
              </Show>
            </div>
            <Show when={listData.data} fallback={
              <Show when={userMediaListCardStyle() === "rows"} fallback={
                <VirtualGrid each={skeletons(relationList.id)}>{() => <MediaCard />}</VirtualGrid>
              }>
                <VirtualList each={skeletons(relationList.id)}>{() => <MediaRowCard />}</VirtualList>
              </Show>
            }>
              <Show when={userMediaListCardStyle() === "rows"} fallback={
                <VirtualGrid each={listData.data[relationList.id]}>{media => (
                  <MediaCard showScore showStatus quickActions hoverCard media={store[media.id]?.data ?? media} modified={store[media.id]?.modified ?? userSequelsData()?.modified} onHoverOpen={() => fetchMediaAround(listData.data[relationList.id], media.id)} />
                )}</VirtualGrid>
              }>
                <VirtualList cacheKey={`sequels-${name()}-${params.type}-${relationList.id}`} each={listData.data[relationList.id]}>{media => (
                  <MediaRowCard type={params.type} showStatus media={store[media.id]?.data ?? media} modified={store[media.id]?.modified ?? userSequelsData()?.modified} onHoverOpen={() => fetchMediaAround(listData.data[relationList.id], media.id)} />
                )}</VirtualList>
              </Show>
            </Show>
          </section>
        )}</For>
      </div>
    </div>
  );
}
