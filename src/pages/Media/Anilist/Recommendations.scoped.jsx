import { useParams, useSearchParams } from "@solidjs/router";
import { queries } from "@/api/api";
import { batch, createEffect, createMemo, createRenderEffect, createSignal, on, onCleanup, onMount, Show, untrack } from "solid-js";
import { MediaCard } from "@/components/media/MediaCard.scoped";
import { VirtualGrid } from "@/components/VirtualGrid.scoped";
import { createAnilistFetcher, sendAnilistFetcher } from "@/api/fetcherUtils";
import { setFetcherValueToStorage } from "@/utils/storageUtils";
import { createCleanUpAbortController } from "@/utils/abortUtils";
import { useAuthentication, useMediaInfo, useResponsive } from "@/state/providers";
import { FilterSearchInput, MobileFilters } from "@/components/filters/FilterLayout.scoped.jsx";
import { FilterSelect, SORT_REVERSE_SUFFIX } from "@/components/filters/FilterSelect.scoped.jsx";
import { FormatIcon, OnListIcon, SortIcon } from "@/assets/icons.jsx";
import { arrayUtils } from "@/utils/utils.js";
import { fuse } from "@/utils/stringUtils.js";
import { formatMediaFormat, formatUsersMediaStatus } from "@/utils/formatUtils.js";
import "./Recommendations.scoped.css";
import { createPageLoading } from "@/state/pageHeight";

const LOADER_COUNT = 4;
const NOT_ON_LIST = "not_on_list";
const UNKNOWN_FORMAT = "unknown";

const SORT_OPTIONS = [
  { id: "rating", description: "Rating", type: "numeric" },
  { id: "title", description: "Title", type: "alphabetic" },
  { id: "score", description: "Score", type: "numeric" },
  { id: "popularity", description: "Popularity", type: "numeric" },
];

const SORT_COMPARES = {
  rating: (a, b) => a.index - b.index,
  title: (a, b) => a.title.localeCompare(b.title),
  score: (a, b) => b.score - a.score,
  popularity: (a, b) => b.popularity - a.popularity,
};

const splitTokens = tokens => {
  const included = new Set();
  const excluded = new Set();
  for (const token of tokens) {
    if (token[0] === "-") excluded.add(token.slice(1));
    else included.add(token);
  }
  return { included, excluded };
};

const passesTokens = (value, { included, excluded }) => (!included.size || included.has(value)) && !excluded.has(value);

