import { Navigate, useLocation, useNavigate, useParams, useSearchParams } from "@solidjs/router";
import { RelationsPreview } from "./RelationsPreview.scoped.jsx";
import Characters from "@/pages/Media/Anilist/Characters.scoped.jsx";
import { createEffect, createMemo, createRenderEffect, createSignal, ErrorBoundary, on, onCleanup, onMount, Show } from "solid-js";
import { StaffPreview } from "./StaffPreview.scoped.jsx";
import { FriendsPreview } from "./Friends.scoped.jsx";
import { WatchPreview } from "./Watch.scoped.jsx";
import { ThemesPreview } from "./Themes.scoped.jsx";
import { RecommendationsPreview } from "./RecommendationsPreview.scoped.jsx";
import { MediaInfoContext, useAuthentication, useEditMediaEntries, useMediaInfo } from "@/state/providers.js";
import { AnilistMediaInfo } from "./MediaInfo.scoped.jsx";
import { MediaGenres } from "./Genres.scoped.jsx";
import { Tags } from "@/pages/Media/Anilist/Tags.scoped.jsx";
import { Rankings } from "@/pages/Media/Anilist/Rankings.scoped.jsx";
import { ExtraInfo } from "@/pages/Media/Anilist/ExtraInfo.scoped.jsx";
import { ExternalLinks } from "./ExternalLinks.scoped.jsx";
import "./MediaAnilistIndex.scoped.css";
import { queries } from "@/api/api.js";
import { capitalize, compactNumber, mediaUrl, numberCommas } from "@/utils/formatUtils.js";
import { malMediaUrl } from "@/utils/malUtils.js";
import { MediaNavigation } from "./MediaNavigation.scoped.jsx";
import { MediaBanner } from "./Banner.scoped.jsx";
import { FavouriteToggle } from "@/components/FavouriteToggle.scoped.jsx";
import { ExpandableDescription } from "@/components/ExpandableDescription.scoped.jsx";
import { Trailer } from "./Trailer.scoped.jsx";
import { isTypeFunction } from "@/utils/functionUtils.js";
import { createAnilistFetcher, createJsonGetFetcher, sendAnilistFetcher, sendFetcher } from "@/api/fetcherUtils.js";
import { setFetcherValueToStorage } from "@/utils/storageUtils.js";
import { MediaPageApiSwitcher } from "./MediaPageApiSwitcher.scoped.jsx";
import { createCleanUpAbortController } from "@/utils/abortUtils.js";
import { authUserData, mediaEditNewerThan, mediaPageAnilistData, setMediaPageAnilistData } from "@/state/globalState";
import { ListEntryQuickEdit } from "./ListEntryQuickEdit.scoped.jsx";
import useMediaQuery from "@/hooks/useMediaQuery.js";
import { createQuickSwitch } from "@/hooks/createQuickSwitch.js";
import { createPageLoading } from "@/state/pageHeight";
import { createSubNavigationScroll } from "@/hooks/createSubNavigationScroll";
import { PageMessage } from "@/components/PageMessage.scoped.jsx";
import { setPageTitle } from "@/utils/setPageTitle";

const animeSubPages = new Set(["episodes", "themes"]);

const swipeSlideSelectors = {
  overview: [":scope > :is(.stats, .description)", ":scope > .view > *"],
  relations: [".relations-page > .filters > :not(.bottom-bar, dialog)", ".relations-page > :not(.filters)"],
  characters: [".entities-page > :not(.entities-list)", ".entities-list > .filters > :not(.bottom-bar, dialog)", ".entities-list > :not(.filters)"],
  staff: [".entities-page > :not(.entities-list)", ".entities-list > .filters > :not(.bottom-bar, dialog)", ".entities-list > :not(.filters)"],
  recommendations: [".recommendations-page > .filters > :not(.bottom-bar, dialog)", ".recommendations-page > :not(.filters)"],
};

