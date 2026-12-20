import { A, Navigate, useLocation, useMatch, useParams, useResolvedPath } from "@solidjs/router";
import { createEffect, createSignal, For, untrack } from "solid-js";
import { useUser } from "@/state/providers.js";
import { historyNavigation, scrollToSubNavigation, setUserStatsPage, setUserStatsType, userStatsPage } from "@/state/globalState.js";
import { scrollYBelowNavigation } from "@/utils/scrollUtils.js";
import { MEDIA_TYPES, STATS_PAGES } from "@/constants/pageTypes.js";
import "./UserStatsIndex.scoped.css";

const pageExistsForType = (page, type) => !!page && (!page.animeOnly || type === "anime");

export function StatsDefaultPage() {
  const params = useParams();
  const savedPage = STATS_PAGES.find(page => page.id === userStatsPage());
  return <Navigate href={pageExistsForType(savedPage, params.type) ? savedPage.id : "overview"} />;
}

export function Stats(props) {
  const params = useParams();
  const { user } = useUser();
  createEffect(()=> {
    document.title = `${user().name} stats - LOB`;
  });

  const statsPath = useResolvedPath(() => "/user/" + user().name + "/:type/stats/:page");
  const pageMatch = useMatch(statsPath);
  const selectedPage = () => STATS_PAGES.find(page => page.id === pageMatch()?.params.page);

  createEffect(() => {
    const page = selectedPage();
    if (!pageExistsForType(page, params.type)) return;
    setUserStatsType(params.type);
    setUserStatsPage(page.id);
  });

  const typeHref = type => {
    const page = pageExistsForType(selectedPage(), type) ? selectedPage().id : "overview";
    return "/user/" + user().name + "/" + type + "/stats/" + page;
  };
  const pageHref = page => {
    const type = page.animeOnly ? "anime" : params.type;
    return "/user/" + user().name + "/" + type + "/stats/" + page.id;
  };

  const location = useLocation();
  const [pageElement, setPageElement] = createSignal();

  // Opening the page shows it below the profile navigation and hides the main navigation. History navigation keeps the restored scroll position, but not above the page
  let scrolledPageKey;
  createEffect(() => {
    const target = pageElement();
    const pageKey = location.pathname;
    if (!target || scrolledPageKey === pageKey) return;
    scrolledPageKey = pageKey;
    const targetY = scrollYBelowNavigation(target);
    if (!untrack(historyNavigation)) scrollToSubNavigation(targetY);
    else if (window.scrollY < targetY) window.scrollTo(0, targetY);
  });

  return (
    <div ref={setPageElement} class="user-profile-stats-page">
      <nav aria-label="Statistics">
        <ul class="types" aria-label="Media type">
          <For each={MEDIA_TYPES}>{mediaType => (
            <li>
              <A scoped noScroll class="type-link" classList={{ selected: params.type === mediaType.id }} href={typeHref(mediaType.id)}>
                {mediaType.description}
              </A>
            </li>
          )}</For>
        </ul>
        <ul class="pages" aria-label="Statistics page">
          <For each={STATS_PAGES}>{page => (
            <li>
              <A scoped noScroll class="page-link" classList={{ selected: selectedPage() === page }} href={pageHref(page)}>
                {page.description}
              </A>
            </li>
          )}</For>
        </ul>
      </nav>
      <div class="content">
        {props.children}
      </div>
    </div>
  );
}
