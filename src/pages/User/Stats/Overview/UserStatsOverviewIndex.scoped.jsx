import { useParams, useSearchParams } from "@solidjs/router";
import { capitalize, numberCommas } from "@/utils/formatUtils.js";
import { createEffect, createMemo, createSignal, Match, onCleanup, Show, Switch, useContext } from "solid-js";
import { setUserStatsLengthMetric, setUserStatsReleaseYearMetric, setUserStatsScoreMetric, setUserStatsSeasonMetric, setUserStatsShowMore, setUserStatsStartYearMetric, userStatsIncludeRepeats, userStatsLengthMetric, userStatsMangaUnit, userStatsReleaseYearMetric, userStatsScoreMetric, userStatsSeasonMetric, userStatsShowMore, userStatsStartYearMetric } from "@/state/globalState.js";
import { useResponsive, useUser } from "@/state/providers.js";
import "./UserStatsOverviewIndex.scoped.css";
import { StatsDistributionListsScoped } from "./StatsDistributionLists.scoped.jsx";
import { StatsBarChart } from "./StatsBarChart.scoped.jsx";
import { StatsYearLineChartsScoped } from "./StatsYearLineCharts.scoped.jsx";
import { createAnilistFetcher, sendAnilistFetcher } from "@/api/fetcherUtils.js";
import { queries } from "@/api/api.js";
import UserMediaStatsWorker from "@/workers/user-media-stats.js?worker";
import { localizations } from "@/constants/constants.js";
import { createCleanUpAbortController } from "@/utils/abortUtils.js";
import { Tooltip } from "@/components/Tooltip.scoped.jsx";
import { LoaderCircle } from "@/components/LoaderCircle.scoped.jsx";
import { applyMediaListEdits } from "@/state/mediaListEdits.js";
import { createPageLoading } from "@/state/pageHeight";
import { createDelayedLoading } from "@/hooks/createDelayedLoading.js";
import { arrayUtils } from "@/utils/utils.js";
import { mangaUnitLabel, STATS_FILTER_PARAMS, statsUserColor } from "@/utils/userStatsUtils.js";
import { ChevronDownIcon } from "@/assets/icons.jsx";
import { Link } from "@/components/ui/Link.scoped.jsx";
import { scrollToSubNavigationOnOpen } from "@/hooks/createSubNavigationScroll";
import { StatsYearsContext } from "@/pages/User/Stats/StatsYearsContext.js";
import { statsListUrl } from "@/pages/User/Stats/statsListUrl.js";

