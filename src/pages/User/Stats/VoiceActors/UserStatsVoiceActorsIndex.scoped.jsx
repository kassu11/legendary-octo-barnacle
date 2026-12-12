import { Link } from "@/components/ui/Link.scoped.jsx";
import { Button, ButtonGroup } from "@/components/ui/Button.scoped.jsx";
import { A, useParams } from "@solidjs/router";
import { formatTitleToUrl, numberCommas, plural } from "@/utils/formatUtils.js";
import { createEffect, createSignal, For, Match, on, Show, Switch } from "solid-js";
import { createStore } from "solid-js/store";
import { queries } from "@/api/api.js";
import "./UserStatsVoiceActorsIndex.scoped.css";
import { createAnilistFetcher, sendAnilistFetcher } from "@/api/fetcherUtils.js";
import { createTimer } from "@/hooks/createTimer.js";
import { formatMSToString } from "@/utils/timeUtils.js";
import { createCleanUpAbortController } from "@/utils/abortUtils.js";
import { GridReelAutoFill } from "@/components/ui/GridReelAutoFill.scoped.jsx";

export function StatsAnimeVoiceActors() {
  const params = useParams();

  const [userStatsTime, startUserStatsTimer, stopUserStatsTimer] = createTimer();
  const [userStatsData, setUserStatsData] = createSignal(undefined, { equals: false });
  const userStatsController = createCleanUpAbortController();
  let userStatsFetcher;

  createEffect(() => {
    const signal = userStatsController.abortAndRenew();

    userStatsFetcher = createAnilistFetcher(queries.anilistGetUserAnimeVoiceActors, { name: params.name }, signal);

    sendAnilistFetcher(userStatsFetcher, {
      name: "Anilist user voice actor stats",
      onFetch: () => userStatsController.disable(),
      onStart: startUserStatsTimer,
      onStop: stopUserStatsTimer,
      setValue: (res, { fetcher: f }) => {
        if (f.cacheKey === userStatsFetcher.cacheKey) setUserStatsData(res.data.data.User.statistics.anime.voiceActors);
      }
    });
  });

  return (
    <>
      <p>{formatMSToString(userStatsTime())}</p>
      <Show when={userStatsData()}>
        <StatsVoiceActors genres={userStatsData()} />
      </Show>
    </>
  )
}