export function MediaInfoRecommendations() {
  const params = useParams();
  const [searchParams] = useSearchParams();
  const { accessToken } = useAuthentication();
  const { anilistData, mutateBothAnilistData } = useMediaInfo();
  const mediaId = () => Number(params.id);
  const [requestedPage, setRequestedPage] = createSignal(0);
  const [recommendationsData, setRecommendationsData] = createSignal([], { equals: false });
  const [recommendationsLoading, setRecommendationsLoading] = createSignal(false);
  createPageLoading(() => recommendationsLoading() && !recommendationsData()[requestedPage() - 1]);
  const recommendationsController = createCleanUpAbortController();

  // The media page data is shown until the first page has loaded, but it can still belong to the previous media
  const previewRecommendations = () => {
    const media = anilistData()?.data.data.Media;
    return media?.id === mediaId() ? media.recommendations : undefined;
  };

  createEffect(on(mediaId, () => {
    recommendationsController.abortAndRenew();
    batch(() => {
      setRequestedPage(0);
      setRecommendationsData([]);
    });
  }));

  createEffect(on(requestedPage, page => {
    if (page === 0) return;

    const id = mediaId();
    const signal = recommendationsController.abortAndRenew();
    const fetcher = createAnilistFetcher(queries.anilistRecommendationsById, { id, page }, signal);
    sendAnilistFetcher(fetcher, {
      name: "Anilist recommendations",
      onFetch: () => recommendationsController.disable(),
      onStart: () => setRecommendationsLoading(true),
      onStop: () => setRecommendationsLoading(false),
      setValue: res => {
        if (untrack(mediaId) !== id) return;

        setRecommendationsData(responses => {
          responses[page - 1] = res;
          return responses;
        });
      },
    });
  }));

  const searchRegex = createMemo(() => fuse(decodeURIComponent(arrayUtils.wrapToArray(searchParams.q).at(-1) || "").trim()));
  const formatValues = createMemo(() => arrayUtils.wrapToArray(searchParams.format));
  const statusValues = createMemo(() => accessToken() ? arrayUtils.wrapToArray(searchParams.status) : []);
  const sortValues = createMemo(() => searchParams.sort ? arrayUtils.wrapToArray(searchParams.sort) : [SORT_OPTIONS[0].id]);

  const [visibleRecommendations, setVisibleRecommendations] = createSignal([]);
  const [recommendationModified, setRecommendationModified] = createSignal(new Map());
  const [formatCounts, setFormatCounts] = createSignal({});
  const [statusCounts, setStatusCounts] = createSignal({});
  const [totalCount, setTotalCount] = createSignal(0);
  const [hasNextPage, setHasNextPage] = createSignal(true);

  createRenderEffect(() => {
    const responses = recommendationsData();
    const preview = previewRecommendations()?.nodes || [];
    const pages = responses.length
      ? responses.map(res => ({ recommendations: res.data.data.Media.recommendations, modified: res.modified }))
      : [{ recommendations: { nodes: preview } }];
    const previewModified = anilistData()?.modified;
    const previewNodes = {};
    for (const node of preview) previewNodes[node.id] = node;

    const regex = searchRegex();
    const formatFilter = splitTokens(formatValues());
    const statusFilter = splitTokens(statusValues());
    const formats = {};
    const statuses = {};
    const visible = [];
    const sortFields = new Map();
    const modifiedTimes = new Map();
    let index = 0;

    for (const page of pages) {
      for (const node of page.recommendations.nodes) {
        const media = node.mediaRecommendation;
        if (!media) continue;
        index++;
        const format = media.format?.toLowerCase() || UNKNOWN_FORMAT;
        const status = media.mediaListEntry?.status.toLowerCase() || NOT_ON_LIST;
        formats[format] = (formats[format] || 0) + 1;
        statuses[status] = (statuses[status] || 0) + 1;

        if (!passesTokens(format, formatFilter) || !passesTokens(status, statusFilter)) continue;
        if (regex && !regex.test(media.title.userPreferred)) continue;
        const entry = previewNodes[node.id] ?? node;
        visible.push(entry);
        modifiedTimes.set(entry, previewNodes[node.id] ? previewModified : page.modified);
        sortFields.set(entry, { index, title: media.title.userPreferred, score: media.averageScore || 0, popularity: media.popularity || 0 });
      }
    }

    const sorts = sortValues().map(token => {
      const reversed = token.endsWith(SORT_REVERSE_SUFFIX);
      return { compare: SORT_COMPARES[reversed ? token.slice(0, -SORT_REVERSE_SUFFIX.length) : token], reversed };
    }).filter(sort => sort.compare);
    visible.sort((a, b) => {
      const fieldsA = sortFields.get(a);
      const fieldsB = sortFields.get(b);
      for (const sort of sorts) {
        const result = sort.compare(fieldsA, fieldsB) * (sort.reversed ? -1 : 1);
        if (result) return result;
      }
      return fieldsA.index - fieldsB.index;
    });

    batch(() => {
      setFormatCounts(formats);
      setStatusCounts(statuses);
      setTotalCount(index);
      setHasNextPage(responses.length === 0 || pages.at(-1).recommendations.pageInfo.hasNextPage);
      setRecommendationModified(modifiedTimes);
      setVisibleRecommendations(visible);
    });
  });

  // Loader entries are new objects for every page, so their cards mount again and request the next page
  const entries = createMemo(() => {
    const list = [...visibleRecommendations()];
    if (hasNextPage()) {
      for (let i = 0; i < LOADER_COUNT; i++) list.push({ loadPage: recommendationsData().length + 1 });
    }
    return list;
  });

  const [pageSection, setPageSection] = createSignal();

  // The loader cards above the screen aren't rendered, so returning to the middle of the list requests the pages before it here
  createEffect(() => {
    const nextPage = recommendationsData().length + 1;
    if (!hasNextPage()) return;
    const frame = requestAnimationFrame(() => {
      if (pageSection().getBoundingClientRect().bottom < 0) setRequestedPage(page => Math.max(page, nextPage));
    });
    onCleanup(() => cancelAnimationFrame(frame));
  });

  const updateRecommendation = (node, savedRecommendation) => {
    const updatedNode = { ...node, rating: savedRecommendation.rating, userRating: savedRecommendation.userRating };
    for (const res of untrack(recommendationsData)) {
      const nodes = res.data.data.Media.recommendations.nodes;
      const index = nodes.findIndex(n => n.id === node.id);
      if (index !== -1) {
        nodes[index] = updatedNode;
        setFetcherValueToStorage(res);
      }
    }

    const index = previewRecommendations()?.nodes.findIndex(n => n.id === node.id) ?? -1;
    if (index !== -1) {
      mutateBothAnilistData(api => {
        api.data.data.Media.recommendations.nodes[index] = updatedNode;
        return api;
      });
    }
  };

  return (
    <section class="recommendations-page" ref={setPageSection}>
      <RecommendationFilters
        scrollTarget={pageSection()}
        type={anilistData()?.data.data.Media.type}
        formatCounts={formatCounts()}
        statusCounts={statusCounts()}
        statusSelect={!!accessToken()}
        visibleCount={visibleRecommendations().length}
        totalCount={totalCount()}
        incomplete={hasNextPage() && totalCount() > 0}
      />
      <Show when={entries().length} fallback={
        <p class="empty">
          <Show when={totalCount()} fallback="No recommendations.">No recommendations match the filters.</Show>
        </p>
      }>
        <VirtualGrid scoped class="recommendation-grid" each={entries()}>{entry => {
          if (entry.loadPage) {
            onMount(() => setRequestedPage(page => Math.max(page, entry.loadPage)));
            return <MediaCard />;
          }

          return (
            <MediaCard
              media={entry.mediaRecommendation}
              modified={recommendationModified().get(entry)}
              coverFadeIn
              showScore
              showStatus
              showHaltedStatus
              quickActions
              fetchListEntry
              hoverCard
              recommendation={entry}
              recommendationMediaId={mediaId()}
              afterRecommendationRating={savedRecommendation => updateRecommendation(entry, savedRecommendation)}
            />
          );
        }}</VirtualGrid>
      </Show>
    </section>
  );
};

