import { useParams } from "@solidjs/router";
import { numberCommas } from "@/utils/formatUtils.js";
import { createEffect, createSignal, Match, Show, Switch } from "solid-js";
import { useUser } from "@/state/providers.js";
import "./UserStatsOverviewIndex.scoped.css";
import { StatsDistributionListsScoped } from "./StatsDistributionLists.scoped.jsx";
import { StatsScoreDistributionBarsScoped } from "./StatsScoreDistributionBars.scoped.jsx";
import { StatsEpisodeCountBarsScoped } from "./StatsEpisodeCountBars.scoped.jsx";
import { StatsYearLineChartsScoped } from "./StatsYearLineCharts.scoped.jsx";
import { createAnilistFetcher, sendAnilistFetcher } from "@/api/fetcherUtils.js";
import { queries } from "@/api/api.js";
import { localizations } from "@/constants/constants.js";
import { createCleanUpAbortController } from "@/utils/abortUtils.js";

export function StatsMediaOverview() {
  const params = useParams();

  const [userStatsData, setUserStatsData] = createSignal(undefined, { equals: false });
  const userStatsController = createCleanUpAbortController();
  let userStatsFetcher;
  createEffect(() => {
    const signal = userStatsController.abortAndRenew();

    if (params.type === localizations.anime) userStatsFetcher = createAnilistFetcher(queries.anilistGetUserAnimeStats, { name: params.name }, signal);
    if (params.type === localizations.manga) userStatsFetcher = createAnilistFetcher(queries.anilistGetUserMangaStats, { name: params.name }, signal);

    sendAnilistFetcher(userStatsFetcher, {
      name: "Anilist user stats",
      onFetch: () => userStatsController.disable(),
      setValue: (res, { fetcher: f }) => {
        if (f.cacheKey === userStatsFetcher.cacheKey) setUserStatsData(res.data.data.User.statistics);
      }
    });
  });

  return (
    <Show when={userStatsData()}>
      <StatsOverview stats={userStatsData().anime || userStatsData().manga} />
    </Show>
  )
}

function StatsOverview(props) {
  const params = useParams();
  const { user } = useUser();
  const userStats = () => user().statistics[params.type];
  const planning = () => props.stats.statuses.find(list => list.status === "PLANNING");

  return (
    <div class="overview">
      <dl class="stats">
        <div class="stat">
          <dt>Total {params.type}</dt>
          <dd class="value">{numberCommas(userStats().count || 0)}</dd>
        </div>
        <div class="stat">
          <Switch>
            <Match when={params.type === "anime"}>
              <dt>Episodes watched</dt>
              <dd class="value">{numberCommas(userStats().episodesWatched || 0)}</dd>
            </Match>
            <Match when={params.type === "manga"}>
              <dt>Chapters read</dt>
              <dd class="value">{numberCommas(userStats().chaptersRead || 0)}</dd>
            </Match>
          </Switch>
        </div>
        <div class="stat">
          <Switch>
            <Match when={params.type === "anime"}>
              <dt>Days watched</dt>
              <dd class="value">{((userStats().minutesWatched || 0) / 60 / 24).toFixed(1)}</dd>
            </Match>
            <Match when={params.type === "manga"}>
              <dt>Volumes read</dt>
              <dd class="value">{numberCommas(userStats().volumesRead || 0)}</dd>
            </Match>
          </Switch>
        </div>
        <div class="stat">
          <Switch>
            <Match when={params.type === "anime"}>
              <dt>Days planned</dt>
              <dd class="value">{((planning()?.minutesWatched || 0) / 60 / 24).toFixed(1)}</dd>
            </Match>
            <Match when={params.type === "manga"}>
              <dt>Chapters planned</dt>
              <dd class="value">{numberCommas(planning()?.chaptersRead || 0)}</dd>
            </Match>
          </Switch>
        </div>
        <div class="stat">
          <dt>Mean score</dt>
          <dd class="value">{(userStats().meanScore || 0).toFixed(2)}</dd>
        </div>
        <div class="stat">
          <dt>Std. deviation</dt>
          <dd class="value">{(userStats().standardDeviation || 0).toFixed(1)}</dd>
        </div>
      </dl>
      <StatsScoreDistributionBarsScoped data={props.stats.scores.sort((a, b) => a.score - b.score)}/>
      <StatsEpisodeCountBarsScoped data={props.stats.lengths.sort((a, b) => (parseInt(a.length) || Infinity) - (parseInt(b.length) || Infinity))}/>
      <StatsDistributionListsScoped formats={props.stats.formats} statuses={props.stats.statuses} countries={props.stats.countries} />
      <StatsYearLineChartsScoped heading="Release year" data={props.stats.releaseYears.sort((a, b) => a.releaseYear - b.releaseYear)}/>
      <StatsYearLineChartsScoped heading="Watch year" data={props.stats.startYears.sort((a, b) => a.startYear - b.startYear)}/>
    </div>
  );
}