function StatsVoiceActors(props) {
  const params = useParams();
  const [mediaIds, setMediaIds] = createSignal(new Set());
  const [characterIds, setCharacterIds] = createSignal(new Set());
  const [state, setState] = createSignal("count");
  const [pageType, setPageType] = createSignal("media");
  const [mediaStore, setMediaStore] = createStore({});
  const [characterStore, setCharacterStore] = createStore({});

  const mediaController = createCleanUpAbortController();
  let mediaFetcher;
  createEffect(() => {
    const pType = pageType();
    const ids = [...mediaIds()];
    if (pType != "media" || !ids.length) return;
    const signal = mediaController.abortAndRenew();

    mediaFetcher = createAnilistFetcher(queries.anilistGetMediasWithIds(ids.length), { id_in: ids }, signal);

    sendAnilistFetcher(mediaFetcher, {
      name: "Anilist media ids",
      onFetch: () => mediaController.disable(),
      setValue: (res, { fetcher: f }) => {
        if (f.cacheKey !== mediaFetcher.cacheKey) return;
        Object.values(res.data.data).forEach(page => {
          page.media.forEach(m => {
            setMediaStore(m.id, m);
          });
        });
      }
    });
  });

  const characterController = createCleanUpAbortController();
  let characterFetcher;
  createEffect(() => {
    const pType = pageType();
    const ids = [...characterIds()];
    if (pType != "characters" || !ids.length) return;

    const signal = characterController.abortAndRenew();

    characterFetcher = createAnilistFetcher(queries.anilistGetCharacterIds(ids.length), { ids }, signal);

    sendAnilistFetcher(characterFetcher, {
      name: "Anilist character ids",
      onFetch: () => characterController.disable(),
      setValue: (res, { fetcher: f }) => {
        if (f.cacheKey !== characterFetcher.cacheKey) return;
        Object.values(res.data.data).forEach(page => {
          page.characters.forEach(c => {
            setCharacterStore(c.id, c);
          });
        });
      }
    });
  });

  createEffect(on(() => props.genres, genres => {
    setMediaIds(current => {
      const newSet = new Set(genres.map(genre => genre.mediaIds.slice(0, 6)).flat())
      // This works basically as a store
      // When props.genres update check if the new set has anything that the old set did not have
      // If so update, otherwise don't
      // This is a quick fix https://github.com/kassu11/legendary-octo-barnacle/issues/235
      // Remake this whole component when you have time :P
      if (newSet.difference(current).size) {
        return newSet;
      }

      return current;
    });
    setCharacterIds(new Set(genres.map(genre => genre.characterIds.slice(0, 6)).flat()));
  }));

  return (
    <section class="user-profile-stats-genres">
      <div class="flex-space-between">
        <h2>Voice actors</h2>
        <ButtonGroup label="View">
          <Button choice aria-pressed={pageType() === "media"} onClick={() => setPageType("media")}>Anime</Button>
          <Button choice aria-pressed={pageType() === "characters"} onClick={() => setPageType("characters")}>Characters</Button>
        </ButtonGroup>
        <ButtonGroup label="Metric">
          <Button choice aria-pressed={state() === "count"} onClick={() => setState("count")}>Count</Button>
          <Switch>
            <Match when={params.type === "anime"}>
              <Button choice aria-pressed={state() === "minutesWatched"} onClick={() => setState("minutesWatched")}>Time Watched</Button>
            </Match>
            <Match when={params.type === "manga"}>
              <Button choice aria-pressed={state() === "chaptersRead"} onClick={() => setState("chaptersRead")}>Chapters Read</Button>
            </Match>
          </Switch>
          <Button choice aria-pressed={state() === "meanScore"} onClick={() => setState("meanScore")}>Mean Score</Button>
        </ButtonGroup>
      </div>
      <ol class="grid-column-auto-fill staff">
        <For each={props.genres.sort((a, b) => b[state()] - a[state()] || a.voiceActor.name.userPreferred.localeCompare(b.voiceActor.name.userPreferred))}>{(genre, i) => (
          <li class="item">
            <div class="flex-space-between staff-name-wrapper">
              <h2>
                <Link href={"/ani/staff/" + genre.voiceActor.id + "/" + formatTitleToUrl(genre.voiceActor.name.userPreferred)}>
                  {genre.voiceActor.name.userPreferred}
                </Link>
              </h2>
              <p class="ranking">#{i() + 1}</p>
            </div>
            <div class="inline-container">
              <div class="main-content">
                <img class="staff-cover" src={genre.voiceActor.image.large} alt="Staff profile cover" />
                <ol class="flex-space-between stats">
                  <li>
                    <p class="value">{numberCommas(genre.count || 0)}</p>
                    <p class="title">Count</p>
                  </li>
                  <li>
                    <p class="value">{(genre.meanScore || 0)}</p>
                    <p class="title">Mean score</p>
                  </li>
                  <li>
                    <Switch>
                      <Match when={params.type === "anime"}>
                        <p class="value">
                          <Show when={Math.floor(genre.minutesWatched / 60 / 24)}>{days => <>{numberCommas(days())} day{plural(days())} </>}</Show>
                          <Show when={Math.floor(genre.minutesWatched / 60 % 24)}>{hours => <>{numberCommas(hours())} hour{plural(hours())} </>}</Show>
                          <Show when={genre.minutesWatched < 60}>{genre.minutesWatched} minute{plural(genre.minutesWatched)}</Show>
                        </p>
                        <p class="title">Time watched</p>
                      </Match>
                      <Match when={params.type === "manga"}>
                        <p class="value">{numberCommas(genre.chaptersRead)}</p>
                        <p class="title">Chapters read</p>
                      </Match>
                    </Switch>
                  </li>
                </ol>
                <div class="wrapper">
                  <Cards
                    mediaStore={mediaStore}
                    setMediaStore={setMediaStore}
                    characterStore={characterStore}
                    setCharacterStore={setCharacterStore}
                    pageType={pageType()}
                    mediaIds={genre.mediaIds}
                    allMediaIds={mediaIds()}
                    characterIds={genre.characterIds}
                    allCharacterIds={characterIds()}
                  />
                </div>
              </div>
            </div>
          </li>
        )}</For>
      </ol>
    </section>
  );
}

