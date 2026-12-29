import { useSearchParams } from "@solidjs/router";
import { createMemo, Show } from "solid-js";
import { AgeIcon, FormatIcon, GenreIcon, MusicIcon, OnListIcon, SearchIcon, SeasonIcon, SortIcon, VideoIcon, YearIcon } from "@/assets/icons.jsx";
import { ActiveQueries } from "@/components/filters/ActiveQueries.scoped.jsx";
import { DesktopFilters, FilterGroup, FilterGroups, FilterSearchInput, MobileFilters } from "@/components/filters/FilterLayout.scoped.jsx";
import { FilterSelect, SORT_REVERSE_SUFFIX } from "@/components/filters/FilterSelect.scoped.jsx";
import { ScrollToListStartButton } from "@/components/filters/ScrollToListStartButton.scoped.jsx";
import { TwoStateToggleButton } from "@/components/filters/TwoStateToggle.scoped.jsx";
import { token2 } from "@/state/globalState.js";
import { useResponsive } from "@/state/providers.js";
import { addClearAllActiveQuery, createActiveQuery, createToggleActiveQueries, createValueActiveQueries, excludableValueActiveQuery } from "@/utils/activeQueryUtils.js";
import { capitalize, formatMediaFormat } from "@/utils/formatUtils.js";
import { scrollYBelowNavigation } from "@/utils/scrollUtils.js";
import "./ArtistSearchControls.scoped.css";

const SORT_OPTIONS = [
  { id: "releaseDate", description: "Release Date", type: "numeric" },
  { id: "title", description: "Title", type: "alphabetic" },
  { id: "averageScore", description: "Average Score", type: "numeric" },
];
const THEME_OPTIONS = [
  { id: "OP", description: "Opening" },
  { id: "ED", description: "Ending" },
  { id: "IN", description: "Insert Song" },
];
const FORMAT_OPTIONS = ["TV", "TV_SHORT", "MOVIE", "SPECIAL", "OVA", "ONA"].map(id => ({ id, description: formatMediaFormat(id) }));
const SEASON_OPTIONS = ["WINTER", "SPRING", "SUMMER", "FALL"].map(id => ({ id, description: capitalize(id) }));

const describe = options => id => options.find(option => option.id === id)?.description ?? id;
const formatResolution = resolution => resolution + "p";

/**
 * @param {Object} props
 * @param {Object} props.filters Values of the search params
 * @param {Object} props.counts Theme counts by the value of each filter
 * @param {boolean} [props.mediaLoading] Genres come from AniList after the themes
 * @param {HTMLElement} [props.scrollTarget] Start of the theme list
 */
export function ArtistSearchControls(props) {
  const { isMobilLarge } = useResponsive();
  const [, setUrlSearchParams] = useSearchParams();

  const setSearchParams = params => {
    setUrlSearchParams(params, { replace: true });
    // The mobile filters are reachable from anywhere on the page, so the results could be off the screen
    if (isMobilLarge()) window.scrollTo(0, scrollYBelowNavigation(props.scrollTarget));
  };

  const activeQueries = createMemo(() => {
    const queries = [];
    const { q, sort, theme, resolution, format, season, year, genre, onList, nsfw } = props.filters;

    if (q) queries.push(createActiveQuery({ description: `Searching "${q}"`, icon: SearchIcon, query: { q: undefined }, clearable: false }, setSearchParams));
    if (sort.length !== 1 || sort[0] !== "releaseDate") {
      queries.push(...createValueActiveQueries("sort", sort, value => {
        const reversed = value.endsWith(SORT_REVERSE_SUFFIX);
        const id = reversed ? value.slice(0, -SORT_REVERSE_SUFFIX.length) : value;
        return { description: "Sort: " + describe(SORT_OPTIONS)(id) + (reversed ? " (reversed)" : ""), icon: SortIcon };
      }, setSearchParams));
    }
    queries.push(...createValueActiveQueries("theme", theme, excludableValueActiveQuery("Theme", MusicIcon, describe(THEME_OPTIONS)), setSearchParams));
    queries.push(...createValueActiveQueries("resolution", resolution, excludableValueActiveQuery("Resolution", VideoIcon, formatResolution), setSearchParams));
    queries.push(...createValueActiveQueries("format", format, excludableValueActiveQuery("Format", FormatIcon, describe(FORMAT_OPTIONS)), setSearchParams));
    queries.push(...createValueActiveQueries("season", season, excludableValueActiveQuery("Season", SeasonIcon, describe(SEASON_OPTIONS)), setSearchParams));
    queries.push(...createValueActiveQueries("year", year, excludableValueActiveQuery("Year", YearIcon), setSearchParams));
    queries.push(...createValueActiveQueries("genre", genre, excludableValueActiveQuery("Genre", GenreIcon), setSearchParams));
    queries.push(...createToggleActiveQueries("onList", onList, { included: "On my list", excluded: "Not on my list", icon: OnListIcon }, setSearchParams));
    queries.push(...createToggleActiveQueries("nsfw", nsfw, { included: "NSFW", excluded: "Not NSFW", icon: AgeIcon }, setSearchParams));

    addClearAllActiveQuery(queries, setSearchParams);
    return queries;
  });
  const activeFilterCount = createMemo(() => activeQueries().filter(activeQuery => activeQuery.clearable).length);

  return (
    <div class="artist-search-controls">
      <Show when={isMobilLarge()} fallback={
        <>
          <DesktopFilters scrollTarget={props.scrollTarget} searchFocusShortcut filterCount={activeFilterCount()}>
            <ArtistFilters filters={props.filters} counts={props.counts} mediaLoading={props.mediaLoading} setSearchParams={setSearchParams} />
          </DesktopFilters>
          <ActiveQueries activeQueries={activeQueries()} />
        </>
      }>
        <MobileFilters search={<FilterSearchInput scrollTarget={props.scrollTarget} focusShortcut />} filterCount={activeFilterCount()} action={<ScrollToListStartButton scrollTarget={props.scrollTarget} />}>
          <ActiveQueries activeQueries={activeQueries()} />
          <ArtistFilters filters={props.filters} counts={props.counts} mediaLoading={props.mediaLoading} setSearchParams={setSearchParams} />
        </MobileFilters>
        <div class="mobile-active-queries">
          <ActiveQueries activeQueries={activeQueries()} singleRow fullBleed />
        </div>
      </Show>
    </div>
  );
}

