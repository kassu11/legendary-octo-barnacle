import { useParams, useLocation, A } from "@solidjs/router";
import { createMemo, For, Show } from "solid-js";
import { useParsedSearchParams } from "@/state/providers";
import { capitalize } from "@/utils/formatUtils";
import { arrayUtils } from "@/utils/utils";
import { isSeasonHeader } from "@/utils/searchHeaderUtils";
import { getSeasonInfo } from "@/utils/seasonUtils";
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

    search = search.replace(/[?&](season|year|yearLesser|yearGreater)=[^&]*/gi, "");

    return search.length < 2 ? "" : "?" + search.substring(1);
  });

  const { season: currentSeason, seasonYear: currentYear, nextSeason, nextYear } = getSeasonInfo();

  const headerUrl = header => `/${params.api}/${params.mode}/${params.type}/${header}${searchWithoutSeasonsOrYear()}`;

  // Other headers, like "top", are kept and the season goes to the search params
  const keepsOtherHeader = () => params.header && !isSeasonHeader(params.header);
  const searchParamsUrl = (season, year) => {
    const search = new URLSearchParams(location.search);
    search.set("season", season);
    search.delete("year");
    search.delete("yearLesser");
    search.delete("yearGreater");
    if (year) search.set("year", year);
    return `${location.pathname}?${search}`;
  };

  const seasonUrl = (season, year) => keepsOtherHeader() ? searchParamsUrl(season, year) : headerUrl(`${season}-${year}`);
  const quickLinkUrl = (header, season, year) => keepsOtherHeader() ? searchParamsUrl(season, year) : headerUrl(header);
  const isSeasonSelected = (season, year) => parsedSearchParams().season === season && parsedSearchParams().year === year;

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
          <A scoped class="arrow" href={seasonUrlByDelta(-1)} rel="prev" aria-label="Previous season">
            <ChevronLeftIcon scoped />
          </A>
          <For each={seasons}>{season => (
            <A scoped class="season" href={seasonUrl(season, yearOrCurrentYear())} classList={{ selected: season === parsedSearchParams().season }}>
              <span class="name">{capitalize(season)}</span>
              <span class="year">{yearOrCurrentYear()}</span>
            </A>
          )}</For>
          <A scoped class="arrow" href={seasonUrlByDelta(1)} rel="next" aria-label="Next season">
            <ChevronRightIcon scoped />
          </A>
          <A scoped class="arrow year-arrow" href={seasonUrlByDelta(seasons.length)} aria-label="Next year">
            <ChevronsRightIcon scoped />
          </A>
        </nav>
      </Show>
      <Show when={params.type === "anime"}>
        <nav class="quick-links" aria-label="Season shortcuts">
          <A scoped href={quickLinkUrl("this-season", currentSeason.toLowerCase(), currentYear)} classList={{ selected: isSeasonSelected(currentSeason.toLowerCase(), currentYear) }}>Current Season</A>
          <A scoped href={quickLinkUrl("next-season", nextSeason.toLowerCase(), nextYear)} classList={{ selected: isSeasonSelected(nextSeason.toLowerCase(), nextYear) }}>Upcoming Season</A>
          <A scoped href={quickLinkUrl("tba", "tba")} classList={{ selected: parsedSearchParams().season === "tba" }}>TBA</A>
        </nav>
      </Show>
    </div>
  );
}
