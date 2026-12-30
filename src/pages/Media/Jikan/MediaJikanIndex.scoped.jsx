import { useNavigate, useParams } from "@solidjs/router";
import { createEffect, createMemo, createRenderEffect, createSignal, ErrorBoundary, onCleanup, onMount, Show, untrack } from "solid-js";
import { queries } from "@/api/api.js";
import { createAnilistFetcher, createJsonGetFetcher, sendAnilistFetcher, sendFetcher } from "@/api/fetcherUtils.js";
import { ExpandableDescription } from "@/components/ExpandableDescription.scoped.jsx";
import { FavouriteToggle } from "@/components/FavouriteToggle.scoped.jsx";
import { createMalMedia } from "@/hooks/createMalMedia.js";
import { createQuickSwitch } from "@/hooks/createQuickSwitch.js";
import { createSubNavigationScroll } from "@/hooks/createSubNavigationScroll";
import useMediaQuery from "@/hooks/useMediaQuery.js";
import { ExternalLinks } from "@/pages/Media/Anilist/ExternalLinks.scoped.jsx";
import { FriendsPreview } from "@/pages/Media/Anilist/Friends.scoped.jsx";
import { ListEntryQuickEdit } from "@/pages/Media/Anilist/ListEntryQuickEdit.scoped.jsx";
import { MediaBanner } from "@/pages/Media/Anilist/Banner.scoped.jsx";
import { MediaPageApiSwitcher } from "@/pages/Media/Anilist/MediaPageApiSwitcher.scoped.jsx";
import { Trailer } from "@/pages/Media/Anilist/Trailer.scoped.jsx";
import { authUserData, getLastMediaPageAnilistData, mediaEditNewerThan, mediaPageMalPreload, setMediaPageAnilistData, setMediaPageMalPreload } from "@/state/globalState";
import { createPageLoading } from "@/state/pageHeight";
import { MediaInfoContext, useAuthentication, useEditMediaEntries, useMediaInfo } from "@/state/providers.js";
import { createCleanUpAbortController } from "@/utils/abortUtils.js";
import { capitalize, compactNumber, mediaUrl, numberCommas } from "@/utils/formatUtils.js";
import { isTypeFunction } from "@/utils/functionUtils.js";
import { malMediaKey, malMediaToAnilist, malMediaUrl, malRelationType } from "@/utils/malUtils.js";
import { setFetcherValueToStorage } from "@/utils/storageUtils.js";
import { CharactersPreview } from "./Characters.scoped.jsx";
import { EpisodesPreview } from "./Episodes.scoped.jsx";
import { ExtraInfoJikan } from "./ExtraInfo.scoped.jsx";
import { MediaGenresJikan } from "./Genres.scoped.jsx";
import { MediaInfo } from "./MediaInfo.scoped.jsx";
import { MediaNavigationJikan } from "./MediaNavigation.scoped.jsx";
import { RecommendationsPreviewJikan } from "./RecommendationsPreview.scoped.jsx";
import { RelationsPreviewJikan } from "./RelationsPreview.scoped.jsx";
import { StaffPreviewJikan } from "./StaffPreview.scoped.jsx";
import { TagsJikan } from "./Tags.scoped.jsx";
import { ThemesPreviewJikan } from "./Themes.scoped.jsx";
import "./MediaJikanIndex.scoped.css";
import { PageMessage } from "@/components/PageMessage.scoped.jsx";
import { setPageTitle } from "@/utils/setPageTitle";

const animeSubPages = new Set(["episodes", "themes"]);
const SOCIAL_SITES = /twitter\.com|\/\/x\.com|youtube\.com|instagram\.com|facebook\.com|tiktok\.com/;

const isAnilistMediaOf = (media, malId, type) => !!media && media.idMal == malId && media.type.toLowerCase() === type;

const swipeSlideSelectors = {
  overview: [":scope > :is(.stats, .description)", ":scope > .view > *"],
  relations: [".relations-page > .filters > :not(.bottom-bar, dialog)", ".relations-page > :not(.filters)"],
  characters: [".entities-page > :not(.entities-list)", ".entities-list > .filters > :not(.bottom-bar, dialog)", ".entities-list > :not(.filters)"],
  staff: [".entities-page > :not(.entities-list)", ".entities-list > .filters > :not(.bottom-bar, dialog)", ".entities-list > :not(.filters)"],
  recommendations: [".recommendations-page > .filters > :not(.bottom-bar, dialog)", ".recommendations-page > :not(.filters)"],
};

