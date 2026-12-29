import { useSearchParams } from "@solidjs/router";
import { createMemo, Show } from "solid-js";
import { AgeIcon, FormatIcon, GenreIcon, OnListIcon, SearchIcon, SeasonIcon, SortIcon, StatusIcon, TypeIcon, UserIcon, YearIcon } from "@/assets/icons.jsx";
import { ActiveQueries } from "@/components/filters/ActiveQueries.scoped.jsx";
import { DesktopFilters, FilterGroup, FilterGroups, FilterSearchInput, MobileFilters } from "@/components/filters/FilterLayout.scoped.jsx";
import { FilterSelect, SORT_REVERSE_SUFFIX } from "@/components/filters/FilterSelect.scoped.jsx";
import { ScrollToListStartButton } from "@/components/filters/ScrollToListStartButton.scoped.jsx";
import { ToggleButton, TwoStateToggleButton } from "@/components/filters/TwoStateToggle.scoped.jsx";
import { CharacterRoleSelect } from "@/components/search/inputs/CharacterRoleSelect.jsx";
import { StaffRoleSelect } from "@/components/search/inputs/StaffRoleSelect.jsx";
import { MEDIA_TYPES } from "@/constants/pageTypes.js";
import { token2 } from "@/state/globalState.js";
import { useResponsive } from "@/state/providers.js";
import { addClearAllActiveQuery, createActiveQuery, createToggleActiveQueries, createValueActiveQueries, excludableValueActiveQuery } from "@/utils/activeQueryUtils.js";
import { capitalize, formatMediaFormat, formatMediaStatus } from "@/utils/formatUtils.js";
import { scrollYBelowNavigation } from "@/utils/scrollUtils.js";
import "./EntitySearchControls.scoped.css";

const SORT_OPTIONS = [
  { id: "popularity", description: "Popularity", type: "numeric" },
  { id: "averageScore", description: "Average Score", type: "numeric" },
  { id: "favourites", description: "Favourites", type: "numeric" },
  { id: "releaseDate", description: "Release Date", type: "numeric" },
  { id: "title", description: "Title", type: "alphabetic" },
];
export const DEFAULT_SORT = "title";
const TYPE_OPTIONS = [...MEDIA_TYPES, { id: "media", description: "Any" }];
const FORMAT_OPTIONS = ["TV", "TV_SPECIAL", "MOVIE", "SPECIAL", "OVA", "ONA", "MUSIC", "CM", "PV", "MANGA", "MANHWA", "MANHUA", "NOVEL", "Novel", "ONE_SHOT", "DOUJIN"].map(id => ({ id, description: formatMediaFormat(id) }));
const STATUS_OPTIONS = ["RELEASING", "FINISHED", "NOT_YET_RELEASED", "HIATUS", "CANCELLED"].map(id => ({ id, description: formatMediaStatus(id) }));
const SEASON_OPTIONS = ["WINTER", "SPRING", "SUMMER", "FALL"].map(id => ({ id, description: capitalize(id) }));

