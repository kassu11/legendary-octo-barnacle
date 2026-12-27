import { batch, createEffect, createSignal, Match, on, Show, splitProps, Switch } from "solid-js";
import "./MediaCardFooter.scoped.css";
import Score from "@/components/media/Score.scoped.jsx";
import { createAnilistFetcher, fetcherToFetch } from "@/api/fetcherUtils";
import { queries } from "@/api/api";
import { addApplicationNotification } from "@/state/notifications";
import { storeGlobalEditedMedia } from "@/state/globalState";
import { leadingAndTrailingDebounce } from "@/utils/scheduleUtils";
import { PlusIcon } from "@/assets/icons.jsx";

/**
 * Users list progress and score for the bottom of the media cover.
 *
 * @param {Object} props
 * @param {Object} props.media Anilist media
 * @param {Object} props.entry Users media list entry
 * @param {boolean} [props.hideScore] Leaves the score out, showing only the progress
 * @param {boolean} [props.showTotal] Shows the episode, chapter or volume count of the media instead of the progress. Nothing is rendered when the count and the score are missing
 * @param {string} [props.scoreFormat] Score format of the entry owner, defaults to POINT_10_DECIMAL
 * @param {boolean} [props.progressIncrement] Makes the progress a button that increases it by one
 * @param {Function} [props.afterProgressMutation] Called with the saved list entry after the progress has been increased
 * @param {Function} [props.onProgressChange] Called with the progress key and new value right when the progress is increased, before it is saved
 */
export function MediaCardFooter(props) {
  const [local, scoping] = splitProps(props, ["media", "entry", "hideScore", "showTotal", "scoreFormat", "progressIncrement", "afterProgressMutation", "onProgressChange", "class"]);

  const total = () => local.media.type === "MANGA" ? (local.media.format === "NOVEL" ? local.media.volumes : local.media.chapters) : local.media.episodes;

  return (
    <Show when={!local.showTotal || total() || local.entry.score}>
      <div {...scoping} data-scope-root classList={{ "media-card-footer": !local.class, [local.class]: !!local.class }}>
        <p>
          <Switch>
            <Match when={local.media.type === "ANIME" && local.media.format === "MOVIE"}>
              <ProgressInfo {...local} label="Movie" progressKey="progress" maxProgressKey="episodes" />
            </Match>
            <Match when={local.media.type === "ANIME"}>
              <ProgressInfo {...local} label="Ep" progressKey="progress" maxProgressKey="episodes" />
            </Match>
            <Match when={local.media.type === "MANGA" && local.media.format === "NOVEL"}>
              <ProgressInfo {...local} label="Vol" progressKey="progressVolumes" maxProgressKey="volumes" />
            </Match>
            <Match when={local.media.type === "MANGA"}>
              <ProgressInfo {...local} label="Ch" progressKey="progress" maxProgressKey="chapters" />
            </Match>
          </Switch>
        </p>
        <Show when={!local.hideScore}>
          <Score highlight score={local.entry.score} format={local.scoreFormat || "POINT_10_DECIMAL"} />
        </Show>
      </div>
    </Show>
  );
}

function ProgressInfo(props) {
  const [count, setCount] = createSignal(props.entry[props.progressKey]);
  const max = () => props.media[props.maxProgressKey];
  let latestClickedProgress;

  createEffect(on(() => props.entry, entry => setCount(entry[props.progressKey]), { defer: true }));

  // Each progress key has its own debounce, so that chapter and volume clicks don't cancel each other
  const saveProgress = leadingAndTrailingDebounce(async progress => {
    const fetcher = createAnilistFetcher(queries.anilistMutateMedia, { mediaId: props.media.id, [props.progressKey]: progress }, AbortSignal.timeout(30_000));
    const res = await fetcherToFetch(fetcher);
    if (res.status !== 200) {
      addApplicationNotification({ type: "error", message: "Failed to save media changes", duration: 30_000 });
      return;
    }

    const json = await res.json();
    const entry = json.data.SaveMediaListEntry;
    // Clicks made while this request was running are saved by the next request, so an older response would rewind the count
    if (entry[props.progressKey] !== latestClickedProgress) {
      return;
    }

    batch(() => {
      storeGlobalEditedMedia(entry.mediaId, entry);
      props.afterProgressMutation?.(entry);
    });
  }, 250, 2);

  const canIncrement = () => props.progressIncrement && (max() === null || count() < max());
  const countText = () => (
    <>
      <Show when={props.label !== "Movie" || count() !== 1}> {count()}</Show>
      <Show when={count() < max()}>/{max()}</Show>
    </>
  );

  return (
    <Switch fallback={<span class="progress">{props.label}{countText()}</span>}>
      <Match when={props.showTotal}>
        <Show when={max()}>
          <span class="progress">{props.label}<Show when={props.label !== "Movie" || max() !== 1}> {max()}</Show></span>
        </Show>
      </Match>
      <Match when={canIncrement()}>
        <button
          class="progress increment"
          aria-label={`Increase progress, ${props.label} ${count()}`}
          onClick={e => {
            e.preventDefault();
            const progress = Math.min(max() || count() + 1, count() + 1);
            latestClickedProgress = progress;
            setCount(progress);
            props.onProgressChange?.(props.progressKey, progress);
            saveProgress(progress);
          }}
        >
          <span class="label">
            <span class="text">{props.label}</span>
            <PlusIcon scoped class="plus" />
          </span>
          {countText()}
        </button>
      </Match>
    </Switch>
  );
}
