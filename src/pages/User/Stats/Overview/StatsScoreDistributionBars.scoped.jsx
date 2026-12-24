import { Button, ButtonGroup } from "@/components/ui/Button.scoped.jsx";
import { createEffect, createSignal, For, Match, Show, Switch } from "solid-js";
import { DraggableScrollContainerScoped2 } from "./DraggableScrollContainer.scoped.jsx";
import { numberCommas } from "@/utils/formatUtils.js";
import { setUserStatsScoreMetric, userStatsScoreMetric } from "@/state/globalState.js";
import "./StatsScoreDistributionBars.scoped.css";

export function StatsScoreDistributionBarsScoped(props) {
  const metric = () => {
    if (userStatsScoreMetric() === "progress") return props.type === "anime" ? "minutesWatched" : "chaptersRead";
    return userStatsScoreMetric();
  };
  const [max, setMax] = createSignal(0);

  createEffect(() => {
    const maxValue = props.data.reduce((acc, v) => Math.max(acc, v[metric()]), 0);
    setMax(maxValue);
  });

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
                  <Button choice aria-pressed={userStatsScoreMetric() === "progress"} onClick={() => setUserStatsScoreMetric("progress")}>Chapters Read</Button>
                </Match>
              </Switch>
            </ButtonGroup>
          </div>
        </div>
        <DraggableScrollContainerScoped2>
          <ol>
            <For each={props.data}>{stat => (
              <li>
                <p>{stat.score}</p>
                <div style={{height: `${stat[metric()] / max() * 85}%`}}></div>
                <p>
                  <Show when={metric() === "minutesWatched"} fallback={numberCommas(stat[metric()])}>
                    {numberCommas(Math.ceil(stat[metric()] / 60))}
                  </Show>
                </p>
              </li>
            )}</For>
          </ol>
        </DraggableScrollContainerScoped2>
      </section>
    </Show>
  );
}
