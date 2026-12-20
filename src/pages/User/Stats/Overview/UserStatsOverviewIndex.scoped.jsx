import { useParams } from "@solidjs/router";
import { capitalize, numberCommas } from "@/utils/formatUtils.js";
import { createEffect, createSignal, Match, onCleanup, Show, Switch } from "solid-js";
import { useUser } from "@/state/providers.js";
import "./UserStatsOverviewIndex.scoped.css";
import { StatsDistributionListsScoped } from "./StatsDistributionLists.scoped.jsx";
import { StatsScoreDistributionBarsScoped } from "./StatsScoreDistributionBars.scoped.jsx";
import { StatsEpisodeCountBarsScoped } from "./StatsEpisodeCountBars.scoped.jsx";
import { StatsYearLineChartsScoped } from "./StatsYearLineCharts.scoped.jsx";
import { createAnilistFetcher, sendAnilistFetcher } from "@/api/fetcherUtils.js";
import { queries } from "@/api/api.js";
import UserMediaStatsWorker from "@/workers/user-media-stats.js?worker";
import { localizations } from "@/constants/constants.js";
import { createCleanUpAbortController } from "@/utils/abortUtils.js";

export function StatsMediaOverview() {
  const params = useParams();
  const { user } = useUser();

  const [userStatsData, setUserStatsData] = createSignal();
  const worker = new UserMediaStatsWorker();
  onCleanup(() => worker.terminate());

  const userListController = createCleanUpAbortController();
  let userListFetcher;
  worker.onmessage = ({ data }) => {
    if (data.cacheKey === userListFetcher?.cacheKey) setUserStatsData(data.stats);
  };

  createEffect(() => {
    const signal = userListController.abortAndRenew();
    const type = params.type;
    const previousCacheKey = userListFetcher?.cacheKey;
    userListFetcher = createAnilistFetcher(queries.anilistUserMediaList, { userName: user().name, type: type.toUpperCase() }, signal);
    if (previousCacheKey !== userListFetcher.cacheKey) setUserStatsData(undefined);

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
    <Show when={userStatsData()}>
      <StatsOverview stats={userStatsData()} />
    </Show>
  )
}

function StatsOverview(props) {
  const params = useParams();
  const planning = () => props.stats.statuses.find(list => list.status === "PLANNING");

  return (
    <div class="overview">
      <dl class="stats">
        <div class="stat">
          <dt>Total {capitalize(params.type)}</dt>
          <dd class="value">{numberCommas(props.stats.count || 0)}</dd>
        </div>
        <div class="stat">
          <Switch>
            <Match when={params.type === "anime"}>
              <dt>Episodes Watched</dt>
              <dd class="value">{numberCommas(props.stats.episodesWatched || 0)}</dd>
            </Match>
            <Match when={params.type === "manga"}>
              <dt>Chapters Read</dt>
              <dd class="value">{numberCommas(props.stats.chaptersRead || 0)}</dd>
            </Match>
          </Switch>
        </div>
        <div class="stat">
          <Switch>
            <Match when={params.type === "anime"}>
              <dt>Days Watched</dt>
              <dd class="value">{((props.stats.minutesWatched || 0) / 60 / 24).toFixed(1)}</dd>
            </Match>
            <Match when={params.type === "manga"}>
              <dt>Volumes Read</dt>
              <dd class="value">{numberCommas(props.stats.volumesRead || 0)}</dd>
            </Match>
          </Switch>
        </div>
        <div class="stat">
          <Switch>
            <Match when={params.type === "anime"}>
              <dt>Days Planned</dt>
              <dd class="value">{((planning()?.minutesWatched || 0) / 60 / 24).toFixed(1)}</dd>
            </Match>
            <Match when={params.type === "manga"}>
              <dt>Chapters Planned</dt>
              <dd class="value">{numberCommas(planning()?.chaptersRead || 0)}</dd>
            </Match>
          </Switch>
        </div>
        <div class="stat">
          <dt>Mean Score</dt>
          <dd class="value">{(props.stats.meanScore || 0).toFixed(2)}</dd>
        </div>
        <div class="stat">
          <dt>Std. Deviation</dt>
          <dd class="value">{(props.stats.standardDeviation || 0).toFixed(1)}</dd>
        </div>
      </dl>
      <StatsScoreDistributionBarsScoped data={props.stats.scores}/>
      <StatsEpisodeCountBarsScoped heading={params.type === localizations.manga ? "Chapter Count" : "Episode Count"} data={props.stats.lengths}/>
      <StatsDistributionListsScoped formats={props.stats.formats} statuses={props.stats.statuses} countries={props.stats.countries} />
      <StatsYearLineChartsScoped heading="Release Year" listParam="year" data={props.stats.releaseYears}/>
      <StatsYearLineChartsScoped heading={params.type === localizations.manga ? "Read Year" : "Watch Year"} listParam="startedYear" data={props.stats.startYears}/>
    </div>
  );
}