function Cards(props) {
  const params = useParams();
  const [mediaIds, setMediaIds] = createSignal(new Set());
  const [characterIds, setCharacterIds] = createSignal(new Set());

  const mediaController = createCleanUpAbortController();
  let mediaFetcher;
  createEffect(() => {
    const ids = [...mediaIds()];
    if (!ids.length) return;
    const signal = mediaController.abortAndRenew();

    mediaFetcher = createAnilistFetcher(queries.anilistGetMediasWithIds(ids.length), { id_in: ids }, signal);

    sendAnilistFetcher(mediaFetcher, {
      name: "Anilist media ids",
      onFetch: () => mediaController.disable(),
      setValue: (res, { fetcher: f }) => {
        if (f.cacheKey !== mediaFetcher.cacheKey) return;
        Object.values(res.data.data).forEach(page => {
          page.media.forEach(m => {
            props.setMediaStore(m.id, m);
          });
        });
      }
    });
  });

  const characterController = createCleanUpAbortController();
  let characterFetcher;
  createEffect(() => {
    const ids = [...characterIds()];
    if (!ids.length) return;

    const signal = characterController.abortAndRenew();

    characterFetcher = createAnilistFetcher(queries.anilistGetCharacterIds(ids.length), { ids }, signal);

    sendAnilistFetcher(characterFetcher, {
      name: "Anilist character ids",
      onFetch: () => characterController.disable(),
      setValue: (res, { fetcher: f }) => {
        if (f.cacheKey !== characterFetcher.cacheKey) return;
        Object.values(res.data.data).forEach(page => {
          page.characters.forEach(c => {
            props.setCharacterStore(c.id, c);
          });
        });
      }
    });
  });

  let gridReel;

  let fetchNewCards = false;
  createEffect(() => {
    props.mediaIds;
    props.characterIds;
    fetchNewCards = true;
  });
  let preventScrolling = false;
  createEffect(() => {
    props.pageType;
    preventScrolling = true;
    fetchNewCards = true;
    gridReel.scrollLeft = 0;
  });

  return (
    <div class="inline-container">
      <GridReelAutoFill scoped class="grid-reel-auto-fill" ref={elem => gridReel = elem} onScroll={() => {
        if (!fetchNewCards) {
          return;
        }
        if (preventScrolling) {
          preventScrolling = false;
          return;
        }
        fetchNewCards = false;

        if (props.pageType === "media") {
          const set = new Set(props.mediaIds);
          const newFetchData = set.difference(props.allMediaIds);
          newFetchData.forEach(id => props.allMediaIds.add(id));
          setMediaIds(newFetchData);
        } else {
          const set = new Set(props.characterIds);
          const newFetchData = set.difference(props.allCharacterIds);
          newFetchData.forEach(id => props.allCharacterIds.add(id));
          setCharacterIds(newFetchData);
        }
      }}>
        <Switch>
          <Match when={props.pageType === "media"}>
            <For each={props.mediaIds}>{mediaId => (
              <div>
                <A href={"/ani/" + params.type + "/" + mediaId + "/" + formatTitleToUrl(props.mediaStore[mediaId]?.title.userPreferred || "")}>
                  <Show when={props.mediaStore[mediaId]} fallback={<div class="cover-image"> </div>}>
                    <img class="cover-image" src={props.mediaStore[mediaId].coverImage.large} alt="Media cover" />
                  </Show>
                </A>
              </div>
            )}</For>
          </Match>
          <Match when={props.pageType === "characters"}>
            <For each={props.characterIds}>{characterId => (
              <div>
                <A href={"/ani/character/" + characterId + "/" + formatTitleToUrl(props.characterStore[characterId]?.name.userPreferred || "")}>
                  <Show when={props.characterStore[characterId]} fallback={<div class="cover-image"> </div>}>
                    <img class="cover-image" src={props.characterStore[characterId].image.large} alt="Character cover" />
                  </Show>
                </A>
              </div>
            )}</For>
          </Match>
        </Switch>
      </GridReelAutoFill>
    </div>
  );
}
