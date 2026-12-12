import { useParams } from "@solidjs/router";
import { Match, Switch } from "solid-js";

export function SortHeaderButtons(props) {
  const params = useParams();
  return (
    <div class="choice-group">
      <button aria-pressed={props.state === "count"} onClick={() => props.setState("count")}>
        <Switch>
          <Match when={params.type === "anime"}>Titles Watched</Match>
          <Match when={params.type === "manga"}>Titles read</Match>
        </Switch>
      </button>
      <Switch>
        <Match when={params.type === "anime"}>
          <button aria-pressed={props.state === "minutesWatched"} onClick={() => props.setState("minutesWatched")}>Hours Watched</button>
        </Match>
        <Match when={params.type === "manga"}>
          <button aria-pressed={props.state === "chaptersRead"} onClick={() => props.setState("chaptersRead")}>Chapters Read</button>
        </Match>
      </Switch>
      <button aria-pressed={props.state === "meanScore"} onClick={() => props.setState("meanScore")}>Mean Score</button>
    </div>
  );
}
