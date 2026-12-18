import { Match, Switch } from "solid-js";
import "./MediaStatistics.scoped.css";
import { numberCommas } from "@/utils/formatUtils.js";

export function MediaStatistics(props) {
  return (
    <dl data-scope-root class="media-statistics">
      <div class="stat">
        <dt>Total {props.type}</dt>
        <dd>{numberCommas(props.statistics.count)}</dd>
      </div>
      <Switch>
        <Match when={props.type === "anime"}>
          <div class="stat">
            <dt>Days watched</dt>
            <dd>{(props.statistics.minutesWatched / 60 / 24).toFixed(1)}</dd>
          </div>
          <div class="stat">
            <dt>Episodes watched</dt>
            <dd>{numberCommas(props.statistics.episodesWatched)}</dd>
          </div>
        </Match>
        <Match when={props.type === "manga"}>
          <div class="stat">
            <dt>Chapters read</dt>
            <dd>{numberCommas(props.statistics.chaptersRead)}</dd>
          </div>
          <div class="stat">
            <dt>Volumes read</dt>
            <dd>{numberCommas(props.statistics.volumesRead)}</dd>
          </div>
        </Match>
      </Switch>
      <div class="stat">
        <dt>Mean score</dt>
        <dd>{props.statistics.meanScore}</dd>
      </div>
    </dl>
  );
}
