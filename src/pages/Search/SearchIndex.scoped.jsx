import { Navigate, useLocation, useParams } from "@solidjs/router";
import { createEffect, createMemo, createRenderEffect, createSignal, ErrorBoundary, For, Match, on, Show, Switch } from "solid-js";
import { getSeasonInfo } from "@/utils/seasonUtils";
import { queries } from "@/api/api";
import { createAnilistFetcher, sendAnilistFetcher } from "@/api/fetcherUtils";
import { createStore, reconcile } from "solid-js/store";
import "./SearchIndex.scoped.css";
import { useParsedSearchParams, useResponsive } from "@/state/providers";
import { capitalize } from "@/utils/formatUtils";
import { getSearchHeaderTitle } from "@/utils/searchHeaderUtils";
import { SearchBar } from "@/components/search/SearchBar.scoped";
import { SearchActiveQueries } from "@/components/search/SearchActiveQueries.scoped";
import { CardStyleToggle } from "@/components/search/CardStyleToggle.scoped";
import { searchPageCardStyle, setSearchPageCardStyle } from "@/state/globalState";
import { MediaSearchResults } from "@/components/search/MediaSearchResults.scoped";
import { createAnilistMediaQueryVariables, createJikanMediaQueryVariables } from "@/components/search/mediaSearchVariables";
import { SeasonControls } from "./SeasonControls.scoped";
import { createCleanUpAbortController } from "@/utils/abortUtils";
import { BrowsePage } from "./browse/BrowsePage.scoped";

