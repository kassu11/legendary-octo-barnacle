import { numberCommas } from "@/utils/formatUtils.js";
import { Match, Show, Switch } from "solid-js";
import "./GenresCardStats.scoped.css";

export function GenresCardStats(props) {
  return (
    <dl data-scope-root class="stats">
      <div class="stat">
        <dt>
          <Switch>
            <Match when={props.planned}>Titles Planned</Match>
            <Match when={props.type === "anime"}>Titles Watched</Match>
            <Match when={props.type === "manga"}>Titles Read</Match>
          </Switch>
        </dt>
        <dd class="value">
          {numberCommas(props.genre.count)}
          <span class="total">/{numberCommas(props.totalCount)}</span>
        </dd>
      </div>
      <Show when={!props.planned}>
        <div class="stat">
          <dt>Mean Score</dt>
          <dd class="value">{props.genre.meanScore ? props.genre.meanScore.toFixed(2) : "-"}</dd>
        </div>
      </Show>
      <div class="stat">
        <Switch>
          <Match when={props.type === "anime"}>
            <dt>{props.planned ? "Days Planned" : "Days Watched"}</dt>
            <dd class="value">{(props.genre.minutesWatched / 60 / 24).toFixed(1)}</dd>
          </Match>
          <Match when={props.type === "manga"}>
            <dt>{props.planned ? "Chapters Planned" : "Chapters Read"}</dt>
            <dd class="value">{numberCommas(props.genre.chaptersRead)}</dd>
          </Match>
        </Switch>
      </div>
    </dl>
  );
}
