import { A } from "@solidjs/router";
import { createMemo, For, Show } from "solid-js";
import { DraggableScrollContainerScoped } from "./DraggableScrollContainer.scoped.jsx";
import { numberCommas } from "@/utils/formatUtils.js";
import { SortHeaderButtons } from "@/pages/User/Stats/SortHeaderButtons.scoped.jsx";
import { setUserStatsLengthMetric, userStatsLengthMetric, userStatsMangaUnit } from "@/state/globalState.js";
import { statsListUrl } from "@/pages/User/Stats/statsListUrl.js";
import { scrollToSubNavigationOnOpen } from "@/hooks/createSubNavigationScroll";
import "./StatsEpisodeCountBars.scoped.css";

export function StatsEpisodeCountBarsScoped(props) {
  const metric = () => {
    if (userStatsLengthMetric() === "progress") return props.type === "anime" ? "minutesWatched" : userStatsMangaUnit();
    return userStatsLengthMetric();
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
          <h2>{props.heading}</h2>
          <div class="settings">
            <SortHeaderButtons type={props.type} mangaUnit={userStatsMangaUnit()} state={userStatsLengthMetric()} setState={setUserStatsLengthMetric} />
          </div>
        </div>
        <DraggableScrollContainerScoped bars>
          <ol>
            <For each={props.data}>{stat => (
              <li>
                <A scoped noScroll draggable={false} class="bar-link" href={statsListUrl(props.source, { length: stat.length })} onClick={openList}>
                  <p>{stat.length}</p>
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
