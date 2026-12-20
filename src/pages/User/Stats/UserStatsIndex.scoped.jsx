import { A, Navigate, useBeforeLeave, useLocation, useMatch, useParams, useResolvedPath } from "@solidjs/router";
import { debounce } from "@solid-primitives/scheduled";
import { createEffect, For, on, onCleanup, onMount } from "solid-js";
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
  let pageElement;

  // History navigation restores the saved scroll position when the page content is tall enough.
  // The browser restores it too early, before the page has loaded its data
  let restoring = false;
  let stopRestore = () => {};
  const restoreScroll = scrollY => {
    restoring = true;
    const controller = new AbortController();
    const observer = new ResizeObserver(() => {
      if (document.documentElement.scrollHeight - window.innerHeight < scrollY) return;
      window.scrollTo(0, scrollY);
      stopRestore();
    });
    const timeout = setTimeout(() => stopRestore(), 5000);
    stopRestore = () => {
      restoring = false;
      controller.abort();
      observer.disconnect();
      clearTimeout(timeout);
      stopRestore = () => {};
    };
    for (const event of ["wheel", "touchstart", "pointerdown", "keydown"]) {
      window.addEventListener(event, () => stopRestore(), { passive: true, signal: controller.signal });
    }
    observer.observe(document.body);
  };
  onCleanup(() => stopRestore());

  const saveScrollNow = () => {
    if (!restoring) history.replaceState({ ...history.state, statsScrollY: window.scrollY }, "");
  };
  const saveScroll = debounce(saveScrollNow, 200);
  useBeforeLeave(() => {
    saveScroll.clear();
    saveScrollNow();
  });
  onMount(() => {
    window.addEventListener("scroll", saveScroll, { passive: true });
    onCleanup(() => {
      saveScroll.clear();
      window.removeEventListener("scroll", saveScroll);
    });
  });

  // Only opening the stats page scrolls it below the profile navigation. The type and page links keep the scroll position
  let opened = false;
  createEffect(on(() => location.pathname, () => {
    stopRestore();
    const savedScrollY = history.state?.statsScrollY;
    const targetY = scrollYBelowNavigation(pageElement);
    if (historyNavigation() && savedScrollY !== undefined) restoreScroll(savedScrollY);
    else if (historyNavigation()) {
      if (!opened && window.scrollY < targetY) window.scrollTo(0, targetY);
    } else if (!opened) scrollToSubNavigation(targetY);
    opened = true;
  }));

  return (
    <div ref={elem => pageElement = elem} class="user-profile-stats-page">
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