export function MediaInfoContent(props) {
  const params = useParams();
  const [searchParams] = useSearchParams();
  const { accessToken } = useAuthentication();
  const [isFavourite, setIsFavourite] = createSignal();
  const [loading, setLoading] = createSignal(false);
  const narrowLayout = useMediaQuery("(width < 50em)");

  if (params.id != mediaPageAnilistData()?.data.data.Media.id) setMediaPageAnilistData(undefined);
  onCleanup(() => setMediaPageAnilistData(undefined));

  // Links to other media set the data before the navigation. Showing it already then would change the height of the page
  // that is left, and the browser would save the wrong scroll position for it
  const shownMediaData = createMemo(previous => {
    const media = mediaPageAnilistData()?.data.data.Media;
    const urlId = searchParams.isMalId == null ? media?.id : media?.idMal;
    return !media || urlId == params.id ? mediaPageAnilistData() : previous;
  }, undefined, { equals: false });

  createPageLoading(() => loading() && shownMediaData()?.data.data.Media.id != params.id);
  const controller = createCleanUpAbortController();
  let fetcher;
  createEffect(() => {
    const signal = controller.abortAndRenew();

    if (searchParams.isMalId == null) fetcher = createAnilistFetcher(queries.anilistMediaById, { id: params.id }, signal);
    else fetcher = createAnilistFetcher(queries.anilistMediaById, { idMal: params.id, type: params.type.toUpperCase() }, signal);

    sendAnilistFetcher(fetcher, {
      name: "Anilist media page",
      onFetch: () => controller.disable(),
      onStart: () => setLoading(true),
      onStop: () => setLoading(false),
      setValue: (res, { fetcher: f }) => {
        if (f.cacheKey === fetcher.cacheKey) setMediaPageAnilistData(res);
      }
    });
  });

  const mutateBothAnilistData = mutate => {
    setMediaPageAnilistData(data => {
      if (isTypeFunction(mutate)) mutate = mutate(data);
      setFetcherValueToStorage(mutate);
      return mutate;
    });
  }

  const mediaListEntry = createMemo(() => {
    const media = shownMediaData()?.data.data.Media;
    const editedEntry = mediaEditNewerThan(media?.id, shownMediaData()?.modified);
    return editedEntry === undefined ? media?.mediaListEntry : editedEntry;
  });

  createRenderEffect(on(shownMediaData, apiResponse => {
    setIsFavourite(apiResponse?.data.data.Media?.isFavourite ?? false);
  }));

  const [_jikanData, setJikanData] = createSignal(undefined, { equals: false });
  const jikanData = createMemo(() => {
    if (shownMediaData()?.data.data.Media.id == params.id && shownMediaData()?.data.data.Media.idMal === _jikanData()?.data.data.mal_id) {
      return _jikanData();
    }
    return undefined
  });
  const jikanController = createCleanUpAbortController();
  let jikanFetcher;
  createEffect(() => {
    if (shownMediaData()?.data.data.Media.type.toLowerCase() !== params.type) return;
    if (shownMediaData()?.data.data.Media.id != params.id) return;
    const id = shownMediaData()?.data.data.Media.idMal;
    if (!id) return;

    const signal = jikanController.abortAndRenew();

    jikanFetcher = createJsonGetFetcher(queries.myAnimeListMediaById, { id, type: params.type }, signal);

    sendFetcher(jikanFetcher, {
      name: "Jikan media page (Anilist)",
      onFetch: () => jikanController.disable(),
      setValue: (res, { fetcher: f }) => {
        if (f.cacheKey === jikanFetcher.cacheKey) setJikanData(res);
      }
    });
  });

  const { openEditor } = useEditMediaEntries();
  const navigate = useNavigate();

  const openMedia = media => {
    if (!media) return;
    const sub = media.type === "ANIME" || !animeSubPages.has(params.sub) ? params.sub : undefined;
    setMediaPageAnilistData({ data: { data: { Media: media } } });
    navigate(mediaUrl(media) + (sub ? "/" + sub : ""));
  };

  createRenderEffect(() => {
    if (!shownMediaData()) {
      setPageTitle(`${capitalize(params.type)} - LOB`);
    } else if (params.sub) {
      setPageTitle(`${shownMediaData().data.data.Media.title.userPreferred} - ${params.sub} - LOB`);
    } else {
      setPageTitle(`${shownMediaData().data.data.Media.title.userPreferred} - LOB`);
    }
  });

  const keyController = createCleanUpAbortController();

  onMount(() => {
    window.addEventListener("keydown", e => {
      if (e.target !== document.body || e.shiftKey || e.altKey) {
        return;
      }

      function findTypeAndPreventDefault(type) {
        e.preventDefault();
        return shownMediaData()?.data.data.Media?.relations?.edges?.find(relation => relation?.relationType === type)?.node;
      }

      if ((e.key === "l" && !e.ctrlKey) || (e.key === "ArrowRight" && e.ctrlKey)) {
        openMedia(findTypeAndPreventDefault("SEQUEL"));
      } else if ((e.key === "h" && !e.ctrlKey) || (e.key === "ArrowLeft" && e.ctrlKey)) {
        openMedia(findTypeAndPreventDefault("PREQUEL"));
      } else if ((e.key === "j" && !e.ctrlKey) || (e.key === "ArrowDown" && e.ctrlKey)) {
        const media = findTypeAndPreventDefault("ADAPTATION") || findTypeAndPreventDefault("ALTERNATIVE");
        openMedia(media);
      } else if ((e.key === "k" && !e.ctrlKey) || (e.key === "ArrowUp" && e.ctrlKey)) {
        openMedia(findTypeAndPreventDefault("SOURCE") || findTypeAndPreventDefault("PARENT"));
      }
    }, { signal: keyController.signal });
  });

  const mutateBothFavourite = (isFavourite, variables) => {
    const id = variables[shownMediaData()?.data.data.Media?.type] ?? null;
    if (shownMediaData()?.data.data.Media?.id === id) {
      setIsFavourite(isFavourite);
      mutateBothAnilistData(api => {
        api.data.data.Media.isFavourite = isFavourite;
        return api;
      });
    }
  };

  let pageElement;
  let navigationElement;
  const slideElements = sub => {
    const selectors = swipeSlideSelectors[sub ?? "overview"] ?? [":scope > .view > *"];
    const elements = [...pageElement.querySelectorAll(selectors.join(", "))];
    if (!sub && matchMedia("(width < 50em)").matches) {
      elements.push(...pageElement.querySelectorAll(":scope > .side > :is(.details, .rankings, .tags, .links), :scope > .side > .actions > :not(.list-entry-quick-edit), .list-entry-quick-edit > :not(.add, .floating)"));
    }
    return elements;
  };

  createSubNavigationScroll(() => navigationElement, () => true);

  const belowNavigationTop = touch => touch.clientY >= navigationElement.getBoundingClientRect().top;

  const subPageSwitch = createQuickSwitch({
    acceptSwipe: belowNavigationTop,
    slideElements: () => slideElements(params.sub),
    target: direction => {
      const links = [...navigationElement.querySelectorAll("a")];
      const selectedIndex = links.findIndex(link => link.classList.contains("selected"));
      const targetLink = selectedIndex === -1 ? undefined : links[selectedIndex + direction];
      return targetLink && (() => targetLink.click());
    },
  });

  const startDateValue = media => {
    const { year, month, day } = media.startDate || {};
    if (!year) return Infinity;
    return year * 10000 + (month || 12) * 100 + (day || 31);
  };

  const pickRelation = relationType => {
    const media = shownMediaData()?.data.data.Media;
    let candidates = [];
    for (const edge of media?.relations?.edges || []) {
      if (edge.relationType === relationType) candidates.push(edge.node);
    }
    if (candidates.length <= 1) return candidates[0];

    const onList = candidates.filter(node => node.mediaListEntry);
    if (onList.length === 1) return onList[0];
    if (onList.length > 1) candidates = onList;

    const sameType = candidates.filter(node => node.type === media.type);
    if (sameType.length === 1) return sameType[0];
    if (sameType.length > 1) candidates = sameType;

    return candidates.reduce((first, node) => startDateValue(node) < startDateValue(first) ? node : first);
  };

  const mediaSwitch = createQuickSwitch({
    acceptSwipe: touch => !belowNavigationTop(touch),
    slideElements: () => {
      const quickEditSelector = matchMedia("(width < 50em)").matches
        ? ".list-entry-quick-edit > :not(.add, .floating)"
        : ".list-entry-quick-edit > :not(.floating), .list-entry-quick-edit > .floating > *";
      const viewSelectors = swipeSlideSelectors[params.sub ?? "overview"] ?? [":scope > .view > *"];
      return [...pageElement.querySelectorAll([
        ":scope > :not(.side, .heading, .view)",
        ":scope > .heading > *",
        ":scope > .side > :not(.actions)",
        ":scope > .side > .actions > :not(.list-entry-quick-edit)",
        quickEditSelector,
        ...viewSelectors,
      ].join(", "))];
    },
    target: direction => {
      const media = pickRelation(direction === 1 ? "SEQUEL" : "PREQUEL");
      return media && (() => openMedia(media));
    },
  });

  const updateMediaListEntry = entry => {
    if (shownMediaData()?.data.data.Media?.id === entry?.media.id) {
      mutateBothAnilistData(api => {
        api.data.data.Media.mediaListEntry = entry;
        return api;
      });
    }
  };

  return (
    <ErrorBoundary fallback={<PageMessage>Media page error</PageMessage>}>
      <MediaInfoContext.Provider value={{ anilistData: shownMediaData, mediaListEntry, mutateBothAnilistData, jikanData }}>
        <MediaBanner scoped class="media-banner" src={shownMediaData()?.data.data.Media?.bannerImage} loading={loading()} />
        <div
          class="media-page"
          ref={elem => pageElement = elem}
          classList={{ loading: loading(), "sub-page": !!params.sub }}
          onTouchStart={e => {
            subPageSwitch.onTouchStart(e);
            mediaSwitch.onTouchStart(e);
          }}
          onTouchEnd={e => {
            subPageSwitch.onTouchEnd(e);
            mediaSwitch.onTouchEnd(e);
          }}
          onTouchCancel={() => {
            subPageSwitch.onTouchCancel();
            mediaSwitch.onTouchCancel();
          }}
        >
          <aside class="side">
            <div class="cover">
              <Show when={shownMediaData()?.data.data.Media?.coverImage.extraLarge}>
                <img src={shownMediaData().data.data.Media.coverImage.extraLarge} alt="Cover" />
              </Show>
            </div>
            <div class="actions">
              <Show when={shownMediaData()}>
                <Show when={accessToken()}>
                  <ListEntryQuickEdit
                    media={shownMediaData().data.data.Media}
                    entry={mediaListEntry()}
                    scoreOnly={!!params.sub && narrowLayout()}
                    scoreFormat={authUserData()?.data.mediaListOptions.scoreFormat}
                    afterMutation={updateMediaListEntry}
                    onEdit={() => {
                      openEditor(shownMediaData()?.data.data.Media, {
                        setIsFavourite: mutateBothFavourite,
                        mutateMedia: updateMediaListEntry,
                      });
                    }}
                  />
                </Show>
                <div class="shortcuts">
                  <MediaPageApiSwitcher
                    selected="anilist"
                    malHref={shownMediaData().data.data.Media.idMal ? malMediaUrl(shownMediaData().data.data.Media) : undefined}
                    externalHref={`https://anilist.co/${shownMediaData().data.data.Media.type.toLowerCase()}/${shownMediaData().data.data.Media.id}`}
                  />
                  <Trailer id={shownMediaData().data.data.Media.trailer?.id} site={shownMediaData().data.data.Media.trailer?.site} />
                </div>
              </Show>
            </div>
            <Show when={shownMediaData()?.data.data.Media}>{media => (
              <>
                <div class="details">
                  <ExtraInfo media={media()} loading={loading()} />
                </div>
                <div class="rankings">
                  <Rankings rankings={media().rankings} type={media().type} isAdult={media().isAdult} loading={loading()} />
                </div>
                <div class="tags">
                  <Tags tags={media().tags} type={media().type} isAdult={media().isAdult} loading={loading()} />
                </div>
                <div class="links">
                  <ExternalLinks hashtag={media().hashtag} externalLinks={media().externalLinks} />
                </div>
              </>
            )}</Show>
          </aside>
          <div class="heading">
            <div class="title">
              <AnilistMediaInfo />
            </div>
            <div class="genres">
              <MediaGenres genres={shownMediaData()?.data.data.Media?.genres} type={shownMediaData()?.data.data.Media?.type} isAdult={shownMediaData()?.data.data.Media?.isAdult} />
            </div>
          </div>
          <div class="navigation" ref={elem => navigationElement = elem}>
            <Show when={shownMediaData()?.data.data.Media}>{media => (
              <MediaNavigation
                media={media()}
                sub={params.sub}
                relations={media().relations?.edges.length > 0}
                watch={media().type === "ANIME" && (media().streamingEpisodes?.length > 0 || media().externalLinks?.some(link => link.type === "STREAMING"))}
                themes={media().type === "ANIME"}
                friends={!!accessToken()}
              />
            )}</Show>
          </div>
          <Show when={!params.sub}>
            <MediaStats
              media={shownMediaData()?.data.data.Media}
              jikanMedia={jikanData()?.data.data}
              favourite={isFavourite()}
              onFavouriteChange={accessToken() ? setIsFavourite : undefined}
              mutateFavourite={mutateBothFavourite}
            />
            <div class="description">
              <ExpandableDescription text={shownMediaData()?.data.data.Media?.description} loading={!shownMediaData()} />
            </div>
          </Show>
          <div class="view">
            {props.children}
          </div>
        </div>
      </MediaInfoContext.Provider>
    </ErrorBoundary>
  )
}

