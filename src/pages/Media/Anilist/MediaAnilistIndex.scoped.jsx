import { A, Navigate, useLocation, useNavigate, useParams, useSearchParams } from "@solidjs/router";
import { AnilistRelationsPreview } from "./RelationsPreview.scoped.jsx";
import Characters from "@/pages/Media/Anilist/Characters.scoped.jsx";
import { createEffect, createMemo, createRenderEffect, createSignal, ErrorBoundary, For, Match, on, onCleanup, onMount, Show, Switch } from "solid-js";
import { Markdown } from "@/components/Markdown.scoped.jsx";
import { StaffPreview } from "./StaffPreview.scoped.jsx";
import Friends from "@/pages/Media/Anilist/Friends.scoped.jsx";
import AnimeThemes from "@/components/media/AnimeThemes.scoped.jsx";
import { RecommendationsPreview } from "./RecommendationsPreview.scoped.jsx";
import { MediaInfoContext, useAuthentication, useEditMediaEntries, useMediaInfo } from "@/state/providers.js";
import { AnilistMediaInfo } from "./MediaInfo.scoped.jsx";
import { Tags } from "@/pages/Media/Anilist/Tags.scoped.jsx";
import { Genres } from "@/pages/Media/Anilist/Genres.scoped.jsx";
import { Rankings } from "@/pages/Media/Anilist/Rankings.scoped.jsx";
import { ExtraInfo } from "@/pages/Media/Anilist/ExtraInfo.scoped.jsx";
import { ExternalLinks } from "@/pages/Media/ExternalLinks.scoped.jsx";
import { MediaPageScores } from "@/pages/Media/Scores.scoped.jsx";
import "./MediaAnilistIndex.scoped.css";
import { queries } from "@/api/api.js";
import { formatTitleToUrl, mediaUrl } from "@/utils/formatUtils.js";
import { navigationUtils } from "@/utils/utils.js";
import { MediaNavigation } from "./MediaNavigation.scoped.jsx";
import { MediaBanner } from "./Banner.scoped.jsx";
import { FavouriteToggleOld } from "@/components/FavouriteToggleOld.scoped.jsx";
import { Trailer } from "@/pages/Media/Trailer.scoped.jsx";
import { isTypeFunction } from "@/utils/functionUtils.js";
import { createAnilistFetcher, createJsonGetFetcher, sendAnilistFetcher, sendFetcher } from "@/api/fetcherUtils.js";
import { setFetcherValueToStorage } from "@/utils/storageUtils.js";
import { createTimer } from "@/hooks/createTimer.js";
import { MediaPageApiSwitcher } from "@/pages/Media/MediaPageApiSwitcher.scoped.jsx";
import { createCleanUpAbortController } from "@/utils/abortUtils.js";
import { authUserData, globalEditedMedia, mediaPageAnilistData, setMediaPageAnilistData } from "@/state/globalState";
import { ListEntryQuickEdit } from "./ListEntryQuickEdit.scoped.jsx";
import { GridReelAutoFill } from "@/components/ui/GridReelAutoFill.scoped.jsx";