export function StatsMediaOverview() {
  const params = useParams();
  const { user } = useUser();
  const { setStartedYears } = useContext(StatsYearsContext);
  const name = createMemo(() => user().name);

  const [searchParams] = useSearchParams();
  const [userListData, setUserListData] = createSignal();
  const [userStatsData, setUserStatsData] = createSignal();
  const worker = new UserMediaStatsWorker();
  onCleanup(() => worker.terminate());

  const [userListLoading, setUserListLoading] = createSignal(false);
  const [statsCalculating, setStatsCalculating] = createSignal(false);
  const statsOutdated = () => userStatsData()?.type !== params.type || userStatsData().userName.toLowerCase() !== params.name.toLowerCase();
  createPageLoading(() => statsCalculating() || (userListLoading() && statsOutdated()));
  const loaderVisible = createDelayedLoading(() => statsOutdated() && (!!userStatsData() || userListLoading() || statsCalculating()));
  const userListController = createCleanUpAbortController();
  let userListFetcher;
  worker.onmessage = ({ data }) => {
    if (data.cacheKey !== userListFetcher?.cacheKey) return;
    setUserStatsData(data);
    setStartedYears(data.startedYears);
    setStatsCalculating(false);
  };

  createEffect(() => {
    const signal = userListController.abortAndRenew();
    const type = params.type;
    const userName = name();
    const previousCacheKey = userListFetcher?.cacheKey;
    userListFetcher = createAnilistFetcher(queries.anilistUserMediaList, { userName, type: type.toUpperCase() }, signal);
    const fetcher = userListFetcher;
    if (previousCacheKey !== userListFetcher.cacheKey) {
      setUserListData(undefined);
      setStatsCalculating(false);
    }

    sendAnilistFetcher(userListFetcher, {
      name: "Anilist user media page",
      sessionCache: false,
      onFetch: () => userListController.disable(),
      onStart: () => setUserListLoading(true),
      onStop: () => {
        setUserListLoading(false);
        // The stats of the previous user are kept only until the list of this user is loaded or it fails to load
        if (fetcher === userListFetcher && !userListData()) setUserStatsData(undefined);
      },
      setValue: (res, { fetcher: f }) => {
        if (f.cacheKey !== userListFetcher.cacheKey) return;
        setUserListData({ collection: res.data.data.MediaListCollection, modified: res.modified, userName, userColor: statsUserColor(user()), type, cacheKey: f.cacheKey });
      }
    });
  });

  // The router creates new arrays for the params on every url change, and the string keeps a search from changing the filters
  const filtersJson = createMemo(() => JSON.stringify(Object.fromEntries(STATS_FILTER_PARAMS.map(name => [name, arrayUtils.wrapToArray(searchParams[name]).filter(Boolean)]))));
  const filters = createMemo(() => JSON.parse(filtersJson()));
  const editedListData = createMemo(() => {
    const data = userListData();
    return data && { ...data, collection: applyMediaListEdits(data.collection, data.modified, data.type) };
  });
  let sentCollection;
  createEffect(() => {
    if (!editedListData()) return;
    const { collection, ...request } = editedListData();
    const message = { ...request, filters: filters(), includeRepeats: userStatsIncludeRepeats() };
    if (collection !== sentCollection) message.data = sentCollection = collection;
    setStatsCalculating(true);
    worker.postMessage(message);
  });

  return (
    <div class="overview-container" classList={{ loading: loaderVisible() }} style={{ "--user-color": userStatsData()?.userColor }}>
      <LoaderCircle scoped class="loader-circle" />
      <Show when={userStatsData()}>
        <StatsOverview type={userStatsData().type} stats={userStatsData().stats} source={userStatsData()} />
      </Show>
    </div>
  );
}

