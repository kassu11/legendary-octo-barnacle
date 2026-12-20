import { Button, ButtonGroup } from "@/components/ui/Button.scoped.jsx";
import { useParams } from "@solidjs/router";
import { createEffect, createSignal, For, Match, Show, Switch } from "solid-js";
import { DraggableScrollContainerScoped2 } from "./DraggableScrollContainer.scoped.jsx";
import { numberCommas } from "@/utils/formatUtils.js";
import "./StatsScoreDistributionBars.scoped.css";

export function StatsScoreDistributionBarsScoped(props) {
  const params = useParams();
  const [state, setState] = createSignal("count");
  const [max, setMax] = createSignal(0);

  createEffect(() => {
    const maxValue = props.data.reduce((acc, v) => Math.max(acc, v[state()]), 0);
    setMax(maxValue);
  });

  return (
    <Show when={props.data.length}>
      <section>
        <div class="section-header">
          <h2>Score Distributions</h2>
          <div class="settings">
            <ButtonGroup scrollable label="Metric">
              <Button choice aria-pressed={state() === "count"} onClick={() => setState("count")}>
                <Switch>
                  <Match when={params.type === "anime"}>Titles Watched</Match>
                  <Match when={params.type === "manga"}>Titles Read</Match>
                </Switch>
              </Button>
              <Switch>
                <Match when={params.type === "anime"}>
                  <Button choice aria-pressed={state() === "minutesWatched"} onClick={() => setState("minutesWatched")}>Hours Watched</Button>
                </Match>
                <Match when={params.type === "manga"}>
                  <Button choice aria-pressed={state() === "chaptersRead"} onClick={() => setState("chaptersRead")}>Chapters Read</Button>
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
                <div style={{height: `${stat[state()] / max() * 85}%`}}></div>
                <p>
                  <Show when={state() === "minutesWatched"} fallback={numberCommas(stat[state()])}>
                    {numberCommas(Math.ceil(stat[state()] / 60))}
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
