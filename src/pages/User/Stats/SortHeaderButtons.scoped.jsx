import { Button, ButtonGroup } from "@/components/ui/Button.scoped.jsx";
import { useParams } from "@solidjs/router";
import { Match, Show, Switch } from "solid-js";

export function SortHeaderButtons(props) {
  const params = useParams();
  const type = () => props.type ?? params.type;
  return (
    <ButtonGroup scrollable label="Metric">
      <Button choice aria-pressed={props.state === "count"} onClick={() => props.setState("count")}>
        <Switch>
          <Match when={type() === "anime"}>Titles Watched</Match>
          <Match when={type() === "manga"}>Titles Read</Match>
        </Switch>
      </Button>
      <Switch>
        <Match when={type() === "anime"}>
          <Button choice aria-pressed={props.state === "minutesWatched"} onClick={() => props.setState("minutesWatched")}>Hours Watched</Button>
        </Match>
        <Match when={type() === "manga"}>
          <Button choice aria-pressed={props.state === "chaptersRead"} onClick={() => props.setState("chaptersRead")}>Chapters Read</Button>
        </Match>
      </Switch>
      <Button choice aria-pressed={props.state === "meanScore"} onClick={() => props.setState("meanScore")}>Mean Score</Button>
      <Show when={props.planned}>
        <Button choice aria-pressed={props.state === "planned"} onClick={() => props.setState("planned")}>Planned</Button>
      </Show>
    </ButtonGroup>
  );
}