function ArtistFilters(props) {
  const resolutionOptions = createMemo(() => Object.keys(props.counts.resolution).sort((a, b) => b - a).map(id => ({ id, description: formatResolution(id) })));
  const yearOptions = createMemo(() => Object.keys(props.counts.year).sort((a, b) => b - a).map(id => ({ id, description: id })));
  const genreOptions = createMemo(() => Object.keys(props.counts.genre).sort().map(id => ({ id, description: id })));

  return (
    <div class="artist-filters">
      <FilterGroups>
        <FilterGroup title="Themes">
          <FilterSelect param="sort" sort noEscapeCancel defaultValue="releaseDate" each={SORT_OPTIONS} value={props.filters.sort} icon={<SortIcon />} button="Sort" tooltip="Order of the anime. Click a sort again to reverse it, hold Ctrl to sort by multiple fields" setSearchParams={props.setSearchParams} />
          <FilterSelect param="theme" excludable noEscapeCancel each={THEME_OPTIONS.filter(option => props.counts.theme[option.id])} value={props.filters.theme} countOf={id => props.counts.theme[id] || 0} icon={<MusicIcon />} button="Theme" tooltip="Opening, ending or insert song. Click once to include, twice to exclude" setSearchParams={props.setSearchParams} />
          <FilterSelect param="resolution" excludable noEscapeCancel each={resolutionOptions()} value={props.filters.resolution} countOf={id => props.counts.resolution[id] || 0} icon={<VideoIcon />} button="Resolution" tooltip="Themes that have a video with the resolution. Click once to include, twice to exclude" setSearchParams={props.setSearchParams} />
          <TwoStateToggleButton value={props.filters.nsfw} icon={<AgeIcon />} label="NSFW" tooltip="Click once to show only NSFW themes, twice to hide NSFW themes" onChange={value => props.setSearchParams({ nsfw: value })} />
        </FilterGroup>
        <FilterGroup title="Anime">
          <FilterSelect param="format" excludable noEscapeCancel each={FORMAT_OPTIONS.filter(option => props.counts.format[option.id])} value={props.filters.format} countOf={id => props.counts.format[id] || 0} icon={<FormatIcon />} button="Format" tooltip="How the anime was released. Click once to include, twice to exclude" setSearchParams={props.setSearchParams} />
          <FilterSelect param="season" excludable noEscapeCancel each={SEASON_OPTIONS.filter(option => props.counts.season[option.id])} value={props.filters.season} countOf={id => props.counts.season[id] || 0} icon={<SeasonIcon />} button="Season" tooltip="Season the anime started airing. Click once to include, twice to exclude" setSearchParams={props.setSearchParams} />
          <FilterSelect param="year" excludable noEscapeCancel each={yearOptions()} value={props.filters.year} countOf={id => props.counts.year[id] || 0} icon={<YearIcon />} button="Year" tooltip="Year the anime started airing. Click once to include, twice to exclude" setSearchParams={props.setSearchParams} />
          <FilterSelect param="genre" excludable noEscapeCancel each={genreOptions()} loading={props.mediaLoading} value={props.filters.genre} countOf={id => props.counts.genre[id] || 0} icon={<GenreIcon />} button="Genre" tooltip="Anime needs to have all the included genres. Click once to include, twice to exclude" setSearchParams={props.setSearchParams} />
          <Show when={token2()}>
            <TwoStateToggleButton value={props.filters.onList} icon={<OnListIcon />} label="On My List" tooltip="Click once to show only anime on your list, twice to hide anime on your list" onChange={value => props.setSearchParams({ onList: value })} />
          </Show>
        </FilterGroup>
      </FilterGroups>
    </div>
  );
}
