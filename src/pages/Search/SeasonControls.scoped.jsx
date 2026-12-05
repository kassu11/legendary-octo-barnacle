import { useParams, useLocation, A } from "@solidjs/router";
import { createMemo, For, Show } from "solid-js";
import { useParsedSearchParams } from "@/state/providers";
import { capitalize } from "@/utils/formatUtils";
import { arrayUtils } from "@/utils/utils";
import { isSeasonHeader } from "@/utils/searchHeaderUtils";
import { ChevronLeftIcon, ChevronRightIcon, ChevronsLeftIcon, ChevronsRightIcon } from "@/assets/icons.jsx";
import "./SeasonControls.scoped.css";

export function SeasonControls() {
  const params = useParams();
  const location = useLocation();
  const parsedSearchParams = useParsedSearchParams();

  const seasons = ["winter", "spring", "summer", "fall"];
  const index = createMemo(() => seasons.indexOf(parsedSearchParams().season));
  const yearOrCurrentYear = createMemo(() => parsedSearchParams().year || new Date().getFullYear());

  const searchWithoutSeasonsOrYear = createMemo(() => {
    let search = location.search || "";
    if (search.length < 2) return "";

    search = search.replace(/[?&](season|year)=[^&]*/gi, "");

    return search.length < 2 ? "" : "?" + search.substring(1);
  });

  // Other headers, like "top", are kept and the season goes to the search params
  const seasonUrl = (season, year) => {
    if (params.header && !isSeasonHeader(params.header)) {
      const search = new URLSearchParams(location.search);
      search.set("season", season);
      search.set("year", year);
      return `${location.pathname}?${search}`;
    }
    return `/${params.api}/${params.mode}/${params.type}/${season}-${year}${searchWithoutSeasonsOrYear()}`;
  };

  const seasonUrlByDelta = (delta) => {
    const i = index();
    const year = yearOrCurrentYear() + Math.floor((i + delta) / seasons.length);
    return seasonUrl(arrayUtils.at(seasons, i + delta), year);
  };

  return (
    <div class="season-controls">
      <Show when={params.type === "anime"}>
        <nav class="season-nav" aria-label="Seasons">
          <A scoped class="arrow year-arrow" href={seasonUrlByDelta(-seasons.length)} aria-label="Previous year">
            <ChevronsLeftIcon scoped />
          </A>
          <A scoped class="arrow" href={seasonUrlByDelta(-1)} aria-label="Previous season">
            <ChevronLeftIcon scoped />
          </A>
          <For each={seasons}>{season => (
            <A scoped class="season" href={seasonUrl(season, yearOrCurrentYear())} classList={{ selected: season === parsedSearchParams().season }}>
              <span class="name">{capitalize(season)}</span>
              <span class="year">{yearOrCurrentYear()}</span>
            </A>
          )}</For>
          <A scoped class="arrow" href={seasonUrlByDelta(1)} aria-label="Next season">
            <ChevronRightIcon scoped />
          </A>
          <A scoped class="arrow year-arrow" href={seasonUrlByDelta(seasons.length)} aria-label="Next year">
            <ChevronsRightIcon scoped />
          </A>
        </nav>
      </Show>
      <Show when={params.type === "anime"}>
        <nav class="quick-links" aria-label="Season shortcuts">
          <A scoped href="/ani/search/anime/this-season" end>Current Season</A>
          <A scoped href="/ani/search/anime/next-season" end>Upcoming Season</A>
          <A scoped href="/ani/search/anime/tba" end>TBA</A>
        </nav>
      </Show>
    </div>
  );
}
