import { useParams, useSearchParams } from "@solidjs/router";
import { createMemo, Show } from "solid-js";
import { useNavigateAndSearch } from "@/utils/urlUtils.js";
import { useResponsive } from "@/state/providers.js";
import { TwoStateToggleButton } from "@/components/filters/TwoStateToggle.scoped.jsx";
import { DesktopFilters, FilterGroup, FilterGroups, FilterSearchInput, MobileFilters } from "@/components/filters/FilterLayout.scoped.jsx";
import { ScrollToListStartButton } from "@/components/filters/ScrollToListStartButton.scoped.jsx";
import { ActiveQueries } from "@/components/filters/ActiveQueries.scoped.jsx";
import { addClearAllActiveQuery, createActiveQuery, createToggleActiveQueries, createValueActiveQueries, excludableValueActiveQuery } from "@/utils/activeQueryUtils.js";
import { FilterSelect, SORT_REVERSE_SUFFIX } from "@/components/filters/FilterSelect.scoped.jsx";
import { ANIME_FORMAT_OPTIONS, COUNTRY_OPTIONS, MANGA_FORMAT_OPTIONS, RELEASE_YEAR_OPTIONS, USER_STATUS_OPTIONS } from "@/constants/filterOptions.js";
import { arrayUtils } from "@/utils/utils.js";
import { scrollToResults } from "@/hooks/scrollToResults";
import { AgeIcon, CountryIcon, FormatIcon, GenreIcon, OnListIcon, SearchIcon, SortIcon, StatusIcon, TypeIcon, YearIcon } from "@/assets/icons.jsx";
import "./AdaptationSearchControls.scoped.css";
import { scrollToSubNavigationOnOpen } from "@/hooks/createSubNavigationScroll";

export const relationTexts = {
  ADAPTATION: { title: "Adaptations", path: "adaptations", statusButton: "Adaptations of" },
  SOURCE:     { title: "Sources",     path: "sources",     statusButton: "Sources of"     },
};

// Adaptations and sources are usually of the other media type, so both are listed and only the formats of the relations are shown
const formatOptions = [...ANIME_FORMAT_OPTIONS, ...MANGA_FORMAT_OPTIONS];

// Cancelled relations are never shown
const statusOptions = [
  { description: "Releasing",        id: "RELEASING"        },
  { description: "Finished",         id: "FINISHED"         },
  { description: "Not Yet Released", id: "NOT_YET_RELEASED" },
];

const genreOptions = [
  "Action", "Adventure", "Comedy", "Drama", "Ecchi", "Fantasy", "Hentai", "Horror", "Mahou Shoujo", "Mecha",
  "Music", "Mystery", "Psychological", "Romance", "Sci-Fi", "Slice of Life", "Sports", "Supernatural", "Thriller",
].map(toOption);

// Status of the entry on the list that the adaptation or source is related to. Every entry the user hasn't given up on by default
export const LIST_STATUS_DEFAULT = ["COMPLETED", "CURRENT", "PAUSED", "PLANNING", "REPEATING"];
// The status param uses the defaults when it is empty, so this token is used for showing every status
export const ANY_LIST_STATUS = "ANY";

const typeOptions = [
  { description: "Anime",            id: "anime" },
  { description: "Manga",            id: "manga" },
];

const sortOptions = [
  { description: "Average Score",    id: "averageScore", type: "numeric"    },
  { description: "Popularity",       id: "popularity",   type: "numeric"    },
  { description: "Release Date",     id: "releaseDate",  type: "numeric"    },
  { description: "Title",            id: "title",        type: "alphabetic" },
];

function toOption(name) {
  return { description: name, id: name };
}

/**
 * @param {Object} props
 * @param {"ADAPTATION" | "SOURCE"} props.relationType
 */