const createEntityActiveQueries = (props, setSearchParams) => createMemo(() => {
  const queries = [];
  const { q, sort, type, role, format, status, season, year, genre, onList, adult } = props.filters;

  if (q) queries.push(createActiveQuery({ description: `Searching "${q}"`, icon: SearchIcon, query: { q: undefined }, clearable: false }, setSearchParams));
  if (sort.length !== 1 || sort[0] !== DEFAULT_SORT) {
    queries.push(...createValueActiveQueries("sort", sort, value => {
      const reversed = value.endsWith(SORT_REVERSE_SUFFIX);
      const id = reversed ? value.slice(0, -SORT_REVERSE_SUFFIX.length) : value;
      return { description: "Sort: " + (SORT_OPTIONS.find(option => option.id === id)?.description ?? id) + (reversed ? " (reversed)" : ""), icon: SortIcon };
    }, setSearchParams));
  }
  if (type) queries.push(createActiveQuery({ description: "Type: " + capitalize(type), icon: TypeIcon, query: { type: undefined } }, setSearchParams));
  queries.push(...createValueActiveQueries("role", role, excludableValueActiveQuery("Role", UserIcon, props.characterFilters ? capitalize : undefined), setSearchParams));
  queries.push(...createValueActiveQueries("format", format, excludableValueActiveQuery("Format", FormatIcon, formatMediaFormat), setSearchParams));
  queries.push(...createValueActiveQueries("status", status, excludableValueActiveQuery("Status", StatusIcon, formatMediaStatus), setSearchParams));
  queries.push(...createValueActiveQueries("season", season, excludableValueActiveQuery("Season", SeasonIcon, capitalize), setSearchParams));
  queries.push(...createValueActiveQueries("year", year, excludableValueActiveQuery("Year", YearIcon), setSearchParams));
  queries.push(...createValueActiveQueries("genre", genre, excludableValueActiveQuery("Genre", GenreIcon), setSearchParams));
  queries.push(...createToggleActiveQueries("onList", onList, { included: "On my list", excluded: "Not on my list", icon: OnListIcon }, setSearchParams));
  if (adult) queries.push(createActiveQuery({ description: "Adult media shown", icon: AgeIcon, query: { age: undefined } }, setSearchParams));

  addClearAllActiveQuery(queries, setSearchParams);
  return queries;
});

/**
 * @param {Object} props
 * @param {boolean} [props.typeSelect] Media type select
 * @param {boolean} [props.characterFilters] Character role select
 * @param {boolean} [props.staffFilters] Staff role select
 * @param {Object} props.filters Values of the search params
 * @param {Object} props.counts Media counts of each filter value
 * @param {boolean} [props.entriesLoading]
 * @param {HTMLElement} [props.scrollTarget] Start of the media list
 */
export function EntitySearchControls(props) {
  const { isMobilLarge } = useResponsive();
  const [, setUrlSearchParams] = useSearchParams();

  const setSearchParams = params => {
    setUrlSearchParams(params, { replace: true });
    // The mobile filters are reachable from anywhere on the page, so the results could be off the screen
    if (isMobilLarge()) window.scrollTo(0, scrollYBelowNavigation(props.scrollTarget));
  };

  const activeQueries = createEntityActiveQueries(props, setSearchParams);
  const activeFilterCount = createMemo(() => activeQueries().filter(activeQuery => activeQuery.clearable).length);

  return (
    <div class="entity-search-controls">
      <Show when={isMobilLarge()} fallback={
        <>
          <DesktopFilters scrollTarget={props.scrollTarget} searchFocusShortcut filterCount={activeFilterCount()}>
            <EntityFilters {...props} setSearchParams={setSearchParams} />
          </DesktopFilters>
          <ActiveQueries activeQueries={activeQueries()} />
        </>
      }>
        <MobileFilters search={<FilterSearchInput scrollTarget={props.scrollTarget} focusShortcut />} filterCount={activeFilterCount()} action={<ScrollToListStartButton scrollTarget={props.scrollTarget} />}>
          <ActiveQueries activeQueries={activeQueries()} />
          <EntityFilters {...props} setSearchParams={setSearchParams} />
        </MobileFilters>
      </Show>
    </div>
  );
}

/**
 * Active filters above the results on mobile, where the search controls don't show them
 * @param {Object} props
 * @param {Object} props.filters Values of the search params
 * @param {boolean} [props.characterFilters]
 */
export function EntityMobileActiveQueries(props) {
  const { isMobilLarge } = useResponsive();
  const [, setSearchParams] = useSearchParams();
  const activeQueries = createEntityActiveQueries(props, params => setSearchParams(params, { replace: true }));

  return (
    <Show when={isMobilLarge()}>
      <div class="mobile-active-queries">
        <ActiveQueries activeQueries={activeQueries()} singleRow fullBleed />
      </div>
    </Show>
  );
}

