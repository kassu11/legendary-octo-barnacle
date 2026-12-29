import { useParams, useSearchParams } from "@solidjs/router";
import { batch, createEffect, createMemo, createRenderEffect, createSignal, Show } from "solid-js";
import { queries } from "@/api/api";
import { createJsonGetFetcher, sendFetcher } from "@/api/fetcherUtils";
import { FormatIcon, OnListIcon, SortIcon } from "@/assets/icons.jsx";
import { FilterSearchInput, MobileFilters } from "@/components/filters/FilterLayout.scoped.jsx";
import { FilterSelect, SORT_REVERSE_SUFFIX } from "@/components/filters/FilterSelect.scoped.jsx";
import { MediaCard } from "@/components/media/MediaCard.scoped";
import { VirtualGrid } from "@/components/VirtualGrid.scoped";
import { createMalMedia } from "@/hooks/createMalMedia.js";
import { mediaEditNewerThan } from "@/state/globalState.js";
import { createPageLoading } from "@/state/pageHeight";
import { useAuthentication, useResponsive } from "@/state/providers";
import { createCleanUpAbortController } from "@/utils/abortUtils";
import { formatMediaFormat, formatUsersMediaStatus } from "@/utils/formatUtils.js";
import { malMediaKey } from "@/utils/malUtils.js";
import { fuse } from "@/utils/stringUtils.js";
import { arrayUtils } from "@/utils/utils.js";
import "./Recommendations.scoped.css";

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