function MediaStats(props) {
  const ranking = type => props.media?.rankings?.find(rank => rank.allTime && rank.type === type)?.rank;
  const score = value => value > 0 ? (value / 10).toFixed(1) : "–";

  return (
    <dl class="stats">
      <div class="stat">
        <dt>Score</dt>
        <dd class="value">{score(props.media?.averageScore)}</dd>
        <dd class="sub">Mean {score(props.media?.meanScore)}</dd>
      </div>
      <div class="stat">
        <dt>MAL</dt>
        <dd class="value">{props.jikanMedia?.score > 0 ? props.jikanMedia.score.toFixed(2) : "–"}</dd>
        <dd class="sub">{props.jikanMedia?.scored_by ? compactNumber(props.jikanMedia.scored_by) + " users" : "No ratings"}</dd>
      </div>
      <div class="stat">
        <dt>Members</dt>
        <dd class="value">{props.media?.popularity != null ? compactNumber(props.media.popularity) : "–"}</dd>
        <dd class="sub">{ranking("POPULAR") ? "#" + numberCommas(ranking("POPULAR")) + " popular" : "Not ranked"}</dd>
      </div>
      <div class="stat favourites">
        <dt>Favourites</dt>
        <dd class="value">
          <FavouriteToggle
            flat
            showAnilist
            checked={props.favourite}
            idType={props.media?.type}
            variableId={props.media?.id}
            anilistValue={props.media?.favourites}
            anilistLoading={!props.media}
            onChange={props.onFavouriteChange}
            mutateCache={props.mutateFavourite}
          />
        </dd>
        <dd class="sub">{props.jikanMedia?.favorites != null ? "MAL " + compactNumber(props.jikanMedia.favorites) : "MAL –"}</dd>
      </div>
      <div class="stat">
        <dt>Rank</dt>
        <dd class="value">{ranking("RATED") ? "#" + numberCommas(ranking("RATED")) : "–"}</dd>
        <dd class="sub">Highest rated</dd>
      </div>
    </dl>
  );
}

