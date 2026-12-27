import { Button, ButtonGroup } from "@/components/ui/Button.scoped.jsx";
import { Match, Show, Switch } from "solid-js";
import { mangaUnitLabel } from "@/utils/userStatsUtils.js";

/**
 * @param {Object} props
 * @param {"chaptersRead" | "volumesRead"} [props.mangaUnit="chaptersRead"]
 * @param {boolean} [props.hideMeanScore]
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
          <Button choice aria-pressed={props.state === "progress"} onClick={() => props.setState("progress")}>{mangaUnitLabel(props.mangaUnit)} Read</Button>
        </Match>
      </Switch>
      <Show when={!props.hideMeanScore}>
        <Button choice aria-pressed={props.state === "meanScore"} onClick={() => props.setState("meanScore")}>Mean Score</Button>
      </Show>
      <Show when={props.planned}>
        <Button choice aria-pressed={props.state === "planned"} onClick={() => props.setState("planned")}>Planned</Button>
      </Show>
    </ButtonGroup>
  );
}
