import { Navigate, useLocation, useParams } from "@solidjs/router";
import { batch, createEffect, createMemo, createRenderEffect, createSignal, ErrorBoundary, For, Match, on, Show, Switch } from "solid-js";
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
import { createQuickSwitch } from "@/hooks/createQuickSwitch";
import { createPageLoading } from "@/state/pageHeight";
import { PageMessage } from "@/components/PageMessage.scoped.jsx";
import { setPageTitle } from "@/utils/setPageTitle";

export function SearchPage() {
  const params = useParams();
  const location = useLocation();
  const parsedSearchParams = useParsedSearchParams();
  const { isMobilLarge } = useResponsive();

  createEffect(() => {
    setPageTitle(`${capitalize(params.type)} search - LOB`);
  });

  const anilistVariables = createMemo(() => params.mode === "search" ? createAnilistMediaQueryVariables(parsedSearchParams()) : null);
  const jikanVariables = createMemo(() => params.mode === "search" ? createJikanMediaQueryVariables(parsedSearchParams()) : null);

  // Typing to the search bar on the browse page opens the search page, so the first letter is debounced like the rest of them
  let cameFromBrowse = false;
  createRenderEffect(on(() => params.mode, (_, previousMode) => cameFromBrowse = previousMode === "browse"));

  const [error, setError] = createSignal();
  const [anilistBrowseLoading, setAnilistBrowseLoading] = createSignal(false);
  const [anilistBrowseData, setAnilistBrowseData] = createStore({});
  const [anilistBrowseModified, setAnilistBrowseModified] = createSignal();

  createPageLoading(() => anilistBrowseLoading() && !anilistBrowseModified());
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
        if (f.cacheKey !== anilistBrowseFetcher.cacheKey) return;
        batch(() => {
          setAnilistBrowseData(reconcile(res.data.data));
          setAnilistBrowseModified(res.modified);
        });
      }
    });
  });

  const pageTitle = createMemo(() => getSearchHeaderTitle(params.header, params.type, parsedSearchParams()));

  let pageElement;
  const seasonLink = direction => pageElement?.isConnected && pageElement.querySelector(direction === 1 ? ".season-controls a[rel=next]" : ".season-controls a[rel=prev]");
  const seasonSwitch = createQuickSwitch({
    keyboard: true,
    acceptSwipe: () => !!seasonLink(1),
    slideElements: () => [...pageElement.querySelectorAll(":scope > .page-header > h1, :scope > .results > .search-results")],
    target: direction => {
      const link = seasonLink(direction);
      return link && (() => link.click());
    },
  });

  return (
    <ErrorBoundary fallback={<PageMessage>Search page has crashed</PageMessage>}>
      <SearchBar typeSelect cardStyleToggle={!isMobilLarge() && !pageTitle()} focusSearch={location.state?.focusSearch} />
      <Switch>
        <Match when={params.mode === "browse" && error()?.errors}>
          <div class="error">
            <h2>Bad request error: </h2>
            <For each={error().errors}>{({ message }) => (
              <p>{message}</p>
            )}</For>
          </div>
        </Match>
        <Match when={params.mode === "browse" && error()}>
          <div class="error">
            <h2>Internal error</h2>
            <p>{error()}</p>
          </div>
        </Match>
        {/* Data is type browse, so display all the fields */}
        <Match when={params.mode === "browse"}>
          <Show when={location.search || params.header}>
            <Navigate href={"/" + params.api + "/search/" + params.type + (params.header ? ("/" + params.header) : "") +  location.search} />
          </Show>
          <BrowsePage cards={anilistBrowseData} modified={anilistBrowseModified()} loading={anilistBrowseLoading()} />
        </Match>
        <Match when={params.mode === "search"}>
          <div class="search-page" classList={{ sliding: seasonSwitch.sliding() }} ref={elem => pageElement = elem} onTouchStart={seasonSwitch.onTouchStart} onTouchEnd={seasonSwitch.onTouchEnd} onTouchCancel={seasonSwitch.onTouchCancel}>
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
              <div class="season">
                <SeasonControls />
              </div>
            </Show>

            <div class="results">
              <MediaSearchResults
                variables={anilistVariables()}
                jikanVariables={jikanVariables()}
                type={params.type}
                ranked={params.header === "top" || params.header === "popular"}
                debounceInitialFetch={cameFromBrowse && parsedSearchParams().q?.length === 1}
              />
            </div>
          </div>
        </Match>
      </Switch>
    </ErrorBoundary>
  );
}
