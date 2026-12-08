import { Match, Switch } from "solid-js";
import "./MediaStatistics.scoped.css";
import { numberCommas } from "@/utils/formatUtils.js";

export function MediaStatistics(props) {
  return (
    <div data-scope-root class="media-statistics">
      <div class="item">
        <p class="value">{numberCommas(props.statistics.count)}</p>
        <p>Total {props.type}</p>
      </div>
      <Switch>
        <Match when={props.type === "anime"}>
          <div class="item">
            <p class="value">{(props.statistics.minutesWatched / 60 / 24).toFixed(1)}</p>
            <p>Days watched</p>
          </div>
          <div class="item">
            <p class="value">{numberCommas(props.statistics.episodesWatched)}</p>
            <p>Episodes watched</p>
          </div>
        </Match>
        <Match when={props.type === "manga"}>
          <div class="item">
            <p class="value">{numberCommas(props.statistics.chaptersRead)}</p>
            <p>Chapters read</p>
          </div>
          <div class="item">
            <p class="value">{numberCommas(props.statistics.volumesRead)}</p>
            <p>Volumes read</p>
          </div>
        </Match>
      </Switch>
      <div class="item">
        <p class="value">{props.statistics.meanScore}</p>
        <p>Mean score</p>
      </div>
    </div>
  );
}
