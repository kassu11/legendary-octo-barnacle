import { Navigate, useLocation, useNavigate, useParams, useSearchParams } from "@solidjs/router";
import { RelationsPreview } from "./RelationsPreview.scoped.jsx";
import Characters from "@/pages/Media/Anilist/Characters.scoped.jsx";
import { createEffect, createMemo, createRenderEffect, createSignal, ErrorBoundary, Match, on, onCleanup, onMount, Show, Switch } from "solid-js";
import { Markdown } from "@/components/Markdown.scoped.jsx";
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
import { compactNumber, mediaUrl, numberCommas } from "@/utils/formatUtils.js";
import { MediaNavigation } from "./MediaNavigation.scoped.jsx";
import { MediaBanner } from "./Banner.scoped.jsx";
import { FavouriteToggle } from "@/components/FavouriteToggle.scoped.jsx";
import { Trailer } from "./Trailer.scoped.jsx";
import { isTypeFunction } from "@/utils/functionUtils.js";
import { createAnilistFetcher, createJsonGetFetcher, sendAnilistFetcher, sendFetcher } from "@/api/fetcherUtils.js";
import { setFetcherValueToStorage } from "@/utils/storageUtils.js";
import { MediaPageApiSwitcher } from "./MediaPageApiSwitcher.scoped.jsx";
import { createCleanUpAbortController } from "@/utils/abortUtils.js";
import { authUserData, globalEditedMedia, mediaPageAnilistData, setMainNavigationHidden, setMediaPageAnilistData } from "@/state/globalState";
import { ListEntryQuickEdit } from "./ListEntryQuickEdit.scoped.jsx";
import { ChevronDownIcon } from "@/assets/icons.jsx";
import useMediaQuery from "@/hooks/useMediaQuery.js";

const animeSubPages = new Set(["episodes", "themes"]);

