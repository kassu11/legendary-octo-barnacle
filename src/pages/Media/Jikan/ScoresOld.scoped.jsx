import { Match, Show, Switch } from "solid-js";
import "./ScoresOld.scoped.css";
import { useMediaInfo } from "@/state/providers";
import { numberCommas } from "@/utils/formatUtils.js";

export function MediaPageScoresOld() {
  const { anilistData, jikanData } = useMediaInfo();

  return (
    <div class="scores">
      <div>
        <p class="label">Mean</p>
        <span>
          <Show when={anilistData()?.data.data.Media?.meanScore > 0} fallback="N/A">
            {((anilistData()?.data.data.Media?.meanScore || 0) / 10).toFixed(1)}
          </Show>
        </span>
      </div>
      <div>
        <p class="label">Average</p>
        <span>
          <Show when={anilistData()?.data.data.Media?.averageScore > 0} fallback="N/A">
            {((anilistData()?.data.data.Media?.averageScore || 0) / 10).toFixed(1)}
          </Show>
        </span>
      </div>
      <p class="anilist-users">
        <Show when={anilistData()?.data.data.Media?.stats?.scoreDistribution?.reduce((acc, v) => v.amount + acc, 0)} fallback="-">
          {numberCommas(anilistData()?.data.data.Media?.stats.scoreDistribution?.reduce((acc, v) => v.amount + acc, 0))}
        </Show>
        {" "}Users
      </p>
      <div>
        <p class="label">MAL</p>
        <span>
          <Switch fallback="N/A">
            <Match when={jikanData.loading}>...</Match>
            <Match when={jikanData()?.data.data.score > 0}>
              {((jikanData().data.data.score || 0)).toFixed(2)}
            </Match>
          </Switch>
        </span>
      </div>
      <p>
        <Show when={jikanData()?.data?.data.scored_by} fallback="-">
          {numberCommas(jikanData().data.data.scored_by)}
        </Show>
        {" "}Users
      </p>
    </div>
  )
}
