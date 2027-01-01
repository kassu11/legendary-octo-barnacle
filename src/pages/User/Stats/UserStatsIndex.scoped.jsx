import { A, Navigate, useMatch, useParams, useResolvedPath, useSearchParams } from "@solidjs/router";
import { createEffect, createSignal, For, Show } from "solid-js";
import { useUser } from "@/state/providers.js";
import { setUserStatsPage, setUserStatsType, userStatsPage } from "@/state/globalState.js";
import { MEDIA_TYPES, STATS_PAGES } from "@/constants/pageTypes.js";
import { arrayUtils } from "@/utils/utils.js";
import { STATS_FILTER_PARAMS } from "@/utils/userStatsUtils.js";
import { StatsSearchControls } from "./StatsSearchControls.scoped.jsx";
import { StatsYearsContext } from "./StatsYearsContext.js";
import "./UserStatsIndex.scoped.css";
import { setPageTitle } from "@/utils/setPageTitle";

const pageExistsForType = (page, type) => !!page && (!page.animeOnly || type === "anime");

export function StatsDefaultPage() {
  const params = useParams();
  const savedPage = STATS_PAGES.find(page => page.id === userStatsPage());
  return <Navigate href={pageExistsForType(savedPage, params.type) ? savedPage.id : "overview"} />;
}

export function Stats(props) {
  const params = useParams();
  const { user } = useUser();
  const [content, setContent] = createSignal();
  const [startedYears, setStartedYears] = createSignal();
  createEffect(()=> {
    setPageTitle(`${user().name} stats - LOB`);
  });

  const statsPath = useResolvedPath(() => "/user/" + params.name + "/:type/stats/:page");
  const pageMatch = useMatch(statsPath);
  const selectedPage = () => STATS_PAGES.find(page => page.id === pageMatch()?.params.page);

  createEffect(() => {
    const page = selectedPage();
    if (!pageExistsForType(page, params.type)) return;
    setUserStatsType(params.type);
    setUserStatsPage(page.id);
  });

  const [searchParams] = useSearchParams();
  // Anime and manga have different formats, so the format is kept only between the pages of the same type
  const filterQuery = type => {
    const urlParams = new URLSearchParams();
    for (const name of STATS_FILTER_PARAMS) {
      if (name === "format" && type !== params.type) continue;
      for (const value of arrayUtils.wrapToArray(searchParams[name])) urlParams.append(name, value);
    }
    return urlParams.size ? "?" + urlParams : "";
  };

  const typeHref = type => {
    const page = pageExistsForType(selectedPage(), type) ? selectedPage().id : "overview";
    return "/user/" + params.name + "/" + type + "/stats/" + page + filterQuery(type);
  };
  const pageHref = page => {
    const type = page.animeOnly ? "anime" : params.type;
    return "/user/" + params.name + "/" + type + "/stats/" + page.id + filterQuery(type);
  };

  return (
    <div class="user-profile-stats-page">
      <nav aria-label="Statistics">
        <ul class="types" aria-label="Media type">
          <For each={MEDIA_TYPES}>{mediaType => (
            <li>
              <A scoped replace noScroll class="type-link" classList={{ selected: params.type === mediaType.id }} href={typeHref(mediaType.id)}>
                {mediaType.description}
              </A>
            </li>
          )}</For>
        </ul>
        <ul class="pages" aria-label="Statistics page">
          <For each={STATS_PAGES}>{page => (
            <li>
              <A scoped replace noScroll class="page-link" classList={{ selected: selectedPage() === page }} href={pageHref(page)}>
                {page.description}
              </A>
            </li>
          )}</For>
        </ul>
      </nav>
      <Show when={selectedPage()}>
        <StatsSearchControls type={params.type} noSearch={selectedPage().id === "overview"} noFilters={!selectedPage().filterable} startedYears={startedYears()} scrollTarget={content()} />
      </Show>
      <div class="content" ref={setContent}>
        <StatsYearsContext.Provider value={{ setStartedYears }}>
          {props.children}
        </StatsYearsContext.Provider>
      </div>
    </div>
  );
}
