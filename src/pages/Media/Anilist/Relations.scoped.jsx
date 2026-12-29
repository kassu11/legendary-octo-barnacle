import { useSearchParams } from "@solidjs/router";
import { createMemo, createRenderEffect, createSignal, ErrorBoundary, For, Show } from "solid-js";
import { MediaCard } from "@/components/media/MediaCard.scoped";
import { FilterSearchInput, MobileFilters } from "@/components/filters/FilterLayout.scoped.jsx";
import { FilterSelect, SORT_REVERSE_SUFFIX } from "@/components/filters/FilterSelect.scoped.jsx";
import { FormatIcon, ListIcon, SortIcon, StatusIcon } from "@/assets/icons.jsx";
import { useMediaInfo, useResponsive } from "@/state/providers.js";
import { formatMediaFormat, formatRelationType } from "@/utils/formatUtils.js";
import { arrayUtils } from "@/utils/utils.js";
import "./Relations.scoped.css";
import { PageMessage } from "@/components/PageMessage.scoped.jsx";

const RELATION_ORDER = ["PREQUEL", "SEQUEL", "PARENT", "SOURCE", "ADAPTATION", "SIDE_STORY", "SPIN_OFF", "ALTERNATIVE", "SUMMARY", "COMPILATION", "CONTAINS", "CHARACTER", "SAME_UNIVERSE", "OTHER"];
const RELATION_OPTIONS = RELATION_ORDER.map(id => ({ id, description: formatRelationType(id) }));
const FORMAT_OPTIONS = ["TV", "TV_SHORT", "MOVIE", "SPECIAL", "OVA", "ONA", "MUSIC", "MANGA", "NOVEL", "ONE_SHOT"].map(id => ({ id, description: formatMediaFormat(id) }));
const STATUS_OPTIONS = [
  { id: "RELEASING", description: "Releasing" },
  { id: "FINISHED", description: "Finished" },
  { id: "NOT_YET_RELEASED", description: "Not Yet Released" },
  { id: "HIATUS", description: "Hiatus" },
  { id: "CANCELLED", description: "Cancelled" },
];
const SORT_OPTIONS = [
  { id: "relation", description: "Relation", type: "order" },
  { id: "title", description: "Title", type: "alphabetic" },
  { id: "releaseDate", description: "Release Date", type: "numeric" },
  { id: "averageScore", description: "Average Score", type: "numeric" },
  { id: "popularity", description: "Popularity", type: "numeric" },
];

const relationRank = edge => {
  const index = RELATION_ORDER.indexOf(edge.relationType);
  return index === -1 ? RELATION_ORDER.length : index;
};

const releaseDate = media => {
  const date = media.startDate;
  if (!date?.year) return undefined;
  return date.year * 10000 + (date.month || 0) * 100 + (date.day || 0);
};

const compareMissingLast = (a, b, compare) => {
  if (a == null && b == null) return 0;
  if (a == null) return 1;
  if (b == null) return -1;
  return compare(a, b);
};

export const compareRelations = (a, b) => relationRank(a) - relationRank(b) || compareMissingLast(releaseDate(a.node), releaseDate(b.node), (x, y) => x - y);

