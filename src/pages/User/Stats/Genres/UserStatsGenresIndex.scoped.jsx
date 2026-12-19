import { useParams } from "@solidjs/router";
import { createEffect, createSignal, on, Show } from "solid-js";
import { createStore } from "solid-js/store";
import { queries } from "@/api/api.js";
import { localizations } from "@/constants/constants.js";
import { GenreItems } from "./GenreItems.scoped.jsx";
import { SortHeaderButtons } from "@/pages/User/Stats/SortHeaderButtons.scoped.jsx";
import { createTimer } from "@/hooks/createTimer.js";
import { formatMSToString } from "@/utils/timeUtils.js";
import { createAnilistFetcher, sendAnilistFetcher } from "@/api/fetcherUtils.js";
import { createCleanUpAbortController } from "@/utils/abortUtils.js";
import "./UserStatsGenresIndex.scoped.css";

export function StatsMediaGenres() {
  const params = useParams();

  const [userStatsTime, startUserStatsTimer, stopUserStatsTimer] = createTimer();
  const [userStatsData, setUserStatsData] = createSignal(undefined, { equals: false });
  const userStatsController = createCleanUpAbortController();
  let userStatsFetcher;
  createEffect(() => {
    const signal = userStatsController.abortAndRenew();
    const { type } = params;

    if (type === localizations.anime) userStatsFetcher = createAnilistFetcher(queries.anilistGetUserAnimeGenres, { name: params.name }, signal);
    if (type === localizations.manga) userStatsFetcher = createAnilistFetcher(queries.anilistGetUserMangaGenres, { name: params.name }, signal);

    sendAnilistFetcher(userStatsFetcher, {
      name: "Anilist user genre stats",
      onFetch: () => userStatsController.disable(),
      onStart: startUserStatsTimer,
      onStop: stopUserStatsTimer,
      setValue: (res, { fetcher: f }) => {
        if (f.cacheKey === userStatsFetcher.cacheKey) setUserStatsData(res.data.data.User.statistics[type].genres);
      }
    });
  });

  return (
    <Show when={userStatsData()}>
      <p>{formatMSToString(userStatsTime())}</p>
      <StatsGenres genres={userStatsData()} />
    </Show>
  )
}

function StatsGenres(props) {
  const [mediaIds, setMediaIds] = createSignal(new Set());
  const [state, setState] = createSignal("count");
  const [store, setStore] = createStore({});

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
            setStore(m.id, m);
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
  }));

  return (
    <section class="user-profile-stats-genres">
      <div class="section-header">
        <h2>Genres</h2>
        <SortHeaderButtons state={state()} setState={setState} />
      </div>
      <GenreItems genres={props.genres} state={state} store={store} setStore={setStore} mediaIds={mediaIds} />
    </section>
  );
}

