import { useSearchParams } from "@solidjs/router";
import { createMemo, Match, Show, Switch } from "solid-js";
import { CountryIcon, FormatIcon, OnListIcon, ProgressIcon, RepeatOutlineIcon, SearchIcon, YearIcon } from "@/assets/icons.jsx";
import { ActiveQueries } from "@/components/filters/ActiveQueries.scoped.jsx";
import { DesktopFilters, FilterGroup, FilterGroups, FilterSearchInput, MobileFilters, MobileSearchBar } from "@/components/filters/FilterLayout.scoped.jsx";
import { FilterSelect } from "@/components/filters/FilterSelect.scoped.jsx";
import { ScrollToListStartButton } from "@/components/filters/ScrollToListStartButton.scoped.jsx";
import { ToggleButton } from "@/components/filters/TwoStateToggle.scoped.jsx";
import { setUserStatsIncludeRepeats, setUserStatsMangaUnit, userStatsIncludeRepeats, userStatsMangaUnit } from "@/state/globalState.js";
import { useResponsive } from "@/state/providers.js";
import { addClearAllActiveQuery, createActiveQuery, createValueActiveQueries, excludableValueActiveQuery } from "@/utils/activeQueryUtils.js";
import { arrayUtils } from "@/utils/utils.js";
import "./StatsSearchControls.scoped.css";

const formatOptions = {
  anime: [
    { description: "Movie",       id: "MOVIE"    },
    { description: "Music",       id: "MUSIC"    },
    { description: "ONA",         id: "ONA"      },
    { description: "OVA",         id: "OVA"      },
    { description: "Special",     id: "SPECIAL"  },
    { description: "TV",          id: "TV"       },
    { description: "TV Short",    id: "TV_SHORT" },
  ],
  manga: [
    { description: "Light Novel", id: "NOVEL"    },
    { description: "Manga",       id: "MANGA"    },
    { description: "One-shot",    id: "ONE_SHOT" },
  ],
};

const userStatusOptions = {
  anime: [
    { description: "Completed",   id: "COMPLETED" },
    { description: "Watching",    id: "CURRENT"   },
    { description: "Dropped",     id: "DROPPED"   },
    { description: "Paused",      id: "PAUSED"    },
    { description: "Planning",    id: "PLANNING"  },
    { description: "Rewatching",  id: "REPEATING" },
  ],
  manga: [
    { description: "Completed",   id: "COMPLETED" },
    { description: "Reading",     id: "CURRENT"   },
    { description: "Dropped",     id: "DROPPED"   },
    { description: "Paused",      id: "PAUSED"    },
    { description: "Planning",    id: "PLANNING"  },
    { description: "Rereading",   id: "REPEATING" },
  ],
};

const countryOptions = [
  { description: "China",         id: "CN" },
  { description: "Japan",         id: "JP" },
  { description: "South Korea",   id: "KR" },
  { description: "Taiwan",        id: "TW" },
];

const mangaUnitOptions = [
  { description: "Chapters",      id: "chaptersRead" },
  { description: "Volumes",       id: "volumesRead"  },
];

const yearOptions = [];
for (let year = new Date().getFullYear() + 2; year >= 1930; year--) yearOptions.push({ description: String(year), id: String(year) });

const optionDescription = options => id => options.find(option => option.id === id)?.description ?? id;

/**
 * @param {Object} props
 * @param {"anime" | "manga"} props.type
 * @param {boolean} [props.noSearch] For pages that have nothing to search
 * @param {boolean} [props.noFilters] For pages with stats that can't be filtered
 * @param {HTMLElement} [props.scrollTarget]
 */
