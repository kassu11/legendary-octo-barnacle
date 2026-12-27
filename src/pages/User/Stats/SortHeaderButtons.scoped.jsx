import { Button, ButtonGroup } from "@/components/ui/Button.scoped.jsx";
import { Match, Show, Switch } from "solid-js";

/**
 * @param {Object} props
 * @param {"chaptersRead" | "volumesRead"} [props.mangaUnit="chaptersRead"]
 */
export function SortHeaderButtons(props) {
  return (
    <ButtonGroup scrollable label="Metric">
      <Button choice aria-pressed={props.state === "count"} onClick={() => props.setState("count")}>
        <Switch>
          <Match when={props.type === "anime"}>Titles Watched</Match>
          <Match when={props.type === "manga"}>Titles Read</Match>
        </Switch>
      </Button>
      <Switch>
        <Match when={props.type === "anime"}>
          <Button choice aria-pressed={props.state === "progress"} onClick={() => props.setState("progress")}>Hours Watched</Button>
        </Match>
        <Match when={props.type === "manga"}>
          <Button choice aria-pressed={props.state === "progress"} onClick={() => props.setState("progress")}>{props.mangaUnit === "volumesRead" ? "Volumes Read" : "Chapters Read"}</Button>
        </Match>
      </Switch>
      <Button choice aria-pressed={props.state === "meanScore"} onClick={() => props.setState("meanScore")}>Mean Score</Button>
      <Show when={props.planned}>
        <Button choice aria-pressed={props.state === "planned"} onClick={() => props.setState("planned")}>Planned</Button>
      </Show>
    </ButtonGroup>
  );
}