/**
 * @param {Object} props
 * @param {HTMLElement} [props.scrollTarget]
 * @param {"ANIME" | "MANGA"} [props.type] Type of the media, used in the list status names
 * @param {Object} props.formatCounts
 * @param {Object} props.statusCounts
 * @param {boolean} [props.statusSelect] Shows the list status filter
 * @param {number} props.visibleCount
 * @param {number} props.totalCount
 * @param {boolean} [props.incomplete] Not every page is loaded yet
 */
function RecommendationFilters(props) {
  const { isMobilLarge } = useResponsive();
  const [searchParams] = useSearchParams();
  const totalText = () => props.totalCount + (props.incomplete ? "+" : "");
  const filterCount = () => arrayUtils.wrapToArray(searchParams.format).length + (props.statusSelect ? arrayUtils.wrapToArray(searchParams.status).length : 0);

  return (
    <div class="filters">
      <div class="header">
        <h2>Recommendations</h2>
        <p class="count">
          <Show when={props.visibleCount !== props.totalCount} fallback={`${totalText()} recommendations`}>
            {props.visibleCount} of {totalText()} recommendations
          </Show>
        </p>
      </div>
      <Show when={isMobilLarge()} fallback={
        <>
          <FilterSearchInput scrollTarget={props.scrollTarget} />
          <RecommendationSelects {...props} />
        </>
      }>
        <MobileFilters search={<FilterSearchInput scrollTarget={props.scrollTarget} />} filterCount={filterCount()}>
          <RecommendationSelects {...props} />
        </MobileFilters>
      </Show>
    </div>
  );
}

function RecommendationSelects(props) {
  const [searchParams, setSearchParams] = useSearchParams();
  const updateSearchParams = params => setSearchParams(params, { replace: true });
  const sortValues = () => searchParams.sort ? arrayUtils.wrapToArray(searchParams.sort) : [SORT_OPTIONS[0].id];

  const formatOptions = createMemo(() => Object.keys(props.formatCounts)
    .map(format => ({ id: format, description: format === UNKNOWN_FORMAT ? "Unknown" : formatMediaFormat(format.toUpperCase()) }))
    .sort((a, b) => a.description.localeCompare(b.description)));

  const statusOptions = createMemo(() => Object.keys(props.statusCounts).map(status => ({
    id: status,
    description: status === NOT_ON_LIST ? "Not on list" : formatUsersMediaStatus(status.toUpperCase(), props.type?.toLowerCase()),
  })));

  return (
    <div class="selects">
      <FilterSelect param="format" excludable noEscapeCancel tooltip="How the media was released, e.g. TV series, movie, manga or light novel" each={formatOptions()} value={arrayUtils.wrapToArray(searchParams.format)} countOf={id => props.formatCounts[id] || 0} setSearchParams={updateSearchParams} icon={<FormatIcon />} button="Format" />
      <Show when={props.statusSelect}>
        <FilterSelect param="status" excludable noEscapeCancel tooltip="Your list status of the media" each={statusOptions()} value={arrayUtils.wrapToArray(searchParams.status)} countOf={id => props.statusCounts[id] || 0} setSearchParams={updateSearchParams} icon={<OnListIcon />} button="List status" />
      </Show>
      <FilterSelect param="sort" sort noEscapeCancel defaultValue={SORT_OPTIONS[0].id} each={SORT_OPTIONS} value={sortValues()} icon={<SortIcon />} button="Sort" tooltip="Order of the list. Click a sort again to reverse it, hold Ctrl to sort by multiple fields" setSearchParams={updateSearchParams} />
    </div>
  );
}
