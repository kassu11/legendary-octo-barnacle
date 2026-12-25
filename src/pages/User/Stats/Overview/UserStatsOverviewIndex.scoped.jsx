import { useParams } from "@solidjs/router";
import { capitalize, numberCommas } from "@/utils/formatUtils.js";
import { createEffect, createSignal, Match, onCleanup, Show, Switch } from "solid-js";
import { setUserStatsReleaseYearMetric, setUserStatsStartYearMetric, userStatsReleaseYearMetric, userStatsStartYearMetric } from "@/state/globalState.js";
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
import { LoaderCircle } from "@/components/LoaderCircle.scoped.jsx";
import { createPageLoading } from "@/state/pageHeight";

export function StatsMediaOverview() {
  const params = useParams();
  const { user } = useUser();

  const [userStatsData, setUserStatsData] = createSignal();
  const worker = new UserMediaStatsWorker();
  onCleanup(() => worker.terminate());

  const [userListLoading, setUserListLoading] = createSignal(false);
  const [statsCalculating, setStatsCalculating] = createSignal(false);
  createPageLoading(() => statsCalculating() || (userListLoading() && userStatsData()?.type !== params.type));
  const userListController = createCleanUpAbortController();
  let userListFetcher;
  worker.onmessage = ({ data }) => {
    if (data.cacheKey !== userListFetcher?.cacheKey) return;
    setUserStatsData(data);
    setStatsCalculating(false);
  };

  let previousUserName;
  createEffect(() => {
    const signal = userListController.abortAndRenew();
    const type = params.type;
    if (previousUserName !== user().name) setUserStatsData(undefined);
    previousUserName = user().name;
    userListFetcher = createAnilistFetcher(queries.anilistUserMediaList, { userName: user().name, type: type.toUpperCase() }, signal);

    sendAnilistFetcher(userListFetcher, {
      name: "Anilist user media page",
      sessionCache: false,
      onFetch: () => userListController.disable(),
      onStart: () => setUserListLoading(true),
      onStop: () => setUserListLoading(false),
      setValue: (res, { fetcher: f }) => {
        if (f.cacheKey !== userListFetcher.cacheKey) return;
        setStatsCalculating(true);
        worker.postMessage({ data: res.data.data.MediaListCollection, type, cacheKey: f.cacheKey });
      }
    });
  });

  return (
    <div class="overview-container" classList={{ loading: userStatsData()?.type !== params.type }}>
      <LoaderCircle scoped class="loader-circle" />
      <Show when={userStatsData()}>
        <StatsOverview type={userStatsData().type} stats={userStatsData().stats} />
      </Show>
    </div>
  );
}

function StatsOverview(props) {
  const planning = () => props.stats.statuses.find(list => list.status === "PLANNING");

  return (
    <div class="overview">
      <dl class="stats">
        <div class="stat">
          <dt>Total {capitalize(props.type)}</dt>
          <dd class="value">{numberCommas(props.stats.count || 0)}</dd>
        </div>
        <div class="stat">
          <Switch>
            <Match when={props.type === "anime"}>
              <dt>Episodes Watched</dt>
              <dd class="value">{numberCommas(props.stats.episodesWatched || 0)}</dd>
            </Match>
            <Match when={props.type === "manga"}>
              <dt>Chapters Read</dt>
              <dd class="value">{numberCommas(props.stats.chaptersRead || 0)}</dd>
            </Match>
          </Switch>
        </div>
        <div class="stat">
          <Switch>
            <Match when={props.type === "anime"}>
              <dt>Days Watched</dt>
              <dd class="value">{((props.stats.minutesWatched || 0) / 60 / 24).toFixed(1)}</dd>
            </Match>
            <Match when={props.type === "manga"}>
              <dt>Volumes Read</dt>
              <dd class="value">{numberCommas(props.stats.volumesRead || 0)}</dd>
            </Match>
          </Switch>
        </div>
        <div class="stat">
          <Switch>
            <Match when={props.type === "anime"}>
              <dt>Days Planned</dt>
              <dd class="value">{((planning()?.minutesWatched || 0) / 60 / 24).toFixed(1)}</dd>
            </Match>
            <Match when={props.type === "manga"}>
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
      <StatsScoreDistributionBarsScoped type={props.type} data={props.stats.scores}/>
      <StatsEpisodeCountBarsScoped type={props.type} heading={props.type === localizations.manga ? "Chapter Count" : "Episode Count"} data={props.stats.lengths}/>
      <StatsDistributionListsScoped type={props.type} formats={props.stats.formats} statuses={props.stats.statuses} countries={props.stats.countries} />
      <StatsYearLineChartsScoped type={props.type} heading="Release Year" listParam="year" sort={userStatsReleaseYearMetric()} setSort={setUserStatsReleaseYearMetric} data={props.stats.releaseYears}/>
      <StatsYearLineChartsScoped type={props.type} heading={props.type === localizations.manga ? "Read Year" : "Watch Year"} listParam="startedYear" sort={userStatsStartYearMetric()} setSort={setUserStatsStartYearMetric} data={props.stats.startYears}/>
    </div>
  );
}

