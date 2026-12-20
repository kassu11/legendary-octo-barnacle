import { createEffect, createSignal, For, Show } from "solid-js";
import { DraggableScrollContainerScoped2 } from "./DraggableScrollContainer.scoped.jsx";
import { numberCommas } from "@/utils/formatUtils.js";
import { SortHeaderButtons } from "@/pages/User/Stats/SortHeaderButtons.scoped.jsx";
import "./StatsEpisodeCountBars.scoped.css";

export function StatsEpisodeCountBarsScoped(props) {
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
          <h2>{props.heading}</h2>
          <div class="settings">
            <SortHeaderButtons state={state()} setState={setState} />
          </div>
        </div>
        <DraggableScrollContainerScoped2>
          <ol>
            <For each={props.data}>{stat => (
              <li>
                <p class="length">{stat.length || "Unknown"}</p>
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
