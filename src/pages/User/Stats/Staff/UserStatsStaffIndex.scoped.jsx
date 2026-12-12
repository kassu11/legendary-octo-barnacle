import { Link } from "@/components/ui/Link.scoped.jsx";
import { A, useParams } from "@solidjs/router";
import { formatTitleToUrl, numberCommas, plural } from "@/utils/formatUtils.js";
import { createEffect, createSignal, For, Match, on, Show, Switch } from "solid-js";
import { createStore } from "solid-js/store";
import { queries } from "@/api/api.js";
import { localizations } from "@/constants/constants.js";
import { SortHeaderButtons } from "@/pages/User/Stats/SortHeaderButtons.scoped.jsx";
import "./UserStatsStaffIndex.scoped.css";
import { createTimer } from "@/hooks/createTimer.js";
import { formatMSToString } from "@/utils/timeUtils.js";
import { createAnilistFetcher, sendAnilistFetcher } from "@/api/fetcherUtils.js";
import { createCleanUpAbortController } from "@/utils/abortUtils.js";
import { GridReelAutoFill } from "@/components/ui/GridReelAutoFill.scoped.jsx";

export function StatsMediaStaff() {
  const params = useParams();

  const [userStatsTime, startUserStatsTimer, stopUserStatsTimer] = createTimer();
  const [userStatsData, setUserStatsData] = createSignal(undefined, { equals: false });
  const userStatsController = createCleanUpAbortController();
  let userStatsFetcher;
  createEffect(() => {
    const signal = userStatsController.abortAndRenew();

    const { type } = params;
    if (type === localizations.anime) userStatsFetcher = createAnilistFetcher(queries.anilistGetUserAnimeStaff, { name: params.name }, signal);
    if (type === localizations.manga) userStatsFetcher = createAnilistFetcher(queries.anilistGetUserMangaStaff, { name: params.name }, signal);

    sendAnilistFetcher(userStatsFetcher, {
      name: "Anilist user stats",
      onFetch: () => userStatsController.disable(),
      onStart: startUserStatsTimer,
      onStop: stopUserStatsTimer,
      setValue: (res, { fetcher: f }) => {
        if (f.cacheKey === userStatsFetcher.cacheKey) setUserStatsData(res.data.data.User.statistics[type].staff);
      }
    });
  });

  return (
    <>
      <p>{formatMSToString(userStatsTime())}</p>
      <Show when={userStatsData()}>
        <StatsStaff genres={userStatsData()} />
      </Show>
    </>
  )
}

function StatsStaff(props) {
  const params = useParams();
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
      <div class="flex-space-between">
        <h2>Staff</h2>
        <SortHeaderButtons state={state()} setState={setState} />
      </div>
      <ol class="grid-column-auto-fill staff">
        <For each={props.genres.sort((a, b) => b[state()] - a[state()] || a.staff.name.userPreferred.localeCompare(b.staff.name.userPreferred))}>{(genre, i) => (
          <li class="item">
            <div class="flex-space-between staff-name-wrapper">
              <h2>
                <Link href={"/ani/staff/" + genre.staff.id + "/" + formatTitleToUrl(genre.staff.name.userPreferred)}>
                  {genre.staff.name.userPreferred}
                </Link>
              </h2>
              <p class="ranking">#{i() + 1}</p>
            </div>
            <div class="inline-container">
              <div class="main-content">
                <img class="staff-cover" src={genre.staff.image.large} alt="Staff profile cover" />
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
                  <Cards store={store} setStore={setStore} mediaIds={genre.mediaIds} allMediaIds={mediaIds()} />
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
            props.setStore(m.id, m);
          });
        });
      }
    });
  });

  let fetchNewCards = false;
  createEffect(on(() => props.mediaIds, () => {
    fetchNewCards = true;
  }));

  return (
    <div class="inline-container">
      <GridReelAutoFill scoped class="grid-reel-auto-fill" onScroll={() => {
        if (!fetchNewCards) {
          return;
        }
        fetchNewCards = false;

        const set = new Set(props.mediaIds);
        const newFetchData = set.difference(props.allMediaIds);
        newFetchData.forEach(id => props.allMediaIds.add(id));
        setMediaIds(newFetchData);
      }}>
        <For each={props.mediaIds}>{mediaId => (
          <div>
            <A href={"/ani/" + params.type + "/" + mediaId + "/" + formatTitleToUrl(props.store[mediaId]?.title.userPreferred || "")}>
              <Show when={props.store[mediaId]} fallback={<div class="cover-image"> </div>}>
                <img class="cover-image" src={props.store[mediaId].coverImage.large} alt="Media cover" />
              </Show>
            </A>
          </div>
        )}</For>
      </GridReelAutoFill>
    </div>
  );
}