function EntityFilters(props) {
  const yearOptions = createMemo(() => Object.keys(props.counts.year).sort((a, b) => b - a).map(id => ({ id, description: id })));
  const genreOptions = createMemo(() => Object.keys(props.counts.genre).sort().map(id => ({ id, description: id })));
  const roleCounts = () => props.entriesLoading ? undefined : props.counts.role;

  return (
    <div class="entity-filters">
      <FilterGroups>
        <FilterGroup title="General">
          <FilterSelect param="sort" sort noEscapeCancel defaultValue={DEFAULT_SORT} each={SORT_OPTIONS} value={props.filters.sort} icon={<SortIcon />} button="Sort" tooltip="Order of the media. Click a sort again to reverse it, hold Ctrl to sort by multiple fields" setSearchParams={props.setSearchParams} />
          <Show when={props.typeSelect}>
            <FilterSelect param="type" radio autoClose noEscapeCancel defaultValue="media" each={TYPE_OPTIONS} value={[props.filters.type || "media"]} icon={<TypeIcon />} button="Type" tooltip="Show anime, manga or both at the same time" setSearchParams={props.setSearchParams} />
          </Show>
          <Show when={props.characterFilters}>
            <CharacterRoleSelect counts={roleCounts()} />
          </Show>
          <Show when={props.staffFilters}>
            <StaffRoleSelect counts={roleCounts()} />
          </Show>
          <FilterSelect param="format" excludable noEscapeCancel each={FORMAT_OPTIONS.filter(option => props.counts.format[option.id])} loading={props.entriesLoading} value={props.filters.format} countOf={id => props.counts.format[id] || 0} icon={<FormatIcon />} button="Format" tooltip="How the media was released. Click once to include, twice to exclude" setSearchParams={props.setSearchParams} />
          <FilterSelect param="status" excludable noEscapeCancel each={STATUS_OPTIONS.filter(option => props.counts.status[option.id])} loading={props.entriesLoading} value={props.filters.status} countOf={id => props.counts.status[id] || 0} icon={<StatusIcon />} button="Status" tooltip="Current release status of the media. Click once to include, twice to exclude" setSearchParams={props.setSearchParams} />
        </FilterGroup>
        <FilterGroup title="Release and content">
          <FilterSelect param="season" excludable noEscapeCancel each={SEASON_OPTIONS.filter(option => props.counts.season[option.id])} loading={props.entriesLoading} value={props.filters.season} countOf={id => props.counts.season[id] || 0} icon={<SeasonIcon />} button="Season" tooltip="Season the anime started airing. Click once to include, twice to exclude" setSearchParams={props.setSearchParams} />
          <FilterSelect param="year" excludable noEscapeCancel each={yearOptions()} loading={props.entriesLoading} value={props.filters.year} countOf={id => props.counts.year[id] || 0} icon={<YearIcon />} button="Year" tooltip="Year of the first release. Click once to include, twice to exclude" setSearchParams={props.setSearchParams} />
          <FilterSelect param="genre" excludable noEscapeCancel each={genreOptions()} loading={props.entriesLoading} value={props.filters.genre} countOf={id => props.counts.genre[id] || 0} icon={<GenreIcon />} button="Genre" tooltip="Media needs to have all the included genres. Click once to include, twice to exclude" setSearchParams={props.setSearchParams} />
          <Show when={token2()}>
            <TwoStateToggleButton value={props.filters.onList} icon={<OnListIcon />} label="On My List" tooltip="Click once to show only media on your list, twice to hide media on your list" onChange={value => props.setSearchParams({ onList: value })} />
          </Show>
          <ToggleButton checked={props.filters.adult} icon={<AgeIcon />} label="Show Adult" tooltip="Adult media is hidden by default" onChange={() => props.setSearchParams({ age: props.filters.adult ? undefined : "any" })} />
        </FilterGroup>
      </FilterGroups>
    </div>
  );
}