export function MediaInfoContent(props) {
  const params = useParams();
  const [searchParams] = useSearchParams();
  const { accessToken } = useAuthentication();
  const [isFavourite, setIsFavourite] = createSignal();
  const [loading, setLoading] = createSignal(false);
  const [time, startTimer, stopTimer] = createTimer();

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
      onStart: time => {
        startTimer(time);
        setLoading(true);
      },
      onStop: time => {
        stopTimer(time);
        setLoading(false);
      },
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
        navigationUtils.navigateToMediaPage(navigate, findTypeAndPreventDefault("SEQUEL"));
      } else if ((e.key === "h" && !e.ctrlKey) || (e.key === "ArrowLeft" && e.ctrlKey)) {
        navigationUtils.navigateToMediaPage(navigate, findTypeAndPreventDefault("PREQUEL"));
      } else if ((e.key === "j" && !e.ctrlKey) || (e.key === "ArrowDown" && e.ctrlKey)) {
        const media = findTypeAndPreventDefault("ADAPTATION") || findTypeAndPreventDefault("ALTERNATIVE");
        navigationUtils.navigateToMediaPage(navigate, media);
      } else if ((e.key === "k" && !e.ctrlKey) || (e.key === "ArrowUp" && e.ctrlKey)) {
        navigationUtils.navigateToMediaPage(navigate, findTypeAndPreventDefault("SOURCE") || findTypeAndPreventDefault("PARENT"));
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
        <div class="media-page-content" classList={{loading: loading()}}>
          <aside class="media-page-left-aside">
            <Show when={mediaPageAnilistData()}>
              <img src={mediaPageAnilistData()?.data.data.Media?.coverImage.extraLarge} alt="Cover" class="media-page-cover" />
              <MediaPageApiSwitcher anilistData={mediaPageAnilistData} jikanData={jikanData} />
              <MediaPageScores />
              <Show when={accessToken()}>
                <ListEntryQuickEdit
                  media={mediaPageAnilistData().data.data.Media}
                  entry={mediaListEntry()}
                  scoreFormat={authUserData()?.data.mediaListOptions.scoreFormat}
                  afterMutation={updateMediaListEntry}
                  onEdit={() => {
                    openEditor(mediaPageAnilistData()?.data.data.Media, {
                      setIsFavourite: mutateBothFavourite,
                      mutateMedia: updateMediaListEntry,
                    });
                  }}
                />
                <FavouriteToggleOld
                  checked={isFavourite()}
                  onChange={setIsFavourite}
                  idType={mediaPageAnilistData()?.data.data.Media.type}
                  variableId={mediaPageAnilistData()?.data.data.Media.id}
                  anilistValue={mediaPageAnilistData()?.data.data.Media.favourites}
                  jikanValue={jikanData()?.data.favorites}
                  mutateCache={mutateBothFavourite}
                />
              </Show>
              <Trailer id={mediaPageAnilistData()?.data.data.Media?.trailer?.id} site={mediaPageAnilistData()?.data.data.Media?.trailer?.site} />
              <Show when={mediaPageAnilistData()?.data.data.Media.studios?.edges.filter(edge => edge.isMain)}>{edges => (
                <Show when={edges().length > 0}>
                  <div>
                    <h2>Studios</h2>
                    <ol>
                      <For each={edges()}>{edge => (
                        <li>
                          <A href={"/ani/studio/" + edge.node.id + "/" + formatTitleToUrl(edge.node.name) + (mediaPageAnilistData().data.data.Media.isAdult ? "?age=any" : "")}>
                            {edge.node.name}
                          </A>
                        </li>
                      )}</For>
                    </ol>
                  </div>
                </Show>
              )}</Show>
              <Show when={mediaPageAnilistData()?.data.data.Media.studios?.edges.filter(edge => edge.isMain === false)}>{edges => (
                <Show when={edges().length > 0}>
                  <div>
                    <h2>Producers</h2>
                    <ol>
                      <For each={edges()}>{edge => (
                        <li>
                          <A href={"/ani/studio/" + edge.node.id + "/" + formatTitleToUrl(edge.node.name) + (mediaPageAnilistData().data.data.Media.isAdult ? "?age=any" : "")}>
                            {edge.node.name}
                          </A>
                        </li>
                      )}</For>
                    </ol>
                  </div>
                </Show>
              )}</Show>
              <ExternalLinks hashtag={mediaPageAnilistData()?.data.data.Media.hashtag} externalLinks={mediaPageAnilistData()?.data.data.Media.externalLinks} />
              <ExtraInfo media={mediaPageAnilistData()?.data.data.Media} loading={loading()} />
              <Rankings rankings={mediaPageAnilistData()?.data.data.Media.rankings} loading={loading()} />
              <Genres genres={mediaPageAnilistData()?.data.data.Media.genres} type={mediaPageAnilistData()?.data.data.Media.type} isAdult={mediaPageAnilistData()?.data.data.Media.isAdult} loading={loading()} />
              <Tags tags={mediaPageAnilistData()?.data.data.Media.tags} type={mediaPageAnilistData()?.data.data.Media.type} isAdult={mediaPageAnilistData()?.data.data.Media.isAdult} loading={loading()} />
            </Show>
          </aside>
          <section class="media-page-main">
            <AnilistMediaInfo scoped class="anilist-media-info" time={time} />
            <Show when={mediaPageAnilistData()?.data.data.Media}>{media => (
              <>
                <Show when={media().description}>
                  <div class="media-page-description">
                    <Markdown text={media().description} singleLineBreaks={false} />
                  </div>
                </Show>
                <MediaNavigation media={media()} sub={params.sub} />
              </>
            )}</Show>
            <div class="media-page-view" classList={{ "sub-page": params.sub }}>
              {props.children}
            </div>
          </section>
        </div>
      </MediaInfoContext.Provider>
    </ErrorBoundary>
  )
}

export function MediaInfoHome() {
  const { accessToken } = useAuthentication();
  const { anilistData, mutateBothAnilistData } = useMediaInfo();

  return (
    <ErrorBoundary fallback="Media page home content error">
      <Show when={anilistData()?.data.data.Media}>
        <AnilistRelationsPreview relations={anilistData().data.data.Media.relations}/>
        <Characters characters={anilistData().data.data.Media.characterPreview?.edges} countryOfOrigin={anilistData().data.data.Media.countryOfOrigin} isAdult={anilistData().data.data.Media.isAdult} />
        <StaffPreview staff={anilistData().data.data.Media.staffPreview?.edges} isAdult={anilistData().data.data.Media.isAdult} />
        <Show when={accessToken()}>
          <Friends />
        </Show>
        <AnimeThemes />
        <StreamingEpisodes streamingEpisodes={anilistData().data.data.Media.streamingEpisodes} />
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

function StreamingEpisodes(props) {
  return (
    <Show when={props.streamingEpisodes?.length}>
      <div class="no-overflow media-page-watch-episodes">
        <h2>Watch</h2>
        <GridReelAutoFill scoped class="grid-reel-auto-fill">
          <For each={props.streamingEpisodes}>{episode => (
            <div>
              <Switch>
                <Match when={episode.site === "Crunchyroll"}>
                  <a href={episode.url} target="_black">
                    <img src={episode.thumbnail} alt="Episode thumbnail" />
                    <div class="wrapper">
                      <p>{episode.title}</p>
                    </div>
                  </a>
                </Match>
              </Switch>
            </div>
          )}</For>
        </GridReelAutoFill>
      </div>
    </Show>
  );
}