export function SearchPage() {
  const params = useParams();
  const location = useLocation();
  const parsedSearchParams = useParsedSearchParams();
  const { isMobilLarge } = useResponsive();

  createEffect(() => {
    document.title = `${capitalize(params.type)} search - LOB`;
  });

  const anilistVariables = createMemo(() => params.mode === "search" ? createAnilistMediaQueryVariables(parsedSearchParams()) : null);
  const jikanVariables = createMemo(() => params.mode === "search" ? createJikanMediaQueryVariables(parsedSearchParams()) : null);

  // Typing to the search bar on the browse page opens the search page, so the first letter is debounced like the rest of them
  let cameFromBrowse = false;
  createRenderEffect(on(() => params.mode, (_, previousMode) => cameFromBrowse = previousMode === "browse"));

  const [error, setError] = createSignal();
  const [anilistBrowseLoading, setAnilistBrowseLoading] = createSignal(false);
  const [anilistBrowseData, setAnilistBrowseData] = createStore({});

  const anilistBrowseController = createCleanUpAbortController();
  let anilistBrowseFetcher;
  createEffect(() => {
    const signal = anilistBrowseController.abortAndRenew();

    const { mode, type } = params;
    if (mode !== "browse") return;

    const seasonInfo = getSeasonInfo();
    if (type === "anime") anilistBrowseFetcher = createAnilistFetcher(queries.anilistBrowseAnime, { ...seasonInfo }, signal)
    else if (type === "manga") anilistBrowseFetcher = createAnilistFetcher(queries.anilistBrowseManga, {}, signal);
    else if (type === "media") anilistBrowseFetcher = createAnilistFetcher(queries.anilistBrowseMedia, {}, signal);
    else return;

    setError(null);

    sendAnilistFetcher(anilistBrowseFetcher, {
      name: "Anilist media browse",
      onFetch: (_, { fetcher: f }) => {
        if (f.cacheKey === anilistBrowseFetcher.cacheKey) anilistBrowseController.disable();
      },
      onStart: () => setAnilistBrowseLoading(true),
      onStop: () => setAnilistBrowseLoading(false),
      onError: async (response, { fetcher: f }) => {
        if (f.cacheKey !== anilistBrowseFetcher.cacheKey || response?.status !== 400) return;
        try {
          var json = await response.json();
        } finally {
          setError(json || response); // Returns anilists own error list
        }
      },
      setValue: (res, { fetcher: f }) => {
        if (f.cacheKey === anilistBrowseFetcher.cacheKey) setAnilistBrowseData(reconcile(res.data.data));
      }
    });
  });

  const pageTitle = createMemo(() => getSearchHeaderTitle(params.header, params.type, parsedSearchParams()));

  let pageElement;
  let swipeDirection = 0;
  let swipeLeaveAnimations = [];
  const [sliding, setSliding] = createSignal(false);
  const slideElements = () => [...pageElement.querySelectorAll(":scope > .page-header > h1, :scope > .search-results")];
  const slide = (elements, from, to, options) => elements.map(element => element.animate([
    { translate: from * 3 + "rem 0", opacity: from ? 0 : 1 },
    { translate: to * 3 + "rem 0", opacity: to ? 0 : 1 },
  ], options));

  createEffect(on(() => location.pathname + location.search, () => {
    for (const animation of swipeLeaveAnimations) animation.cancel();
    swipeLeaveAnimations = [];
    if (swipeDirection && pageElement) {
      const enterAnimations = slide(slideElements(), swipeDirection, 0, { duration: 220, easing: "cubic-bezier(.2, .8, .2, 1)" });
      Promise.allSettled(enterAnimations.map(animation => animation.finished)).then(() => {
        if (!swipeDirection) setSliding(false);
      });
    }
    swipeDirection = 0;
  }, { defer: true }));

  const insideHorizontalScroller = (element, root) => {
    for (let elem = element; elem && elem !== root; elem = elem.parentElement) {
      if (elem.tagName === "DIALOG") return true;
      if (elem.scrollWidth > elem.clientWidth && /auto|scroll/.test(getComputedStyle(elem).overflowX)) return true;
    }
    return false;
  };

  let swipeStart;
  const startSwipe = e => {
    if (e.touches.length !== 1 || insideHorizontalScroller(e.target, e.currentTarget)) {
      swipeStart = undefined;
      return;
    }
    swipeStart = { x: e.touches[0].clientX, y: e.touches[0].clientY, time: e.timeStamp };
  };
  const endSwipe = e => {
    if (!swipeStart) return;
    const deltaX = e.changedTouches[0].clientX - swipeStart.x;
    const deltaY = e.changedTouches[0].clientY - swipeStart.y;
    const duration = e.timeStamp - swipeStart.time;
    swipeStart = undefined;
    if (Math.abs(deltaX) < 60 || Math.abs(deltaX) < Math.abs(deltaY) * 2 || duration > 800) return;
    switchSeason(deltaX < 0 ? 1 : -1, true);
  };

  const keyController = createCleanUpAbortController();
  window.addEventListener("keydown", e => {
    if (e.target !== document.body || !e.ctrlKey || e.shiftKey || e.altKey || !pageElement?.isConnected) return;
    if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
    if (switchSeason(e.key === "ArrowRight" ? 1 : -1, false)) e.preventDefault();
  }, { signal: keyController.signal });

  const switchSeason = (direction, animate) => {
    const seasonLink = pageElement.querySelector(direction === 1 ? ".season-controls a[rel=next]" : ".season-controls a[rel=prev]");
    if (!seasonLink) return false;

    if (!animate || matchMedia("(prefers-reduced-motion: reduce)").matches) {
      seasonLink.click();
      return true;
    }

    for (const animation of swipeLeaveAnimations) animation.cancel();
    swipeLeaveAnimations = slide(slideElements(), 0, -direction, { duration: 120, easing: "ease-in", fill: "forwards" });
    if (swipeLeaveAnimations.length === 0) {
      seasonLink.click();
      return true;
    }
    swipeDirection = direction;
    setSliding(true);
    swipeLeaveAnimations[0].finished.then(() => seasonLink.click(), () => {});
    return true;
  };

  return (
    <ErrorBoundary fallback="Search page has crashed">
      <SearchBar typeSelect cardStyleToggle={!isMobilLarge() && !pageTitle()} focusSearch={location.state?.focusSearch} />
      <Switch>
        <Match when={params.mode === "browse" && error()?.errors}>
          <h2>Bad request error: </h2>
          <For each={error().errors}>{({ message }) => (
            <p>{message}</p>
          )}</For>
        </Match>
        <Match when={params.mode === "browse" && error()}>
          <h2>Internal error</h2>
          <p>{error()}</p>
        </Match>
        {/* Data is type browse, so display all the fields */}
        <Match when={params.mode === "browse"}>
          <Show when={location.search || params.header}>
            <Navigate href={"/" + params.api + "/search/" + params.type + (params.header ? ("/" + params.header) : "") +  location.search} />
          </Show>
          <BrowsePage cards={anilistBrowseData} loading={anilistBrowseLoading()} />
        </Match>
        <Match when={params.mode === "search"}>
          <div class="search-page" classList={{ sliding: sliding() }} ref={elem => pageElement = elem} onTouchStart={startSwipe} onTouchEnd={endSwipe} onTouchCancel={() => swipeStart = undefined}>
            <Show when={pageTitle()}>
              <div class="page-header">
                <h1>{pageTitle()}</h1>
                <div class="toolbar">
                  <CardStyleToggle cardStyle={searchPageCardStyle()} setCardStyle={setSearchPageCardStyle} />
                </div>
              </div>
            </Show>

            <Show when={isMobilLarge()}>
              <div class="mobile-active-queries">
                <SearchActiveQueries singleRow cardStyleToggle={!pageTitle()} />
              </div>
            </Show>

            <Show when={parsedSearchParams().seasonPage}>
              <SeasonControls />
            </Show>

            <MediaSearchResults
              variables={anilistVariables()}
              jikanVariables={jikanVariables()}
              type={params.type}
              ranked={params.header === "top" || params.header === "popular"}
              debounceInitialFetch={cameFromBrowse && parsedSearchParams().q?.length === 1}
            />
          </div>
        </Match>
      </Switch>
    </ErrorBoundary>
  );
}