function StatsOverview(props) {
  const { isMobilLarge } = useResponsive();
  const showExtraStats = () => !isMobilLarge() || userStatsShowMore();
  const planning = () => props.stats.statuses.find(list => list.status === "PLANNING");
  const days = minutes => ((minutes || 0) / 60 / 24).toFixed(1);

  return (
    <div class="overview">
      <dl class="stats" id="stats-numbers">
        <div class="stat">
          <dt>
            <Link noScroll href={statsListUrl(props.source)} onClick={e => scrollToSubNavigationOnOpen(e.currentTarget.pathname)}>Total {capitalize(props.type)}</Link>
          </dt>
          <dd class="value">{numberCommas(props.stats.count)}</dd>
        </div>
        <Switch>
          <Match when={props.type === "anime"}>
            <div class="stat">
              <dt>Episodes Watched</dt>
              <dd class="value">{numberCommas(props.stats.episodesWatched)}</dd>
            </div>
            <div class="stat">
              <dt>Days Watched</dt>
              <dd class="value">{days(props.stats.minutesWatched)}</dd>
            </div>
          </Match>
          <Match when={props.type === "manga"}>
            <div class="stat">
              <dt>Chapters Read</dt>
              <dd class="value">{numberCommas(props.stats.chaptersRead)}</dd>
            </div>
            <div class="stat">
              <dt>Volumes Read</dt>
              <dd class="value">{numberCommas(props.stats.volumesRead)}</dd>
            </div>
          </Match>
        </Switch>
        <Show when={showExtraStats()}>
          <div class="stat extra">
            <dt>
              <Link noScroll href={statsListUrl(props.source, { repeat: "true" })} onClick={e => scrollToSubNavigationOnOpen(e.currentTarget.pathname)}>
                {props.type === "anime" ? "Titles Rewatched" : "Titles Reread"}
              </Link>
            </dt>
            <dd class="value">{numberCommas(props.stats.repeatedCount)}</dd>
          </div>
          <div class="stat extra">
            <dt>{props.type === "anime" ? "Total Rewatches" : "Total Rereads"}</dt>
            <dd class="value">{numberCommas(props.stats.repeats)}</dd>
          </div>
          <div class="stat extra">
            <Switch>
              <Match when={props.type === "anime"}>
                <dt>Days Rewatched</dt>
                <dd class="value">{days(props.stats.repeatedMinutes)}</dd>
              </Match>
              <Match when={props.type === "manga"}>
                <dt>{mangaUnitLabel(userStatsMangaUnit())} Reread</dt>
                <dd class="value">{numberCommas(userStatsMangaUnit() === "volumesRead" ? props.stats.repeatedVolumes : props.stats.repeatedChapters)}</dd>
              </Match>
            </Switch>
          </div>
          <div class="stat extra">
            <dt>
              <Link noScroll href={statsListUrl(props.source, { score: "true" })} onClick={e => scrollToSubNavigationOnOpen(e.currentTarget.pathname)}>Titles Scored</Link>
            </dt>
            <dd class="value">{numberCommas(props.stats.scoredCount)}</dd>
          </div>
        </Show>
        <div class="stat">
          <dt>Mean Score</dt>
          <dd class="value">{props.stats.meanScore.toFixed(2)}</dd>
        </div>
        <div class="stat">
          <dt>Std. Deviation</dt>
          <dd class="value">{props.stats.standardDeviation.toFixed(1)}</dd>
        </div>
        <Show when={showExtraStats()}>
          <div class="stat extra">
            <dt>
              Score Delta
              <Tooltip placements={["top", "bottom"]}>Average difference between the user's scores and the average scores, out of 100</Tooltip>
            </dt>
            <dd class="value">{props.stats.scoreDelta > 0 ? "+" : ""}{props.stats.scoreDelta.toFixed(1)}</dd>
          </div>
          <div class="stat extra">
            <dt>
              <Link noScroll href={statsListUrl(props.source, { userStatus: "PLANNING" })} onClick={e => scrollToSubNavigationOnOpen(e.currentTarget.pathname)}>Titles Planned</Link>
            </dt>
            <dd class="value">{numberCommas(props.stats.plannedCount)}</dd>
          </div>
        </Show>
        <div class="stat">
          <Switch>
            <Match when={props.type === "anime"}>
              <dt>Days Planned</dt>
              <dd class="value">{days(planning()?.minutesWatched)}</dd>
            </Match>
            <Match when={props.type === "manga"}>
              <dt>{mangaUnitLabel(userStatsMangaUnit())} Planned</dt>
              <dd class="value">{numberCommas(planning()?.[userStatsMangaUnit()] || 0)}</dd>
            </Match>
          </Switch>
        </div>
      </dl>
      <Show when={isMobilLarge()}>
        <button class="more" classList={{ expanded: userStatsShowMore() }} aria-expanded={userStatsShowMore()} aria-controls="stats-numbers" onClick={() => setUserStatsShowMore(!userStatsShowMore())}>
          <ChevronDownIcon scoped class="chevron" />
          <Show when={userStatsShowMore()} fallback="More">Less</Show>
        </button>
      </Show>
      <StatsBarChart type={props.type} source={props.source} heading="Score Distributions" listParam="scoreRange" hideMeanScore sort={userStatsScoreMetric()} setSort={setUserStatsScoreMetric} data={props.stats.scores}/>
      <StatsBarChart type={props.type} source={props.source} heading={props.type === localizations.manga ? "Chapter Count" : "Episode Count"} listParam="length" sort={userStatsLengthMetric()} setSort={setUserStatsLengthMetric} data={props.stats.lengths}/>
      <StatsDistributionListsScoped type={props.type} source={props.source} formats={props.stats.formats} statuses={props.stats.statuses} countries={props.stats.countries} />
      <StatsYearLineChartsScoped type={props.type} source={props.source} heading="Release Year" listParam="year" sort={userStatsReleaseYearMetric()} setSort={setUserStatsReleaseYearMetric} data={props.stats.releaseYears}/>
      <Show when={props.type === "anime"}>
        <StatsYearLineChartsScoped type={props.type} source={props.source} heading="Release Season" listParam="seasonYear" sort={userStatsSeasonMetric()} setSort={setUserStatsSeasonMetric} data={props.stats.seasons}/>
      </Show>
      <StatsYearLineChartsScoped type={props.type} source={props.source} heading={props.type === localizations.manga ? "Read Year" : "Watch Year"} listParam="startedYear" sort={userStatsStartYearMetric()} setSort={setUserStatsStartYearMetric} data={props.stats.startYears}/>
    </div>
  );
}

