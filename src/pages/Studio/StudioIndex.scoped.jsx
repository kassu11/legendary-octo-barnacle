import { useParams } from "@solidjs/router";
import { createEffect, createMemo, createSignal, ErrorBoundary, Show } from "solid-js";
import "./StudioIndex.scoped.css";
import { FavouriteToggle } from "@/components/FavouriteToggle.scoped.jsx";
import { queries } from "@/api/api.js";
import { createAnilistFetcher, sendAnilistFetcher } from "@/api/fetcherUtils.js";
import { setFetcherValueToStorage } from "@/utils/storageUtils.js";
import { createCleanUpAbortController } from "@/utils/abortUtils";
import { ParsedSearchParamsContext, useResponsive } from "@/state/providers";
import { SearchBar } from "@/components/search/SearchBar.scoped";
import { SearchActiveQueries } from "@/components/search/SearchActiveQueries.scoped";
import { CardStyleToggle } from "@/components/search/CardStyleToggle.scoped";
import { mediaEditNewerThan, searchPageCardStyle, setSearchPageCardStyle } from "@/state/globalState";
import { MediaSearchResults } from "@/components/search/MediaSearchResults.scoped";
import { createAnilistMediaQueryVariables } from "@/components/search/mediaSearchVariables";
import { createParsedSearchParams } from "@/components/search/parsedSearchParams";
import { MediaStatusProgress } from "@/components/media/MediaStatusProgress.scoped";
import { PageMessage } from "@/components/PageMessage.scoped.jsx";
import { setPageTitle } from "@/utils/setPageTitle";

// AniList has no studio filter for the media search, so all the media ids of the studio are fetched first and the search is done inside them.
// Studio media pages have only 25 entries and their lastPage is capped, so pages are fetched in batches until there is no next page
const STUDIO_MEDIA_PAGES_PER_FETCH = 8;
const STUDIO_MEDIA_PAGE_SIZE = 25;

const sameValues = (a, b) => a?.length === b?.length && !!a?.every((value, i) => value === b[i]);

export function Studio() {
  const params = useParams();
  const parsedSearchParams = createParsedSearchParams({ type: () => "anime", defaultSort: "start_date_desc" });
  const { isMobilLarge } = useResponsive();
  const [studioData, setStudioData] = createSignal(undefined, { equals: false });
  const [favourite, setFavourite] = createSignal(false);
  // All the studio media by id, undefined until every batch has loaded
  const [studioMedia, setStudioMedia] = createSignal(undefined);

  createEffect(() => {
    setPageTitle(`${studioData()?.data.data.Studio.name || "Studio"} - LOB`);
  });

  const studioMediaIdsController = createCleanUpAbortController();
  let currentStudioId;
  createEffect(() => {
    const signal = studioMediaIdsController.abortAndRenew();
    const studioId = currentStudioId = params.id;
    setStudioMedia(undefined);

    // Media nodes of each batch, the cached and the fetched response can both fill the same batch
    const batches = [];
    const requestedBatches = new Set();
    let lastBatchIndex;

    const fetchBatch = batchIndex => {
      if (requestedBatches.has(batchIndex)) return;
      requestedBatches.add(batchIndex);

      const firstPage = batchIndex * STUDIO_MEDIA_PAGES_PER_FETCH + 1;
      const fetcher = createAnilistFetcher(queries.anilistStudioMediaIds(STUDIO_MEDIA_PAGES_PER_FETCH * STUDIO_MEDIA_PAGE_SIZE, firstPage), { id: studioId }, signal);

      sendAnilistFetcher(fetcher, {
        name: "Anilist studio media ids",
        onFetch: () => studioMediaIdsController.disable(),
        setValue: res => {
          if (studioId !== currentStudioId) return;

          const studio = res.data.data.Studio;
          if (batchIndex === 0) {
            setStudioData(res);
            setFavourite(studio.isFavourite ?? false);
          }

          // Pages are aliased as page1, page2... and the pages after the last one are empty
          const nodes = [];
          let page;
          for (let i = firstPage; i < firstPage + STUDIO_MEDIA_PAGES_PER_FETCH; i++) {
            page = studio[`page${i}`];
            for (const node of page.nodes) nodes.push(node);
            if (!page.pageInfo.hasNextPage) break;
          }
          batches[batchIndex] = { nodes, modified: res.modified };

          if (page.pageInfo.hasNextPage) {
            if (lastBatchIndex <= batchIndex) lastBatchIndex = undefined;
            fetchBatch(batchIndex + 1);
          } else {
            // Studio can have less media than before, so the batches after this are left out
            lastBatchIndex = batchIndex;
          }

          if (lastBatchIndex === undefined) return;
          const mediaById = new Map();
          for (let i = 0; i <= lastBatchIndex; i++) {
            if (!batches[i]) return;
            const { nodes, modified } = batches[i];
            for (const node of nodes) {
              if (!mediaById.has(node.id)) mediaById.set(node.id, { node, modified });
            }
          }
          setStudioMedia(mediaById);
        }
      });
    };

    fetchBatch(0);
  });

  const [studioMediaIds, setStudioMediaIds] = createSignal(undefined);
  const [statusCounts, setStatusCounts] = createSignal({ listed: 0, total: 0 });
  createEffect(() => {
    if (!studioMedia()) {
      setStudioMediaIds(undefined);
      setStatusCounts({ listed: 0, total: 0 });
      return;
    }

    const ids = [];
    const statuses = { listed: 0, total: 0 };
    for (const [id, { node, modified }] of studioMedia()) {
      ids.push(id);
      statuses.total++;

      const edit = mediaEditNewerThan(id, modified);
      const status = (edit === undefined ? node.mediaListEntry : edit)?.status;
      if (status) {
        statuses[status] = (statuses[status] || 0) + 1;
        statuses.listed++;
      }
    }
    ids.sort((a, b) => a - b);

    setStudioMediaIds(current => sameValues(current, ids) ? current : ids);
    setStatusCounts(statuses);
  });

  const anilistVariables = createMemo(() => {
    const ids = studioMediaIds();
    if (!ids) return null;
    return createAnilistMediaQueryVariables(parsedSearchParams(), { idIn: ids });
  });

  const mutateCache = isFavourite => {
    const res = studioData();
    res.data.data.Studio.isFavourite = isFavourite;
    setFetcherValueToStorage(res);
  };

  return (
    <ErrorBoundary fallback={<PageMessage>Studio page has crashed</PageMessage>}>
      <ParsedSearchParamsContext.Provider value={parsedSearchParams}>
        <SearchBar />
        <div class="studio-page">
          <div class="page-header">
            <h1>{studioData()?.data.data.Studio.name}</h1>
            <div class="toolbar">
              <Show when={studioData()}>
                <FavouriteToggle
                  checked={favourite()}
                  variableId={params.id}
                  idType="STUDIO"
                  showAnilist
                  anilistValue={studioData().data.data.Studio.favourites}
                  onChange={setFavourite}
                  mutateCache={mutateCache}
                />
              </Show>
              <CardStyleToggle cardStyle={searchPageCardStyle()} setCardStyle={setSearchPageCardStyle} />
            </div>
          </div>

          <div class="status-progress">
            <MediaStatusProgress counts={statusCounts()} />
          </div>

          <Show when={isMobilLarge()}>
            <div class="mobile-active-queries">
              <SearchActiveQueries singleRow />
            </div>
          </Show>

          <div class="results">
            <MediaSearchResults variables={anilistVariables()} type="anime" />
          </div>
        </div>
      </ParsedSearchParamsContext.Provider>
    </ErrorBoundary>
  );
}