const swipeSlideSelectors = {
  overview: [":scope > :is(.stats, .description)", ".view > *"],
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
    const media = mediaPageAnilistData()?.data.data.Media;
    const editedEntry = globalEditedMedia[media?.id];
    return editedEntry === undefined ? media?.mediaListEntry : editedEntry;
  });

  createRenderEffect(on(mediaPageAnilistData, apiResponse => {
    setIsFavourite(apiResponse?.data.data.Media?.isFavourite ?? false);
  }));

  const [_jikanData, setJikanData] = createSignal(undefined, { equals: false });
  const jikanData = createMemo(() => {
    if (mediaPageAnilistData()?.data.data.Media.id == params.id && mediaPageAnilistData()?.data.data.Media.idMal === _jikanData()?.data.data.mal_id) {
      return _jikanData();
    }
    return undefined
  });
  const jikanController = createCleanUpAbortController();
  let jikanFetcher;
  createEffect(() => {
    if (mediaPageAnilistData()?.data.data.Media.type.toLowerCase() !== params.type) return;
    if (mediaPageAnilistData()?.data.data.Media.id != params.id) return;
    const id = mediaPageAnilistData()?.data.data.Media.idMal;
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
    if (!mediaPageAnilistData()) return;
    if (params.sub) {
      document.title = `${mediaPageAnilistData().data.data.Media.title.userPreferred} - ${params.sub} - LOB`;
    } else {
      document.title = `${mediaPageAnilistData().data.data.Media.title.userPreferred} - LOB`;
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
        return mediaPageAnilistData()?.data.data.Media?.relations?.edges?.find(relation => relation?.relationType === type)?.node;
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
    const id = variables[mediaPageAnilistData()?.data.data.Media?.type] ?? null;
    if (mediaPageAnilistData()?.data.data.Media?.id === id) {
      setIsFavourite(isFavourite);
      mutateBothAnilistData(api => {
        api.data.data.Media.isFavourite = isFavourite;
        return api;
      });
    }
  };

  let pageElement;
  let navigationElement;
  let swipeDirection = 0;
  let swipeLeaveAnimations = [];
  const slideElements = sub => {
    const selectors = swipeSlideSelectors[sub ?? "overview"] ?? [".view > *"];
    const elements = [...pageElement.querySelectorAll(selectors.join(", "))];
    if (!sub && matchMedia("(width < 50em)").matches) {
      elements.push(...pageElement.querySelectorAll(":scope > .side > :is(.details, .rankings, .tags, .links), :scope > .side > .actions > :not(.list-entry-quick-edit), .list-entry-quick-edit > :not(.add, .floating)"));
    }
    return elements;
  };
  const slide = (elements, from, to, options) => elements.map(element => element.animate([
    { translate: from * 3 + "rem 0", opacity: from ? 0 : 1 },
    { translate: to * 3 + "rem 0", opacity: to ? 0 : 1 },
  ], options));

  const shake = elements => {
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    for (const element of elements) {
      element.animate({ translate: ["0 0", "-6px 0", "5px 0", "-3px 0", "0 0"] }, { duration: 300, easing: "ease-out" });
    }
  };

  const slideIn = (sub, direction, framesLeft) => {
    if (sub !== params.sub) return;
    const elements = slideElements(sub);
    if (elements.length) slide(elements, direction, 0, { duration: 220, easing: "cubic-bezier(.2, .8, .2, 1)" });
    else if (framesLeft > 0) requestAnimationFrame(() => slideIn(sub, direction, framesLeft - 1));
  };

  createEffect(on(() => params.sub, () => {
    for (const animation of swipeLeaveAnimations) animation.cancel();
    swipeLeaveAnimations = [];
    if (swipeDirection) {
      slideIn(params.sub, swipeDirection, 10);
      swipeDirection = 0;
    }

    navigationElement.style.position = "static";
    const targetY = navigationElement.getBoundingClientRect().top + window.scrollY;
    navigationElement.style.position = "";
    if (window.scrollY <= targetY) return;
    window.scrollTo(0, targetY);
    window.addEventListener("scroll", () => setMainNavigationHidden(true), { once: true });
  }, { defer: true }));

  const insideHorizontalScroller = (element, root) => {
    for (let elem = element; elem && elem !== root; elem = elem.parentElement) {
      if (elem.tagName === "DIALOG") return true;
      if (elem.scrollWidth > elem.clientWidth && /auto|scroll/.test(getComputedStyle(elem).overflowX)) return true;
    }
    return false;
  };

  const startDateValue = media => {
    const { year, month, day } = media.startDate || {};
    if (!year) return Infinity;
    return year * 10000 + (month || 12) * 100 + (day || 31);
  };

  const pickRelation = relationType => {
    const media = mediaPageAnilistData()?.data.data.Media;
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

  let mediaSwipeDirection = 0;
  let mediaLeaveAnimations = [];
  let mediaSwipeTimeout;
  const pageSlideElements = () => {
    const quickEditSelector = matchMedia("(width < 50em)").matches
      ? ".list-entry-quick-edit > :not(.add, .floating)"
      : ".list-entry-quick-edit > :not(.floating), .list-entry-quick-edit > .floating > *";
    const viewSelectors = swipeSlideSelectors[params.sub ?? "overview"] ?? [".view > *"];
    return [...pageElement.querySelectorAll([
      ":scope > :not(.side, .heading, .view)",
      ":scope > .heading > *",
      ":scope > .side > :not(.actions)",
      ":scope > .side > .actions > :not(.list-entry-quick-edit)",
      quickEditSelector,
      ...viewSelectors,
    ].join(", "))];
  };

  const finishMediaSwipe = () => {
    clearTimeout(mediaSwipeTimeout);
    for (const animation of mediaLeaveAnimations) animation.cancel();
    mediaLeaveAnimations = [];
    if (mediaSwipeDirection) slide(pageSlideElements(), mediaSwipeDirection, 0, { duration: 220, easing: "cubic-bezier(.2, .8, .2, 1)" });
    mediaSwipeDirection = 0;
  };

  const swipeToMedia = (media, direction) => {
    if (!media) {
      shake(pageSlideElements());
      return;
    }
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) {
      openMedia(media);
      return;
    }

    for (const animation of mediaLeaveAnimations) animation.cancel();
    mediaLeaveAnimations = slide(pageSlideElements(), 0, -direction, { duration: 120, easing: "ease-in", fill: "forwards" });
    mediaLeaveAnimations[0].finished.then(() => {
      mediaSwipeDirection = direction;
      mediaSwipeTimeout = setTimeout(finishMediaSwipe, 4000);
      openMedia(media);
    }, () => {});
  };

  createEffect(() => {
    if (mediaPageAnilistData()?.data.data.Media.id == params.id && mediaSwipeDirection) finishMediaSwipe();
  });
  onCleanup(() => clearTimeout(mediaSwipeTimeout));

  let swipeStart;
  const startSwipe = e => {
    if (e.touches.length !== 1 || insideHorizontalScroller(e.target, e.currentTarget)) {
      swipeStart = undefined;
      return;
    }
    const belowNavigationTop = e.touches[0].clientY >= navigationElement.getBoundingClientRect().top;
    swipeStart = { x: e.touches[0].clientX, y: e.touches[0].clientY, time: e.timeStamp, belowNavigationTop };
  };
  const endSwipe = e => {
    if (!swipeStart) return;
    const deltaX = e.changedTouches[0].clientX - swipeStart.x;
    const deltaY = e.changedTouches[0].clientY - swipeStart.y;
    const duration = e.timeStamp - swipeStart.time;
    const { belowNavigationTop } = swipeStart;
    swipeStart = undefined;
    if (Math.abs(deltaX) < 60 || Math.abs(deltaX) < Math.abs(deltaY) * 2 || duration > 800) return;

    if (!belowNavigationTop) {
      swipeToMedia(pickRelation(deltaX < 0 ? "SEQUEL" : "PREQUEL"), deltaX < 0 ? 1 : -1);
      return;
    }

    const links = [...navigationElement.querySelectorAll("a")];
    const selectedIndex = links.findIndex(link => link.classList.contains("selected"));
    if (selectedIndex === -1) return;
    const direction = deltaX < 0 ? 1 : -1;
    const targetLink = links[selectedIndex + direction];
    if (!targetLink) {
      shake(slideElements(params.sub));
      return;
    }

    if (matchMedia("(prefers-reduced-motion: reduce)").matches) {
      targetLink.click();
      return;
    }

    swipeDirection = direction;
    for (const animation of swipeLeaveAnimations) animation.cancel();
    swipeLeaveAnimations = slide(slideElements(params.sub), 0, -direction, { duration: 120, easing: "ease-in", fill: "forwards" });
    if (swipeLeaveAnimations.length === 0) {
      targetLink.click();
      return;
    }
    swipeLeaveAnimations[0].finished.then(() => targetLink.click(), () => {});
  };

  const updateMediaListEntry = entry => {
    if (mediaPageAnilistData()?.data.data.Media?.id === entry?.media.id) {
      mutateBothAnilistData(api => {
        api.data.data.Media.mediaListEntry = entry;
        return api;
      });
    }
  };

  return (
    <ErrorBoundary fallback="Media page error">
      <MediaInfoContext.Provider value={{ anilistData: mediaPageAnilistData, mediaListEntry, mutateBothAnilistData, jikanData }}>
        <MediaBanner scoped class="media-banner" src={mediaPageAnilistData()?.data.data.Media?.bannerImage} loading={loading()} />
        <div class="media-page" ref={elem => pageElement = elem} classList={{ loading: loading(), "sub-page": !!params.sub }} onTouchStart={startSwipe} onTouchEnd={endSwipe} onTouchCancel={() => swipeStart = undefined}>
          <aside class="side">
            <div class="cover">
              <Show when={mediaPageAnilistData()?.data.data.Media?.coverImage.extraLarge}>
                <img src={mediaPageAnilistData().data.data.Media.coverImage.extraLarge} alt="Cover" />
              </Show>
            </div>
            <div class="actions">
              <Show when={mediaPageAnilistData()}>
                <Show when={accessToken()}>
                  <ListEntryQuickEdit
                    media={mediaPageAnilistData().data.data.Media}
                    entry={mediaListEntry()}
                    scoreOnly={!!params.sub && narrowLayout()}
                    scoreFormat={authUserData()?.data.mediaListOptions.scoreFormat}
                    afterMutation={updateMediaListEntry}
                    onEdit={() => {
                      openEditor(mediaPageAnilistData()?.data.data.Media, {
                        setIsFavourite: mutateBothFavourite,
                        mutateMedia: updateMediaListEntry,
                      });
                    }}
                  />
                </Show>
                <div class="shortcuts">
                  <MediaPageApiSwitcher media={mediaPageAnilistData().data.data.Media} />
                  <Trailer id={mediaPageAnilistData().data.data.Media.trailer?.id} site={mediaPageAnilistData().data.data.Media.trailer?.site} />
                </div>
              </Show>
            </div>
            <Show when={mediaPageAnilistData()?.data.data.Media}>{media => (
              <>
                <div class="details">
                  <ExtraInfo media={media()} loading={loading()} />
                </div>
                <div class="rankings">
                  <Rankings rankings={media().rankings} type={media().type} loading={loading()} />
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
              <MediaGenres genres={mediaPageAnilistData()?.data.data.Media?.genres} type={mediaPageAnilistData()?.data.data.Media?.type} isAdult={mediaPageAnilistData()?.data.data.Media?.isAdult} />
            </div>
          </div>
          <div class="navigation" ref={elem => navigationElement = elem}>
            <Show when={mediaPageAnilistData()?.data.data.Media}>{media => (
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
              media={mediaPageAnilistData()?.data.data.Media}
              jikanMedia={jikanData()?.data.data}
              favourite={isFavourite()}
              onFavouriteChange={accessToken() ? setIsFavourite : undefined}
              mutateFavourite={mutateBothFavourite}
            />
            <MediaDescription text={mediaPageAnilistData()?.data.data.Media?.description} loading={!mediaPageAnilistData()} />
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

function MediaDescription(props) {
  const [expanded, setExpanded] = createSignal(false);
  const [overflowing, setOverflowing] = createSignal(false);
  let box;
  let content;

  createRenderEffect(on(() => props.text, () => setExpanded(false)));

  onMount(() => {
    const observer = new ResizeObserver(() => {
      if (!expanded()) setOverflowing(content.offsetHeight > box.clientHeight + 1);
    });
    observer.observe(content);
    observer.observe(box);
    onCleanup(() => observer.disconnect());
  });

  return (
    <section class="description" classList={{ expanded: expanded(), overflowing: overflowing() }}>
      <h2 class="visually-hidden">Description</h2>
      <div class="text" ref={elem => box = elem} id="media-description-text">
        <div ref={elem => content = elem}>
          <Switch>
            <Match when={props.text}>
              <Markdown text={props.text} singleLineBreaks={false} />
            </Match>
            <Match when={props.loading}>
              <p class="placeholder">Loading description</p>
            </Match>
            <Match when={!props.loading}>
              <p class="placeholder">No description.</p>
            </Match>
          </Switch>
        </div>
      </div>
      <Show when={overflowing()}>
        <button class="toggle" aria-expanded={expanded()} aria-controls="media-description-text" onClick={() => setExpanded(state => !state)}>
          <span class="visually-hidden">
            <Show when={expanded()} fallback="Read more">Show less</Show>
          </span>
          <ChevronDownIcon scoped class="icon" />
        </button>
      </Show>
    </section>
  );
}

export function MediaInfoHome() {
  const { accessToken } = useAuthentication();
  const { anilistData, mutateBothAnilistData } = useMediaInfo();

  return (
    <ErrorBoundary fallback="Media page home content error">
      <Show when={anilistData()?.data.data.Media}>
        <RelationsPreview relations={anilistData().data.data.Media.relations} href={mediaUrl(anilistData().data.data.Media) + "/relations"} />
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
