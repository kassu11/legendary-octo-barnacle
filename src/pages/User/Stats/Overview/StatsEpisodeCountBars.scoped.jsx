import { createEffect, createSignal, For, Show } from "solid-js";
import { DraggableScrollContainerScoped2 } from "./DraggableScrollContainer.scoped.jsx";
import { numberCommas } from "@/utils/formatUtils.js";
import { SortHeaderButtons } from "@/pages/User/Stats/SortHeaderButtons.scoped.jsx";
import { setUserStatsLengthMetric, userStatsLengthMetric } from "@/state/globalState.js";
import "./StatsEpisodeCountBars.scoped.css";

export function StatsEpisodeCountBarsScoped(props) {
  const metric = () => {
    if (userStatsLengthMetric() === "progress") return props.type === "anime" ? "minutesWatched" : "chaptersRead";
    return userStatsLengthMetric();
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
          <h2>{props.heading}</h2>
          <div class="settings">
            <SortHeaderButtons type={props.type} state={userStatsLengthMetric()} setState={setUserStatsLengthMetric} />
          </div>
        </div>
        <DraggableScrollContainerScoped2>
          <ol>
            <For each={props.data}>{stat => (
              <li>
                <p class="length">{stat.length || "Unknown"}</p>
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
