import { useParams } from "@solidjs/router";
import { createEffect, createSignal, onCleanup, Show } from "solid-js";
import { queries } from "@/api/api.js";
import { useUser } from "@/state/providers.js";
import { GenreItems } from "./GenreItems.scoped.jsx";
import { SortHeaderButtons } from "@/pages/User/Stats/SortHeaderButtons.scoped.jsx";
import { createAnilistFetcher, sendAnilistFetcher } from "@/api/fetcherUtils.js";
import { createCleanUpAbortController } from "@/utils/abortUtils.js";
import { LoaderCircle } from "@/components/LoaderCircle.scoped.jsx";
import UserMediaGenresWorker from "@/workers/user-media-genres.js?worker";
import "./UserStatsGenresIndex.scoped.css";

export function StatsMediaGenres() {
  const params = useParams();
  const { user } = useUser();

  const [userGenresData, setUserGenresData] = createSignal();
  const worker = new UserMediaGenresWorker();
  onCleanup(() => worker.terminate());

  const userListController = createCleanUpAbortController();
  let userListFetcher;
  worker.onmessage = ({ data }) => {
    if (data.cacheKey === userListFetcher?.cacheKey) setUserGenresData(data);
  };

  let previousUserName;
  createEffect(() => {
    const signal = userListController.abortAndRenew();
    const type = params.type;
    if (previousUserName !== user().name) setUserGenresData(undefined);
    previousUserName = user().name;
    userListFetcher = createAnilistFetcher(queries.anilistUserMediaList, { userName: user().name, type: type.toUpperCase() }, signal);

    sendAnilistFetcher(userListFetcher, {
      name: "Anilist user media page",
      sessionCache: false,
      onFetch: () => userListController.disable(),
      setValue: (res, { fetcher: f }) => {
        if (f.cacheKey !== userListFetcher.cacheKey) return;
        worker.postMessage({ data: res.data.data.MediaListCollection, type, cacheKey: f.cacheKey });
      }
    });
  });

  return (
    <div class="genres-container" classList={{ loading: userGenresData()?.type !== params.type }}>
      <LoaderCircle scoped class="loader-circle" />
      <Show when={userGenresData()}>
        <StatsGenres userName={user().name} type={userGenresData().type} maxScore={userGenresData().maxScore} started={userGenresData().started} planned={userGenresData().planned} />
      </Show>
    </div>
  );
}

function StatsGenres(props) {
  const [state, setState] = createSignal("count");
  const planned = () => state() === "planned";
  const metric = () => {
    if (state() === "meanScore") return "meanScore";
    if (state() === "minutesWatched" || state() === "chaptersRead") return props.type === "anime" ? "minutesWatched" : "chaptersRead";
    return "count";
  };
  const genreSet = () => planned() ? props.planned : props.started;
  const sortedGenres = () => genreSet().genres.toSorted((a, b) => b[metric()] - a[metric()] || a.genre.localeCompare(b.genre));

  return (
    <section class="genres">
      <div class="section-header">
        <h2>Genres</h2>
        <div class="settings">
          <SortHeaderButtons type={props.type} planned state={planned() ? "planned" : metric()} setState={setState} />
        </div>
      </div>
      <GenreItems type={props.type} userName={props.userName} genres={sortedGenres()} totals={genreSet().totals} metric={metric()} maxScore={props.maxScore} planned={planned()} />
    </section>
  );
}
