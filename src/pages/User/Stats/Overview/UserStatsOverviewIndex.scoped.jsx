import { useParams } from "@solidjs/router";
import { capitalize, numberCommas } from "@/utils/formatUtils.js";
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

  const [novelVolumesReadData, setNovelVolumesReadData] = createSignal();
  const mangaListController = createCleanUpAbortController();
  let mangaListFetcher;
  createEffect(() => {
    const signal = mangaListController.abortAndRenew();
    const hasNovels = props.stats.formats.some(format => format.format === "NOVEL");
    setNovelVolumesReadData(undefined);
    if (params.type !== localizations.manga || !hasNovels) return;

    mangaListFetcher = createAnilistFetcher(queries.anilistUserMediaList, { userName: user().name, type: "MANGA" }, signal);
    sendAnilistFetcher(mangaListFetcher, {
      name: "Anilist user media page",
      sessionCache: false,
      onFetch: () => mangaListController.disable(),
      setValue: (res, { fetcher: f }) => {
        if (f.cacheKey !== mangaListFetcher.cacheKey) return;
        let volumesRead = 0;
        const countedMediaIds = new Set();
        for (const list of res.data.data.MediaListCollection.lists) {
          for (const entry of list.entries) {
            if (entry.media.format !== "NOVEL" || countedMediaIds.has(entry.media.id)) continue;
            countedMediaIds.add(entry.media.id);
            volumesRead += (entry.progressVolumes || 0) + (entry.repeat || 0) * (entry.media.volumes || entry.progressVolumes || 0);
          }
        }
        setNovelVolumesReadData(volumesRead);
      }
    });
  });

  return (
    <div class="overview">
      <dl class="stats">
        <div class="stat">
          <dt>Total {capitalize(params.type)}</dt>
          <dd class="value">{numberCommas(userStats().count || 0)}</dd>
        </div>
        <div class="stat">
          <Switch>
            <Match when={params.type === "anime"}>
              <dt>Episodes Watched</dt>
              <dd class="value">{numberCommas(userStats().episodesWatched || 0)}</dd>
            </Match>
            <Match when={params.type === "manga"}>
              <dt>Chapters Read</dt>
              <dd class="value">{numberCommas(userStats().chaptersRead || 0)}</dd>
            </Match>
          </Switch>
        </div>
        <div class="stat">
          <Switch>
            <Match when={params.type === "anime"}>
              <dt>Days Watched</dt>
              <dd class="value">{((userStats().minutesWatched || 0) / 60 / 24).toFixed(1)}</dd>
            </Match>
            <Match when={params.type === "manga"}>
              <dt>Volumes Read</dt>
              <dd class="value">{numberCommas(userStats().volumesRead || 0)}</dd>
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
          <dd class="value">{(userStats().meanScore || 0).toFixed(2)}</dd>
        </div>
        <div class="stat">
          <dt>Std. Deviation</dt>
          <dd class="value">{(userStats().standardDeviation || 0).toFixed(1)}</dd>
        </div>
      </dl>
      <StatsScoreDistributionBarsScoped data={props.stats.scores.sort((a, b) => a.score - b.score)}/>
      <StatsEpisodeCountBarsScoped heading={params.type === localizations.manga ? "Chapter Count" : "Episode Count"} data={props.stats.lengths.sort((a, b) => (parseInt(a.length) || Infinity) - (parseInt(b.length) || Infinity))}/>
      <StatsDistributionListsScoped formats={props.stats.formats} statuses={props.stats.statuses} countries={props.stats.countries} novelVolumesRead={novelVolumesReadData()} />
      <StatsYearLineChartsScoped heading="Release Year" listParam="year" data={props.stats.releaseYears.sort((a, b) => a.releaseYear - b.releaseYear)}/>
      <StatsYearLineChartsScoped heading={params.type === localizations.manga ? "Read Year" : "Watch Year"} listParam="startedYear" data={props.stats.startYears.sort((a, b) => a.startYear - b.startYear)}/>
    </div>
  );
}

