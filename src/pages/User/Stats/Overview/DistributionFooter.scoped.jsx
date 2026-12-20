import { useParams } from "@solidjs/router";
import { Match, Show, Switch } from "solid-js";
import { numberCommas, plural } from "@/utils/formatUtils.js";
import "./DistributionFooter.scoped.css";

export function DistributionFooterScoped(props) {
  const params = useParams();

  return (
    <p class="time">
      <Switch>
        <Match when={params.type === "anime"}>
          <Show
            when={Math.floor(props.stats.minutesWatched / 60 / 24)}>{days => <>{numberCommas(days())} day{plural(days())} </>}</Show>
          <Show
            when={Math.floor(props.stats.minutesWatched / 60 % 24)}>{hours => <>{numberCommas(hours())} hour{plural(hours())} </>}</Show>
          <Show
            when={props.stats.minutesWatched < 60}>{props.stats.minutesWatched} minute{plural(props.stats.minutesWatched)}</Show>
        </Match>
        <Match when={params.type === "manga"}>
          <Show when={props.volumesRead !== undefined} fallback={<>Chapters Read {numberCommas(props.stats.chaptersRead)}</>}>
            Volumes Read {numberCommas(props.volumesRead)}
          </Show>
        </Match>
      </Switch>
    </p>
  );
}