const SORT_COMPARES = {
  relation: (a, b, reversed) => (relationRank(a) - relationRank(b)) * (reversed ? -1 : 1),
  title: (a, b, reversed) => a.node.title.userPreferred.localeCompare(b.node.title.userPreferred) * (reversed ? -1 : 1),
  releaseDate: (a, b, reversed) => compareMissingLast(releaseDate(a.node), releaseDate(b.node), (x, y) => reversed ? x - y : y - x),
  averageScore: (a, b, reversed) => compareMissingLast(a.node.averageScore, b.node.averageScore, (x, y) => reversed ? x - y : y - x),
  popularity: (a, b, reversed) => compareMissingLast(a.node.popularity, b.node.popularity, (x, y) => reversed ? x - y : y - x),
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

const passes = (value, { included, excluded }) => (included.size === 0 || included.has(value)) && !excluded.has(value);

export function MediaInfoRelations() {
  const { anilistData } = useMediaInfo();
  const { isMobilLarge } = useResponsive();
  const [searchParams] = useSearchParams();
  const [visibleRelations, setVisibleRelations] = createSignal([]);
  const [relationCounts, setRelationCounts] = createSignal({ relation: {}, format: {}, status: {} });
  const [page, setPage] = createSignal();

  const search = () => decodeURIComponent(arrayUtils.wrapToArray(searchParams.q).at(-1) || "").trim().toLowerCase();
  const relationValues = createMemo(() => arrayUtils.wrapToArray(searchParams.relation));
  const formatValues = createMemo(() => arrayUtils.wrapToArray(searchParams.format));
  const statusValues = createMemo(() => arrayUtils.wrapToArray(searchParams.status));
  const sortValues = createMemo(() => searchParams.sort ? arrayUtils.wrapToArray(searchParams.sort) : ["relation"]);

  createRenderEffect(() => {
    const edges = anilistData()?.data.data.Media.relations?.edges || [];
    const query = search();
    const relationFilter = splitTokens(relationValues());
    const formatFilter = splitTokens(formatValues());
    const statusFilter = splitTokens(statusValues());
    const counts = { relation: {}, format: {}, status: {} };
    const visible = [];

    for (const edge of edges) {
      counts.relation[edge.relationType] = (counts.relation[edge.relationType] || 0) + 1;
      counts.format[edge.node.format] = (counts.format[edge.node.format] || 0) + 1;
      counts.status[edge.node.status] = (counts.status[edge.node.status] || 0) + 1;

      if (query && !edge.node.title.userPreferred.toLowerCase().includes(query)) continue;
      if (!passes(edge.relationType, relationFilter)) continue;
      if (!passes(edge.node.format, formatFilter)) continue;
      if (!passes(edge.node.status, statusFilter)) continue;
      visible.push(edge);
    }

    const sorts = sortValues().map(token => {
      const reversed = token.endsWith(SORT_REVERSE_SUFFIX);
      return { compare: SORT_COMPARES[reversed ? token.slice(0, -SORT_REVERSE_SUFFIX.length) : token], reversed };
    }).filter(sort => sort.compare);
    visible.sort((a, b) => {
      for (const sort of sorts) {
        const result = sort.compare(a, b, sort.reversed);
        if (result) return result;
      }
      return compareRelations(a, b);
    });

    setRelationCounts(counts);
    setVisibleRelations(visible);
  });

  const filterCount = () => relationValues().length + formatValues().length + statusValues().length;
  const totalCount = () => anilistData()?.data.data.Media.relations?.edges.length || 0;

  return (
    <ErrorBoundary fallback={<PageMessage>Relations error</PageMessage>}>
      <section class="relations-page" ref={setPage}>
        <div class="filters">
          <div class="header">
            <h2>Relations</h2>
            <p class="count">
              <Show when={visibleRelations().length !== totalCount()} fallback={`${totalCount()} relations`}>
                {visibleRelations().length} of {totalCount()} relations
              </Show>
            </p>
          </div>
          <Show when={isMobilLarge()} fallback={
            <>
              <FilterSearchInput scrollTarget={page()} />
              <RelationSelects counts={relationCounts()} relationValues={relationValues()} formatValues={formatValues()} statusValues={statusValues()} sortValues={sortValues()} />
            </>
          }>
            <MobileFilters search={<FilterSearchInput scrollTarget={page()} />} filterCount={filterCount()}>
              <RelationSelects counts={relationCounts()} relationValues={relationValues()} formatValues={formatValues()} statusValues={statusValues()} sortValues={sortValues()} />
            </MobileFilters>
          </Show>
        </div>
        <Show when={visibleRelations().length} fallback={
          <p class="empty">
            <Show when={totalCount()} fallback="No relations.">No relations match the filters.</Show>
          </p>
        }>
          <ol class="relations-grid">
            <For each={visibleRelations()}>{edge => (
              <li>
                <MediaCard
                  media={edge.node}
                  modified={anilistData()?.modified}
                  relationType={edge.relationType}
                  coverFadeIn
                  showScore
                  showStatus
                  showHaltedStatus
                  quickActions
                  fetchListEntry
                  hoverCard
                />
              </li>
            )}</For>
          </ol>
        </Show>
      </section>
    </ErrorBoundary>
  );
}

function RelationSelects(props) {
  const [, setSearchParams] = useSearchParams();
  const updateSearchParams = params => setSearchParams(params, { replace: true });

  return (
    <div class="selects">
      <FilterSelect param="relation" excludable noEscapeCancel each={RELATION_OPTIONS.filter(option => props.counts.relation[option.id])} value={props.relationValues} countOf={id => props.counts.relation[id] || 0} icon={<ListIcon />} button="Relation" tooltip="How the media is related to this one. Click once to include, twice to exclude" setSearchParams={updateSearchParams} />
      <FilterSelect param="format" excludable noEscapeCancel each={FORMAT_OPTIONS.filter(option => props.counts.format[option.id])} value={props.formatValues} countOf={id => props.counts.format[id] || 0} icon={<FormatIcon />} button="Format" tooltip="How the media was released. Click once to include, twice to exclude" setSearchParams={updateSearchParams} />
      <FilterSelect param="status" excludable noEscapeCancel each={STATUS_OPTIONS.filter(option => props.counts.status[option.id])} value={props.statusValues} countOf={id => props.counts.status[id] || 0} icon={<StatusIcon />} button="Status" tooltip="Current release status of the media. Click once to include, twice to exclude" setSearchParams={updateSearchParams} />
      <FilterSelect param="sort" sort noEscapeCancel defaultValue="relation" each={SORT_OPTIONS} value={props.sortValues} icon={<SortIcon />} button="Sort" tooltip="Order of the relations. Click a sort again to reverse it, hold Ctrl to sort by multiple fields" setSearchParams={updateSearchParams} />
    </div>
  );
}
