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

const RELATION_ORDER = ["PREQUEL", "SEQUEL", "PARENT", "ADAPTATION", "SIDE_STORY", "SPIN_OFF", "ALTERNATIVE", "SUMMARY", "CHARACTER", "OTHER"];
const RELATION_OPTIONS = RELATION_ORDER.map(id => ({ id, description: formatRelationType(id) }));
const FORMAT_OPTIONS = ["TV", "TV_SPECIAL", "MOVIE", "SPECIAL", "OVA", "ONA", "MUSIC", "CM", "PV", "MANGA", "MANHWA", "MANHUA", "NOVEL", "Novel", "ONE_SHOT", "DOUJIN"].map(id => ({ id, description: formatMediaFormat(id) }));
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

const relationRank = relation => {
  const index = RELATION_ORDER.indexOf(relation.relationType);
  return index === -1 ? RELATION_ORDER.length : index;
};

const releaseDate = media => {
  const date = media.startDate;
  if (!date?.year) return undefined;
  return date.year * 10000 + (date.month || 0) * 100 + (date.day || 0);
};

const compareMissingLast = (a, b, reversed) => {
  if (a == null || b == null) return (a == null) - (b == null);
  return reversed ? a - b : b - a;
};

const SORT_COMPARES = {
  relation: (a, b, reversed) => (relationRank(a) - relationRank(b)) * (reversed ? -1 : 1),
  title: (a, b, reversed, mediaOf) => mediaOf(a).title.userPreferred.localeCompare(mediaOf(b).title.userPreferred) * (reversed ? -1 : 1),
  releaseDate: (a, b, reversed, mediaOf) => compareMissingLast(releaseDate(mediaOf(a)), releaseDate(mediaOf(b)), reversed),
  averageScore: (a, b, reversed, mediaOf) => compareMissingLast(mediaOf(a).averageScore, mediaOf(b).averageScore, reversed),
  popularity: (a, b, reversed, mediaOf) => compareMissingLast(mediaOf(a).popularity, mediaOf(b).popularity, reversed),
};

// Sorts the given array by the relation type. The order of MyAnimeList stays inside each type, because the release dates load later
export const sortRelations = (relations, relationMedia, sortTokens = []) => {
  const mediaOf = relation => relationMedia.get(relation.key).media;
  const sorts = [];
  for (const token of sortTokens) {
    const reversed = token.endsWith(SORT_REVERSE_SUFFIX);
    const compare = SORT_COMPARES[reversed ? token.slice(0, -SORT_REVERSE_SUFFIX.length) : token];
    if (compare) sorts.push({ compare, reversed });
  }

  return relations.sort((a, b) => {
    for (const { compare, reversed } of sorts) {
      const result = compare(a, b, reversed, mediaOf);
      if (result) return result;
    }
    return relationRank(a) - relationRank(b);
  });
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

export function MediaInfoRelationsJikan() {
  const { jikanData, jikanLoading, relations, relationMedia, relationDetailsLoading } = useMediaInfo();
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

  // The details have the values of these filters and sorts, the relations would change their places when they load
  const waitsForDetails = () => relationDetailsLoading() && (search() || statusValues().length > 0 || sortValues().some(token => !token.startsWith("relation")));

  createRenderEffect(() => {
    if (waitsForDetails()) return;
    const query = search();
    const relationFilter = splitTokens(relationValues());
    const formatFilter = splitTokens(formatValues());
    const statusFilter = splitTokens(statusValues());
    const counts = { relation: {}, format: {}, status: {} };
    const visible = [];

    for (const relation of relations()) {
      const { relationType } = relation;
      const { title, format, status } = relationMedia().get(relation.key).media;
      counts.relation[relationType] = (counts.relation[relationType] || 0) + 1;
      counts.format[format] = (counts.format[format] || 0) + 1;
      counts.status[status] = (counts.status[status] || 0) + 1;

      if (query && !title.userPreferred.toLowerCase().includes(query)) continue;
      if (!passes(relationType, relationFilter)) continue;
      if (!passes(format, formatFilter)) continue;
      if (!passes(status, statusFilter)) continue;
      visible.push(relation);
    }

    sortRelations(visible, relationMedia(), sortValues());
    setRelationCounts(counts);
    setVisibleRelations(visible);
  });

  const filterCount = () => relationValues().length + formatValues().length + statusValues().length;
  const totalCount = () => relations().length;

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
            <Show when={!waitsForDetails() && (jikanData()?.data.data.relations || !jikanLoading())} fallback="Loading relations">
              <Show when={totalCount()} fallback="No relations.">No relations match the filters.</Show>
            </Show>
          </p>
        }>
          <ol class="relations-grid">
            <For each={visibleRelations()}>{relation => (
              <li>
                <MediaCard
                  malLinks
                  media={relationMedia().get(relation.key)?.media}
                  modified={relationMedia().get(relation.key)?.modified}
                  relationType={relation.relationType}
                  coverFadeIn
                  showScore
                  showStatus
                  showHaltedStatus
                  quickActions={!!relationMedia().get(relation.key)?.media.id}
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