export function MediaInfoHome() {
  const { accessToken } = useAuthentication();
  const { anilistData, mutateBothAnilistData } = useMediaInfo();

  return (
    <ErrorBoundary fallback={<PageMessage>Media page home content error</PageMessage>}>
      <Show when={anilistData()?.data.data.Media}>
        <RelationsPreview relations={anilistData().data.data.Media.relations} modified={anilistData().modified} href={mediaUrl(anilistData().data.data.Media) + "/relations"} />
        <Characters characters={anilistData().data.data.Media.characterPreview?.edges} countryOfOrigin={anilistData().data.data.Media.countryOfOrigin} isAdult={anilistData().data.data.Media.isAdult} />
        <StaffPreview staff={anilistData().data.data.Media.staffPreview?.edges} isAdult={anilistData().data.data.Media.isAdult} />
        <Show when={accessToken()}>
          <FriendsPreview href={mediaUrl(anilistData().data.data.Media) + "/friends"} />
        </Show>
        <Show when={anilistData().data.data.Media.type === "ANIME"}>
          <ThemesPreview mediaId={anilistData().data.data.Media.id} href={mediaUrl(anilistData().data.data.Media) + "/themes"} />
        </Show>
        <WatchPreview streamingEpisodes={anilistData().data.data.Media.streamingEpisodes} href={mediaUrl(anilistData().data.data.Media) + "/episodes"} />
        <RecommendationsPreview
          mediaId={anilistData().data.data.Media.id}
          href={mediaUrl(anilistData().data.data.Media) + "/recommendations"}
          recommendations={anilistData().data.data.Media.recommendations}
          modified={anilistData().modified}
          mutateCache={(i, node) => {
            mutateBothAnilistData(api => {
              api.data.data.Media.recommendations.nodes[i] = node;
              return api;
            });
          }} />
      </Show>
    </ErrorBoundary>
  );
}


export function MediaPageRedirect() {
  const params = useParams();
  const location = useLocation();

  return (
    <Navigate href={"/ani/" + params.type + "/" + params.id + "/" + (params.name || "") + location.search} />
  );
}