export function MediaInfoRecommendationsJikan() {
  const params = useParams();
  const [searchParams] = useSearchParams();
  const { accessToken } = useAuthentication();

  const [recommendationsData, setRecommendationsData] = createSignal();
  const [recommendationsLoading, setRecommendationsLoading] = createSignal(false);
  createPageLoading(() => recommendationsLoading() && !recommendationsData());
  const recommendationsController = createCleanUpAbortController();
  let recommendationsFetcher;
  createEffect(() => {
    const signal = recommendationsController.abortAndRenew();
    const type = params.type;
    recommendationsFetcher = createJsonGetFetcher(queries.myAnimeListMediaRecommendationsById, { id: params.id, type }, signal);
    setRecommendationsData(undefined);

    sendFetcher(recommendationsFetcher, {
      name: "Tenrai recommendations",
      sessionCache: false,
      onFetch: () => recommendationsController.disable(),
      onStart: () => setRecommendationsLoading(true),
      onStop: () => setRecommendationsLoading(false),
      setValue: (res, { fetcher: f }) => {
        if (f.cacheKey !== recommendationsFetcher.cacheKey) return;
        setRecommendationsData(res.data.data.map(({ entry, votes }) => ({ key: malMediaKey(type, entry.mal_id), type, media: entry, rating: votes })));
      }
    });
  });
  const [recommendationMedia, detailsLoading, anilistLoading] = createMalMedia(recommendationsData);

  const searchRegex = createMemo(() => fuse(decodeURIComponent(arrayUtils.wrapToArray(searchParams.q).at(-1) || "").trim()));
  const formatValues = createMemo(() => arrayUtils.wrapToArray(searchParams.format));
  const statusValues = createMemo(() => accessToken() ? arrayUtils.wrapToArray(searchParams.status) : []);
  const sortValues = createMemo(() => searchParams.sort ? arrayUtils.wrapToArray(searchParams.sort) : [SORT_OPTIONS[0].id]);

  const [visibleRecommendations, setVisibleRecommendations] = createSignal([]);
  const [formatCounts, setFormatCounts] = createSignal({});
  const [statusCounts, setStatusCounts] = createSignal({});

  // These filters and sorts use values that load after the recommendations, which would change the places of the cards
  const waitsForMedia = () => {
    const usesDetails = !!searchRegex() || sortValues().some(token => !token.startsWith("rating"));
    return (usesDetails && detailsLoading()) || (statusValues().length > 0 && anilistLoading());
  };

  createRenderEffect(() => {
    if (waitsForMedia()) return;
    const regex = searchRegex();
    const formatFilter = splitTokens(formatValues());
    const statusFilter = splitTokens(statusValues());
    const formats = {};
    const statuses = {};
    const visible = [];
    const sortFields = new Map();

    (recommendationsData() || []).forEach((recommendation, index) => {
      const { media, modified } = recommendationMedia().get(recommendation.key);
      const edit = mediaEditNewerThan(media.id, modified);
      const listEntry = edit === undefined ? media.mediaListEntry : edit;
      const format = media.format?.toLowerCase() || UNKNOWN_FORMAT;
      const status = listEntry?.status.toLowerCase() || NOT_ON_LIST;
      formats[format] = (formats[format] || 0) + 1;
      statuses[status] = (statuses[status] || 0) + 1;

      if (!passesTokens(format, formatFilter) || !passesTokens(status, statusFilter)) return;
      if (regex && !regex.test(media.title.userPreferred)) return;
      visible.push(recommendation);
      sortFields.set(recommendation, { index, title: media.title.userPreferred, score: media.averageScore || 0, popularity: media.popularity || 0 });
    });

    const sorts = [];
    for (const token of sortValues()) {
      const reversed = token.endsWith(SORT_REVERSE_SUFFIX);
      const compare = SORT_COMPARES[reversed ? token.slice(0, -SORT_REVERSE_SUFFIX.length) : token];
      if (compare) sorts.push({ compare, reversed });
    }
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
      setVisibleRecommendations(visible);
    });
  });

  const [pageSection, setPageSection] = createSignal();
  const totalCount = () => recommendationsData()?.length || 0;

  return (
    <section class="recommendations-page" ref={setPageSection}>
      <RecommendationFilters
        scrollTarget={pageSection()}
        type={params.type.toUpperCase()}
        formatCounts={formatCounts()}
        statusCounts={statusCounts()}
        statusSelect={!!accessToken()}
        visibleCount={visibleRecommendations().length}
        totalCount={totalCount()}
      />
      <Show when={visibleRecommendations().length} fallback={
        <p class="empty">
          <Show when={!waitsForMedia() && (recommendationsData() || !recommendationsLoading())} fallback="Loading recommendations">
            <Show when={totalCount()} fallback="No recommendations.">No recommendations match the filters.</Show>
          </Show>
        </p>
      }>
        <VirtualGrid scoped class="recommendation-grid" each={visibleRecommendations()}>{recommendation => (
          <MediaCard
            malLinks
            media={recommendationMedia().get(recommendation.key)?.media}
            modified={recommendationMedia().get(recommendation.key)?.modified}
            coverFadeIn
            showScore
            showStatus
            showHaltedStatus
            quickActions={!!recommendationMedia().get(recommendation.key)?.media.id}
            fetchListEntry
            hoverCard
            recommendation={recommendation}
          />
        )}</VirtualGrid>
      </Show>
    </section>
  );
}

/**
 * @param {Object} props
 * @param {HTMLElement} [props.scrollTarget]
 * @param {"ANIME" | "MANGA"} [props.type] Type of the media, used in the list status names
 * @param {Object} props.formatCounts
 * @param {Object} props.statusCounts
 * @param {boolean} [props.statusSelect] Shows the list status filter
 * @param {number} props.visibleCount
 * @param {number} props.totalCount
 */
function RecommendationFilters(props) {
  const { isMobilLarge } = useResponsive();
  const [searchParams] = useSearchParams();
  const filterCount = () => arrayUtils.wrapToArray(searchParams.format).length + (props.statusSelect ? arrayUtils.wrapToArray(searchParams.status).length : 0);

  return (
    <div class="filters">
      <div class="header">
        <h2>Recommendations</h2>
        <p class="count">
          <Show when={props.visibleCount !== props.totalCount} fallback={`${props.totalCount} recommendations`}>
            {props.visibleCount} of {props.totalCount} recommendations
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