export function StatsSearchControls(props) {
  const { isMobilLarge } = useResponsive();
  const [searchParams, _setSearchParams] = useSearchParams();
  const setSearchParams = params => _setSearchParams(params, { replace: true });
  const values = name => arrayUtils.wrapToArray(searchParams[name]).filter(Boolean);
  const startedYearLabel = () => props.type === "anime" ? "Watch Year" : "Read Year";

  const activeQueries = createMemo(() => {
    const queries = [];
    const search = decodeURIComponent(arrayUtils.wrapToArray(searchParams.q).at(-1) || "");
    if (search && !props.noSearch) queries.push(createActiveQuery({ description: `Searching "${search}"`, icon: SearchIcon, query: { q: undefined }, clearable: false }, setSearchParams));

    if (props.noFilters) return queries;

    queries.push(...createValueActiveQueries("format",          values("format"),          excludableValueActiveQuery("Format",           FormatIcon,  optionDescription(formatOptions[props.type])),     setSearchParams));
    queries.push(...createValueActiveQueries("countryOfOrigin", values("countryOfOrigin"), excludableValueActiveQuery("Country",          CountryIcon, optionDescription(countryOptions)),                setSearchParams));
    queries.push(...createValueActiveQueries("year",            values("year"),            excludableValueActiveQuery("Release Year",     YearIcon),                                                      setSearchParams));
    queries.push(...createValueActiveQueries("userStatus",      values("userStatus"),      excludableValueActiveQuery("User Status",      OnListIcon,  optionDescription(userStatusOptions[props.type])), setSearchParams));
    queries.push(...createValueActiveQueries("startedYear",     values("startedYear"),     excludableValueActiveQuery(startedYearLabel(), YearIcon),                                                      setSearchParams));
    if (!userStatsIncludeRepeats()) {
      queries.push(createActiveQuery({ description: props.type === "anime" ? "Rewatches not counted" : "Rereads not counted", icon: RepeatOutlineIcon, query: {} }, () => setUserStatsIncludeRepeats(true)));
    }

    addClearAllActiveQuery(queries, query => {
      setSearchParams(query);
      setUserStatsIncludeRepeats(true);
    });
    return queries;
  });

  const activeFilterCount = createMemo(() => activeQueries().filter(activeQuery => activeQuery.clearable).length);

  return (
    <div class="stats-search-controls" classList={{ empty: isMobilLarge() && !activeQueries().length }}>
      <Switch>
        <Match when={props.noFilters && isMobilLarge()}>
          <MobileSearchBar scrollTarget={props.scrollTarget} focusShortcut />
        </Match>
        <Match when={props.noFilters}>
          <div class="search">
            <FilterSearchInput scrollTarget={props.scrollTarget} focusShortcut />
          </div>
        </Match>
        <Match when={isMobilLarge()}>
          <MobileFilters noSearch={props.noSearch} search={<FilterSearchInput scrollTarget={props.scrollTarget} focusShortcut />} filterCount={activeFilterCount()} action={<ScrollToListStartButton scrollTarget={props.scrollTarget} />}>
            <ActiveQueries activeQueries={activeQueries()} />
            <Filters />
          </MobileFilters>
        </Match>
        <Match when={true}>
          <DesktopFilters noSearch={props.noSearch} scrollTarget={props.scrollTarget} searchFocusShortcut filterCount={activeFilterCount()}>
            <Filters />
          </DesktopFilters>
        </Match>
      </Switch>
      <ActiveQueries activeQueries={activeQueries()} singleRow={isMobilLarge()} />
    </div>
  );

  function Filters() {
    return (
      <div class="stats-filters">
        <FilterGroups>
          <FilterGroup title="Media">
            <FilterSelect param="format" excludable each={formatOptions[props.type]} value={values("format")} icon={<FormatIcon />} button="Format" tooltip="Format of the media. Click once to include, twice to exclude" setSearchParams={setSearchParams} />
            <FilterSelect param="countryOfOrigin" excludable each={countryOptions} value={values("countryOfOrigin")} icon={<CountryIcon />} button="Country" tooltip="Country of origin. Click once to include, twice to exclude" setSearchParams={setSearchParams} />
            <FilterSelect param="year" excludable each={yearOptions} value={values("year")} icon={<YearIcon />} button="Release Year" tooltip="Year the media started releasing. Click once to include, twice to exclude" setSearchParams={setSearchParams} />
          </FilterGroup>
          <FilterGroup title="List entry">
            <FilterSelect param="userStatus" excludable each={userStatusOptions[props.type]} value={values("userStatus")} icon={<OnListIcon />} button="User Status" tooltip="Status of the entry on this user's list. Click once to include, twice to exclude" setSearchParams={setSearchParams} />
            <FilterSelect param="startedYear" excludable each={yearOptions} value={values("startedYear")} icon={<YearIcon />} button={startedYearLabel()} tooltip="Year the user started the entry. Click once to include, twice to exclude" setSearchParams={setSearchParams} />
          </FilterGroup>
          <FilterGroup title="Progress" wide>
            <ToggleButton
              checked={userStatsIncludeRepeats()}
              icon={<RepeatOutlineIcon />}
              label={props.type === "anime" ? "Count rewatches" : "Count rereads"}
              tooltip={props.type === "anime" ? "Count rewatches in the episodes and the watch time" : "Count rereads in the chapters and volumes"}
              onChange={() => setUserStatsIncludeRepeats(!userStatsIncludeRepeats())}
            />
            <Show when={props.type === "manga"}>
              <FilterSelect param="mangaUnit" radio autoClose noEscapeCancel localValue each={mangaUnitOptions} value={[userStatsMangaUnit()]} onPick={setUserStatsMangaUnit} icon={<ProgressIcon />} button="Unit" tooltip="Count the read progress in chapters or volumes" />
            </Show>
          </FilterGroup>
        </FilterGroups>
      </div>
    );
  }
}