export function MediaInfoWrapperJikan(props) {
  const params = useParams();
  const { accessToken } = useAuthentication();
  const { openEditor } = useEditMediaEntries();
  const navigate = useNavigate();
  const narrowLayout = useMediaQuery("(width < 50em)");

  onCleanup(() => setMediaPageMalPreload(undefined));
  // Links set the preloaded media before the navigation, so it is used only after the url has changed
  const preload = createMemo(() => {
    const media = mediaPageMalPreload();
    if (media && media.idMal == params.id && media.type.toLowerCase() === params.type) return media;
  });

  // The type is saved with the response, because MyAnimeList has the same ids for anime and manga
  const [fetchedJikanData, setFetchedJikanData] = createSignal(undefined, { equals: false });
  const [jikanLoading, setJikanLoading] = createSignal(false);
  const jikanData = createMemo(previous => {
    const fetched = fetchedJikanData();
    if (fetched && fetched.data.data.mal_id == params.id && fetched.type === params.type) return fetched;
    if (preload()) return { data: { data: preload().mal }, type: params.type };
    return previous;
  }, undefined, { equals: false });
  createPageLoading(() => jikanLoading() && fetchedJikanData()?.data.data.mal_id != params.id);
  const jikanController = createCleanUpAbortController();
  let jikanFetcher;
  createEffect(() => {
    const signal = jikanController.abortAndRenew();
    const type = params.type;
    const current = jikanFetcher = createJsonGetFetcher(queries.myAnimeListMediaById, { id: params.id, type }, signal);

    sendFetcher(jikanFetcher, {
      name: "Tenrai media page",
      onFetch: () => jikanController.disable(),
      onStart: () => setJikanLoading(true),
      onStop: () => {
        if (current === jikanFetcher) setJikanLoading(false);
      },
      setValue: (res, { fetcher: f }) => {
        if (f.cacheKey === jikanFetcher.cacheKey) setFetchedJikanData({ ...res, type });
      }
    });
  });

  const openedAnilistData = getLastMediaPageAnilistData();
  const [fetchedAnilistData, setFetchedAnilistData] = createSignal(
    isAnilistMediaOf(openedAnilistData?.data.data.Media, params.id, params.type) ? openedAnilistData : undefined,
    { equals: false }
  );
  const [anilistLoading, setAnilistLoading] = createSignal(false);
  const anilistData = createMemo(previous => {
    if (!jikanData()) return undefined;
    const { mal_id } = jikanData().data.data;
    const { type } = jikanData();
    if (isAnilistMediaOf(fetchedAnilistData()?.data.data.Media, mal_id, type)) return fetchedAnilistData();
    if (isAnilistMediaOf(preload()?.anilist, mal_id, type)) return { data: { data: { Media: preload().anilist } } };
    // The new page can load its AniList data while the old page is still shown
    if (isAnilistMediaOf(previous?.data.data.Media, mal_id, type)) return previous;
  }, undefined, { equals: false });
  const anilistMedia = () => anilistData()?.data.data.Media;
  const anilistController = createCleanUpAbortController();
  let anilistFetcher;
  createEffect(() => {
    const signal = anilistController.abortAndRenew();
    const current = anilistFetcher = createAnilistFetcher(queries.anilistMediaById, { idMal: params.id, type: params.type.toUpperCase() }, signal);

    sendAnilistFetcher(anilistFetcher, {
      name: "Anilist media page (MAL)",
      onFetch: () => anilistController.disable(),
      onStart: () => setAnilistLoading(true),
      onStop: () => {
        if (current === anilistFetcher) setAnilistLoading(false);
      },
      onError: res => {
        // Some media are only on MyAnimeList
        if (res?.status !== 404) console.error(res);
      },
      setValue: (res, { fetcher: f }) => {
        if (f.cacheKey === anilistFetcher.cacheKey) setFetchedAnilistData(res);
      }
    });
  });

  // Shown behind the MyAnimeList cover until it has loaded
  const openedCover = () => {
    const media = openedAnilistData?.data.data.Media;
    if (isAnilistMediaOf(media, params.id, params.type)) return media.coverImage?.extraLarge;
  };

  const mutateBothAnilistData = mutate => {
    const data = isTypeFunction(mutate) ? mutate(untrack(anilistData)) : mutate;
    setFetcherValueToStorage(data);
    setFetchedAnilistData(data);
  };

  const jikanMedia = createMemo(() => {
    if (jikanData()) return malMediaToAnilist(jikanData().data.data, jikanData().type, authUserData()?.data.options?.titleLanguage);
  });

  const relations = createMemo(() => {
    const edges = [];
    for (const { relation, entry } of jikanData()?.data.data.relations || []) {
      for (const { type, mal_id, name, media_type, images } of entry) {
        if (type !== "anime" && type !== "manga") continue;
        edges.push({ key: malMediaKey(type, mal_id), relationType: malRelationType(relation), type, media: { mal_id, title: name, type: media_type, images } });
      }
    }
    return edges;
  });
  const [relationMedia, relationDetailsLoading] = createMalMedia(relations);

  const mediaListEntry = createMemo(() => {
    const editedEntry = mediaEditNewerThan(anilistMedia()?.id, anilistData()?.modified);
    return editedEntry === undefined ? anilistMedia()?.mediaListEntry : editedEntry;
  });

  const [isFavourite, setIsFavourite] = createSignal(false);
  createRenderEffect(() => setIsFavourite(anilistMedia()?.isFavourite ?? false));

  const mutateBothFavourite = (isFavourite, variables) => {
    if (!anilistMedia() || anilistMedia().id !== variables[anilistMedia().type]) return;
    mutateBothAnilistData(api => {
      api.data.data.Media.isFavourite = isFavourite;
      return api;
    });
  };

  const updateMediaListEntry = entry => {
    if (!anilistMedia() || anilistMedia().id !== entry?.media.id) return;
    mutateBothAnilistData(api => {
      api.data.data.Media.mediaListEntry = entry;
      return api;
    });
  };

  createRenderEffect(() => {
    if (!jikanMedia()) setPageTitle(`${capitalize(params.type)} - LOB`);
    else setPageTitle(jikanMedia().title.userPreferred + (params.sub ? ` - ${params.sub}` : "") + " - LOB");
  });

  const openMedia = media => {
    if (!media) return;
    setMediaPageMalPreload(media);
    const sub = media.type === "ANIME" || !animeSubPages.has(params.sub) ? params.sub : undefined;
    navigate(malMediaUrl(media) + (sub ? "/" + sub : ""));
  };

  const startDateValue = media => {
    const { year, month, day } = media.startDate || {};
    if (!year) return Infinity;
    return year * 10000 + (month || 12) * 100 + (day || 31);
  };

  // Media on the list first, then media of the same type, then the oldest one
  const pickRelation = relationType => {
    const rank = media => (media.mediaListEntry ? 0 : 2) + (media.type === jikanMedia().type ? 0 : 1);
    let picked;
    for (const edge of relations()) {
      if (edge.relationType !== relationType) continue;
      const media = relationMedia().get(edge.key).media;
      if (!picked || rank(media) < rank(picked) || (rank(media) === rank(picked) && startDateValue(media) < startDateValue(picked))) picked = media;
    }
    return picked;
  };

  const keyController = createCleanUpAbortController();
  onMount(() => {
    window.addEventListener("keydown", e => {
      if (e.target !== document.body || e.shiftKey || e.altKey) return;

      // MyAnimeList has no source relation, the source is also an adaptation
      let relationTypes;
      if ((e.key === "l" && !e.ctrlKey) || (e.key === "ArrowRight" && e.ctrlKey)) relationTypes = ["SEQUEL"];
      else if ((e.key === "h" && !e.ctrlKey) || (e.key === "ArrowLeft" && e.ctrlKey)) relationTypes = ["PREQUEL"];
      else if ((e.key === "j" && !e.ctrlKey) || (e.key === "ArrowDown" && e.ctrlKey)) relationTypes = ["ADAPTATION", "ALTERNATIVE"];
      else if ((e.key === "k" && !e.ctrlKey) || (e.key === "ArrowUp" && e.ctrlKey)) relationTypes = ["PARENT", "ADAPTATION"];
      if (!relationTypes) return;

      e.preventDefault();
      openMedia(pickRelation(relationTypes[0]) || (relationTypes[1] && pickRelation(relationTypes[1])));
    }, { signal: keyController.signal });
  });

  let pageElement;
  let navigationElement;
  const slideElements = sub => {
    const selectors = swipeSlideSelectors[sub ?? "overview"] ?? [":scope > .view > *"];
    const elements = [...pageElement.querySelectorAll(selectors.join(", "))];
    if (!sub && matchMedia("(width < 50em)").matches) {
      elements.push(...pageElement.querySelectorAll(":scope > .side > :is(.details, .tags, .links), :scope > .side > .actions > :not(.list-entry-quick-edit), .list-entry-quick-edit > :not(.add, .floating)"));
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

  const description = () => {
    const { synopsis, background } = jikanData()?.data.data || {};
    return [synopsis, background && "**Background**\n\n" + background].filter(Boolean).join("\n\n");
  };

  const externalLinks = createMemo(() => {
    const links = [];
    for (const { name, url } of jikanData()?.data.data.streaming || []) links.push({ site: name, url, type: "STREAMING" });
    for (const { name, url } of jikanData()?.data.data.external || []) links.push({ site: name, url, type: SOCIAL_SITES.test(url) ? "SOCIAL" : "INFO" });
    return links;
  });

  const hasEpisodes = () => jikanMedia().type === "ANIME" && (jikanMedia().episodes !== 1 || jikanData().data.data.streaming?.length > 0);

  return (
    <ErrorBoundary fallback={<PageMessage>MyAnimeList media page error</PageMessage>}>
      <MediaInfoContext.Provider value={{ anilistData, mediaListEntry, mutateBothAnilistData, jikanData, jikanLoading, jikanMedia, relations, relationMedia, relationDetailsLoading }}>
        <MediaBanner scoped class="media-banner" src={anilistMedia()?.bannerImage} loading={jikanLoading()} />
        <div
          class="media-page"
          ref={elem => pageElement = elem}
          classList={{ loading: jikanLoading(), "sub-page": !!params.sub }}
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
            <div class="cover" style={{ "background-image": openedCover() && `url("${openedCover()}")` }}>
              <Show when={jikanMedia()?.coverImage.extraLarge}>
                <img src={jikanMedia().coverImage.extraLarge} alt="Cover" />
              </Show>
            </div>
            <div class="actions">
              <Show when={jikanMedia()}>
                <Show when={accessToken() && anilistLoading() && !anilistMedia()}>
                  <div class="quick-edit-loader" />
                </Show>
                <Show when={accessToken() && anilistMedia()}>
                  <ListEntryQuickEdit
                    media={anilistMedia()}
                    entry={mediaListEntry()}
                    scoreOnly={!!params.sub && narrowLayout()}
                    scoreFormat={authUserData()?.data.mediaListOptions.scoreFormat}
                    afterMutation={updateMediaListEntry}
                    onEdit={() => {
                      openEditor(anilistMedia(), {
                        setIsFavourite: (isFavourite, variables) => {
                          setIsFavourite(isFavourite);
                          mutateBothFavourite(isFavourite, variables);
                        },
                        mutateMedia: updateMediaListEntry,
                      });
                    }}
                  />
                </Show>
                <div class="shortcuts">
                  <MediaPageApiSwitcher
                    selected="mal"
                    anilistHref={anilistData()?.data.data.Media && mediaUrl(anilistData().data.data.Media)}
                    externalHref={jikanData().data.data.url}
                    loading={anilistLoading()}
                    onSwitch={() => setMediaPageAnilistData(anilistData())}
                  />
                  <Trailer id={jikanData().data.data.trailer?.youtube_id} site="youtube" />
                </div>
              </Show>
            </div>
            <Show when={jikanData()?.data.data}>{media => (
              <>
                <div class="details">
                  <ExtraInfoJikan media={media()} loading={jikanLoading()} />
                </div>
                <div class="tags">
                  <TagsJikan themes={media().themes} demographics={media().demographics} explicitGenres={media().explicit_genres} />
                </div>
                <div class="links">
                  <ExternalLinks externalLinks={externalLinks()} />
                </div>
              </>
            )}</Show>
          </aside>
          <div class="heading">
            <div class="title">
              <MediaInfo media={jikanMedia()} nextAiringEpisode={anilistMedia()?.nextAiringEpisode} />
            </div>
            <div class="genres">
              <MediaGenresJikan genres={jikanData()?.data.data.genres} type={jikanMedia()?.type} isAdult={jikanMedia()?.isAdult} />
            </div>
          </div>
          <div class="navigation" ref={elem => navigationElement = elem}>
            <Show when={jikanMedia()}>
              <MediaNavigationJikan
                media={jikanMedia()}
                sub={params.sub}
                relations={relations().length > 0}
                episodes={hasEpisodes()}
                themes={jikanMedia().type === "ANIME"}
                friends={!!accessToken() && !!anilistMedia()}
              />
            </Show>
          </div>
          <Show when={!params.sub}>
            <MediaStats
              jikanMedia={jikanData()?.data.data}
              anilistMedia={anilistMedia()}
              favourite={isFavourite()}
              onFavouriteChange={accessToken() ? setIsFavourite : undefined}
              mutateFavourite={mutateBothFavourite}
            />
            <div class="description">
              <ExpandableDescription text={description()} loading={!jikanData()} />
            </div>
          </Show>
          <div class="view">
            {props.children}
          </div>
        </div>
      </MediaInfoContext.Provider>
    </ErrorBoundary>
  );
}

function MediaStats(props) {
  const anilistScore = value => value > 0 ? (value / 10).toFixed(1) : "–";

  return (
    <dl class="stats">
      <div class="stat">
        <dt>Score</dt>
        <dd class="value">{props.jikanMedia?.score > 0 ? props.jikanMedia.score.toFixed(2) : "–"}</dd>
        <dd class="sub">{props.jikanMedia?.scored_by ? compactNumber(props.jikanMedia.scored_by) + " users" : "No ratings"}</dd>
      </div>
      <div class="stat">
        <dt>AniList</dt>
        <dd class="value">{anilistScore(props.anilistMedia?.averageScore)}</dd>
        <dd class="sub">Mean {anilistScore(props.anilistMedia?.meanScore)}</dd>
      </div>
      <div class="stat">
        <dt>Members</dt>
        <dd class="value">{props.jikanMedia?.members != null ? compactNumber(props.jikanMedia.members) : "–"}</dd>
        <dd class="sub">{props.jikanMedia?.popularity ? "#" + numberCommas(props.jikanMedia.popularity) + " popular" : "Not ranked"}</dd>
      </div>
      <div class="stat favourites">
        <dt>Favourites</dt>
        <dd class="value">
          <FavouriteToggle
            flat
            checked={props.favourite}
            idType={props.anilistMedia?.type}
            variableId={props.anilistMedia?.id}
            onChange={props.onFavouriteChange}
            mutateCache={props.mutateFavourite}
          />
          <span>{props.jikanMedia?.favorites != null ? compactNumber(props.jikanMedia.favorites) : "–"}</span>
        </dd>
        <dd class="sub">AniList {props.anilistMedia?.favourites != null ? compactNumber(props.anilistMedia.favourites) : "–"}</dd>
      </div>
      <div class="stat">
        <dt>Rank</dt>
        <dd class="value">{props.jikanMedia?.rank ? "#" + numberCommas(props.jikanMedia.rank) : "–"}</dd>
        <dd class="sub">Highest rated</dd>
      </div>
    </dl>
  );
}

export function MediaInfoHomeJikan() {
  const { accessToken } = useAuthentication();
  const { anilistData, jikanData, jikanLoading, jikanMedia, relations, relationMedia } = useMediaInfo();
  const id = () => jikanData().data.data.mal_id;
  const type = () => jikanData().type;
  const href = () => malMediaUrl(jikanMedia());
  const hasThemes = () => {
    const { theme } = jikanData().data.data;
    if (!theme) return true;
    const { openings, endings } = theme;
    return openings?.length > 0 || endings?.length > 0;
  };

  return (
    <ErrorBoundary fallback={<PageMessage>MyAnimeList media page home content error</PageMessage>}>
      <Show when={jikanData()}>
        <RelationsPreviewJikan relations={relations()} relationMedia={relationMedia()} loading={jikanLoading() && !jikanData().data.data.relations} href={href() + "/relations"} />
        <CharactersPreview id={id()} type={type()} href={href() + "/characters"} />
        <StaffPreviewJikan id={id()} type={type()} authors={jikanData().data.data.authors} href={href() + "/staff"} />
        <Show when={accessToken() && anilistData()}>
          <FriendsPreview href={href() + "/friends"} />
        </Show>
        <Show when={type() === "anime"}>
          <ThemesPreviewJikan id={id()} loaders={hasThemes()} href={href() + "/themes"} />
          <EpisodesPreview id={id()} loaders={jikanMedia().status !== "NOT_YET_RELEASED" && jikanMedia().episodes !== 1} href={href() + "/episodes"} />
        </Show>
        <RecommendationsPreviewJikan id={id()} type={type()} href={href() + "/recommendations"} />
      </Show>
    </ErrorBoundary>
  );
}