export function AdaptationSearchControls(props) {
  const { isMobilLarge } = useResponsive();
  const params = useParams();
  const [searchParams] = useSearchParams();
  const navigate = useNavigateAndSearch();
  const texts = () => relationTexts[props.relationType];

  const setSearchParams = options => {
    props.setSearchParams(options);
    // The mobile search and filters are reachable from anywhere on the page, so the results could be off the screen
    if (isMobilLarge()) scrollToResults(props.scrollTarget);
  };

  const changeType = type => {
    if (type === params.type) return;
    const path = `/user/${params.name}/${type}/${texts().path}`;
    scrollToSubNavigationOnOpen(__BASE__ + path);
    navigate(path, {}, { replace: true, scroll: false });
  };

  // Selecting the defaults removes the param, and an empty selection shows every status
  const setListStatusParam = query => {
    const tokens = query.listStatus;
    const isDefault = tokens.length === LIST_STATUS_DEFAULT.length && LIST_STATUS_DEFAULT.every(token => tokens.includes(token));
    setSearchParams({ listStatus: !tokens.length ? ANY_LIST_STATUS : isDefault ? undefined : tokens });
  };

  // Selected formats stay in the options, so they can still be removed after the relations change
  const shownFormatOptions = createMemo(() => formatOptions.filter(option => props.formats?.includes(option.id) || props.format().some(token => token === option.id || token === "-" + option.id)));

  const activeQueries = createMemo(() => {
    const queries = [];
    const optionDescription = options => id => options.find(option => option.id === id)?.description ?? id;

    const search = decodeURIComponent(arrayUtils.wrapToArray(searchParams.q).at(-1) || "");
    if (search) queries.push(createActiveQuery({ description: `Searching "${search}"`, icon: SearchIcon, query: { q: undefined }, clearable: false }, setSearchParams));

    queries.push(...createValueActiveQueries("sort", arrayUtils.wrapToArray(searchParams.sort).filter(Boolean), value => {
      const reversed = value.endsWith(SORT_REVERSE_SUFFIX);
      const id = reversed ? value.slice(0, -SORT_REVERSE_SUFFIX.length) : value;
      return { description: "Sort: " + optionDescription(sortOptions)(id) + (reversed ? " (reversed)" : ""), icon: SortIcon };
    }, setSearchParams));

    // Removing the status query returns the filter to its defaults
    if (arrayUtils.wrapToArray(searchParams.listStatus).filter(Boolean).length) {
      const statuses = props.listStatus().map(token => token[0] === "-" ? "not " + optionDescription(USER_STATUS_OPTIONS[params.type])(token.slice(1)) : optionDescription(USER_STATUS_OPTIONS[params.type])(token));
      queries.push(createActiveQuery({ description: texts().statusButton + ": " + (statuses.join(", ") || "Any status"), icon: OnListIcon, query: { listStatus: undefined } }, setSearchParams));
    }
    queries.push(...createValueActiveQueries ("format",          props.format(),          excludableValueActiveQuery("Format",  FormatIcon,  optionDescription(formatOptions)),  setSearchParams));
    queries.push(...createValueActiveQueries ("status",          props.status(),          excludableValueActiveQuery("Status",  StatusIcon,  optionDescription(statusOptions)),  setSearchParams));
    queries.push(...createValueActiveQueries ("countryOfOrigin", props.countryOfOrigin(), excludableValueActiveQuery("Country", CountryIcon, optionDescription(COUNTRY_OPTIONS)), setSearchParams));
    queries.push(...createValueActiveQueries ("year",            props.year(),            excludableValueActiveQuery("Year",    YearIcon),                                         setSearchParams));
    queries.push(...createValueActiveQueries ("genre",           props.genre(),           excludableValueActiveQuery("Genre",   GenreIcon),                                        setSearchParams));
    queries.push(...createToggleActiveQueries("isAdult",         props.isAdult(),         { included: "R-18", excluded: "Not R-18", icon: AgeIcon },                               setSearchParams));

    addClearAllActiveQuery(queries, setSearchParams);
    return queries;
  });

  const activeFilterCount = createMemo(() => activeQueries().filter(activeQuery => activeQuery.clearable).length);

  return (
    <Show when={isMobilLarge()} fallback={
      <>
        <div class="filters">
          <DesktopFilters scrollTarget={props.scrollTarget} searchFocusShortcut filterCount={activeFilterCount()}>
            <Filters />
          </DesktopFilters>
        </div>
        <ActiveQueries activeQueries={activeQueries()} />
      </>
    }>
      <MobileFilters search={<FilterSearchInput scrollTarget={props.scrollTarget} focusShortcut />} filterCount={activeFilterCount()} action={<ScrollToListStartButton scrollTarget={props.scrollTarget} />}>
        <ActiveQueries activeQueries={activeQueries()} />
        <Filters />
      </MobileFilters>
      <ActiveQueries activeQueries={activeQueries()} singleRow />
    </Show>
  );

  function Filters() {
    return (
      <div class="adaptation-filters">
        <FilterGroups>
          <FilterGroup title="General">
            <FilterSelect radio autoClose param="type" noEscapeCancel each={typeOptions} value={[params.type]} onPick={changeType} icon={<TypeIcon />} button="Type" tooltip={`${texts().title} of the user's anime or manga list`} />
            <FilterSelect param="sort" sort defaultValue="averageScore" each={sortOptions} value={props.sort()} icon={<SortIcon />} button="Sort" tooltip="Order of the media. Click a sort again to reverse it, hold Ctrl to sort by multiple fields, hold Shift to add every field in between" setSearchParams={setSearchParams} />
            <FilterSelect param="listStatus" excludable each={USER_STATUS_OPTIONS[params.type]} value={props.listStatus()} icon={<OnListIcon />} button={texts().statusButton} tooltip={`Show ${texts().title.toLowerCase()} of the entries with these statuses on the list, every status except dropped by default. Click once to include, twice to exclude`} setSearchParams={setListStatusParam} />
          </FilterGroup>
          <FilterGroup title="Media">
            <FilterSelect param="format"          excludable each={ shownFormatOptions() } loading={ !props.formats } value={ props.format() } icon={ <FormatIcon /> } button="Format" tooltip="How the media was released, e.g. TV series or manga. Click once to include, twice to exclude" setSearchParams={ setSearchParams } />
            <FilterSelect param="status"          excludable each={ statusOptions  } value={ props.status()          } icon={ <StatusIcon />  } button="Status"  tooltip="Current release status of the media. Click once to include, twice to exclude" setSearchParams={ setSearchParams } />
            <FilterSelect param="countryOfOrigin" excludable each={ COUNTRY_OPTIONS } value={ props.countryOfOrigin() } icon={ <CountryIcon /> } button="Country" tooltip="Country of origin. Click once to include, twice to exclude"                   setSearchParams={ setSearchParams } />
            <FilterSelect param="year"            excludable each={ RELEASE_YEAR_OPTIONS } value={ props.year()            } icon={ <YearIcon />    } button="Year"    tooltip="Year the media started releasing. Click once to include, twice to exclude"    setSearchParams={ setSearchParams } />
          </FilterGroup>
          <FilterGroup title="Content">
            <FilterSelect param="genre" excludable each={genreOptions} value={props.genre()} icon={<GenreIcon />} button="Genre" tooltip="Media needs to have all the included genres. Click once to include, twice to exclude" setSearchParams={setSearchParams} />
            <TwoStateToggleButton value={props.isAdult()} icon={<AgeIcon />} label="R-18" tooltip="Click once to show only R-18 media, twice to hide R-18 media" onChange={value => setSearchParams({ isAdult: value })} />
          </FilterGroup>
        </FilterGroups>
      </div>
    );
  }
}
