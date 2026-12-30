import { useParams, useSearchParams } from "@solidjs/router";
import { useUser } from "@/state/providers";
import { batch, createEffect, createMemo, createRenderEffect, createSignal, For, onCleanup, Show } from "solid-js";
import { createCleanUpAbortController } from "@/utils/abortUtils";
import { createAnilistFetcher, sendAnilistFetcher } from "@/api/fetcherUtils";
import { queries } from "@/api/api";
import { capitalize  } from "@/utils/formatUtils";
import UserMediaRelationsWorker from "@/workers/user-media-relations.js?worker";
import { debounce } from "@solid-primitives/scheduled";
import "./UserSequelsIndex.scoped.css";
import { createStore, reconcile } from "solid-js/store";
import { MediaCard } from "@/components/media/MediaCard.scoped";
import { MediaRowCard } from "@/components/media/MediaRowCard.scoped.jsx";
import { VirtualGrid } from "@/components/VirtualGrid.scoped.jsx";
import { VirtualList } from "@/components/VirtualList.scoped.jsx";
import { CardStyleToggle } from "@/components/search/CardStyleToggle.scoped.jsx";
import { setUserMediaListCardStyle, userMediaListCardStyle } from "@/state/globalState";
import { arrayUtils } from "@/utils/utils.js";
import { ALL_RELATIONS, ANY_STATUS, PREQUEL_STATUS_DEFAULT, relationListOptions, SEQUEL_STATUS_DEFAULT, SequelSearchControls } from "./SequelSearchControls.scoped.jsx";
import { createPageLoading } from "@/state/pageHeight";
import { setPageTitle } from "@/utils/setPageTitle";

const requestedMediaIds = new Set();
const [store, setStore] = createStore({});
// One Anilist page
const MEDIA_FETCH_SIZE = 50;


export function UserSequels() {
  const { user } = useUser();
  const params = useParams();
  const name = createMemo(() => user().name?.toLowerCase());
  const [searchParams, _setSearchParams] = useSearchParams();

  const [userSequelsData, setUserSequelsData] = createSignal(undefined, { equals: false });
  const [listData, setListData] = createStore({});
  const [userSequelsLoading, setUserSequelsLoading] = createSignal(false);
  const [listFiltering, setListFiltering] = createSignal(false);
  const showLists = lists => batch(() => {
    setListData(lists);
    setListFiltering(false);
  });
  const showListsDebounced = debounce(showLists, 100);
  createPageLoading(() => listFiltering() || (userSequelsLoading() && !listData.data));

  createEffect(() => {
    setPageTitle(`${user().name} ${capitalize(params.type)} sequels - LOB`);
  });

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
      onStart: () => setUserSequelsLoading(true),
      onStop: () => setUserSequelsLoading(false),
      setValue: (res, { fetcher: f }) => {
        if (f.cacheKey !== userSequelsFetcher.cacheKey) return;
        setUserSequelsData(res);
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

    if (!window.Worker) return;
    if (!userSequelsData()) return;

    worker = worker instanceof Worker ? worker : new UserMediaRelationsWorker();

    postObject.data = userSequelsData()?.data.data.MediaListCollection;

    setListFiltering(true);
    worker.postMessage(postObject);
    worker.onmessage = ({ data: { lists, formats } }) => {
      const dataDiff = reconcile({ data: lists, formats });
      listData.data ? showListsDebounced(dataDiff) : showLists(dataDiff);
    };
  }

  createRenderEffect(updateListInfo);

  onCleanup(() => {
    if (worker instanceof Worker) worker.terminate();
  });

  const [sequelsBody, setSequelsBody] = createSignal();
  // Sequels are shown above prequels, no matter the order they were selected in
  const shownLists = createMemo(() => relationListOptions.filter(option => list().includes(option.id)));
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
            <Show when={listData.data}>
              <Show when={userMediaListCardStyle() === "rows"} fallback={
                <VirtualGrid each={listData.data[relationList.id]}>{media => (
                  <MediaCard showScore showStatus quickActions fetchListEntry hoverCard media={store[media.id]?.data ?? media} modified={store[media.id]?.modified ?? userSequelsData()?.modified} onHoverOpen={() => fetchMediaAround(listData.data[relationList.id], media.id)} />
                )}</VirtualGrid>
              }>
                <VirtualList cacheKey={`sequels-${name()}-${params.type}-${relationList.id}`} each={listData.data[relationList.id]}>{media => (
                  <MediaRowCard fetchListEntry type={params.type} showStatus media={store[media.id]?.data ?? media} modified={store[media.id]?.modified ?? userSequelsData()?.modified} onHoverOpen={() => fetchMediaAround(listData.data[relationList.id], media.id)} />
                )}</VirtualList>
              </Show>
            </Show>
          </section>
        )}</For>
      </div>
    </div>
  );
}
