import { Button, ButtonGroup } from "@/components/ui/Button.scoped.jsx";
import { A } from "@solidjs/router";
import { createMemo, For, Match, Show, Switch } from "solid-js";
import { DraggableScrollContainerScoped } from "./DraggableScrollContainer.scoped.jsx";
import { numberCommas } from "@/utils/formatUtils.js";
import { setUserStatsScoreMetric, userStatsMangaUnit, userStatsScoreMetric } from "@/state/globalState.js";
import { statsListUrl } from "@/pages/User/Stats/statsListUrl.js";
import { scrollToSubNavigationOnOpen } from "@/hooks/createSubNavigationScroll";
import "./StatsScoreDistributionBars.scoped.css";

export function StatsScoreDistributionBarsScoped(props) {
  const metric = () => {
    if (userStatsScoreMetric() === "progress") return props.type === "anime" ? "minutesWatched" : userStatsMangaUnit();
    return userStatsScoreMetric();
  };
  // A click that ends a drag is prevented
  const openList = e => {
    if (!e.defaultPrevented) scrollToSubNavigationOnOpen(e.currentTarget.pathname);
  };
  const max = createMemo(() => props.data.reduce((acc, stat) => Math.max(acc, stat[metric()]), 0));

  return (
    <Show when={props.data.length}>
      <section>
        <div class="section-header">
          <h2>Score Distributions</h2>
          <div class="settings">
            <ButtonGroup scrollable label="Metric">
              <Button choice aria-pressed={userStatsScoreMetric() === "count"} onClick={() => setUserStatsScoreMetric("count")}>
                <Switch>
                  <Match when={props.type === "anime"}>Titles Watched</Match>
                  <Match when={props.type === "manga"}>Titles Read</Match>
                </Switch>
              </Button>
              <Switch>
                <Match when={props.type === "anime"}>
                  <Button choice aria-pressed={userStatsScoreMetric() === "progress"} onClick={() => setUserStatsScoreMetric("progress")}>Hours Watched</Button>
                </Match>
                <Match when={props.type === "manga"}>
                  <Button choice aria-pressed={userStatsScoreMetric() === "progress"} onClick={() => setUserStatsScoreMetric("progress")}>{userStatsMangaUnit() === "volumesRead" ? "Volumes Read" : "Chapters Read"}</Button>
                </Match>
              </Switch>
            </ButtonGroup>
          </div>
        </div>
        <DraggableScrollContainerScoped bars>
          <ol>
            <For each={props.data}>{stat => (
              <li>
                <A scoped noScroll draggable={false} class="bar-link" href={statsListUrl(props.source, { scoreRange: stat.score })} onClick={openList}>
                  <p>{stat.score}</p>
                  <div style={{height: `${stat[metric()] / (max() || 1) * 85}%`}}></div>
                  <p>
                    <Show when={metric() === "minutesWatched"} fallback={numberCommas(stat[metric()])}>
                      {numberCommas(Math.ceil(stat[metric()] / 60))}
                    </Show>
                  </p>
                </A>
              </li>
            )}</For>
          </ol>
        </DraggableScrollContainerScoped>
      </section>
    </Show>
  );
}
