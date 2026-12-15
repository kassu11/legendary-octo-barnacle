import { batch, createEffect, createSignal, Match, on, Show, Switch } from "solid-js";
import { createAnilistFetcher, fetcherToFetch } from "@/api/fetcherUtils.js";
import { queries } from "@/api/api.js";
import { addApplicationNotification } from "@/state/notifications.js";
import { storeGlobalEditedMedia } from "@/state/globalState.js";
import { leadingAndTrailingDebounce } from "@/utils/scheduleUtils.js";
import { formatUsersMediaStatus, numberCommas } from "@/utils/formatUtils.js";
import { EditIcon, PlusIcon, RepeatIcon } from "@/assets/icons.jsx";
import { MediaStatusIcon } from "@/components/media/MediaStatusIcon.scoped.jsx";
import ScoreInput from "@/components/media/ScoreInput.scoped.jsx";
import { Tooltip } from "@/components/Tooltip.scoped.jsx";
import "./ListEntryQuickEdit.scoped.css";

/**
 * Viewers list status, progress and score of the media page media, with quick progress and score edits
 *
 * @param {Object} props
 * @param {Object} props.media Anilist media
 * @param {Object} [props.entry] Viewers list entry, only the add button is shown without it
 * @param {string} [props.scoreFormat] Viewers score format, defaults to POINT_10_DECIMAL
 * @param {() => void} props.onEdit Opens the full list entry editor
 * @param {(entry: Object) => void} [props.afterMutation] Called with the saved list entry after a quick edit
 * @param {boolean} [props.scoreOnly] Shows only the score, without the add, edit and progress buttons
 */
export function ListEntryQuickEdit(props) {
  return (
    <div class="list-entry-quick-edit">
      <Show when={props.entry?.status} fallback={
        <Show when={!props.scoreOnly}>
          <button class="add" onClick={() => props.onEdit()}>
            <PlusIcon scoped class="icon" />
            Add to list
          </button>
        </Show>
      }>
        <Show when={!props.scoreOnly}>
          <div class="floating">
            <Switch>
              <Match when={props.media.type === "ANIME" && props.media.format === "MOVIE"}>
                <ProgressIncrement {...props} label="Movie" repeatLabel="Rewatches" progressKey="progress" maxProgressKey="episodes" />
              </Match>
              <Match when={props.media.type === "ANIME"}>
                <ProgressIncrement {...props} label="Episodes" repeatLabel="Rewatches" progressKey="progress" maxProgressKey="episodes" />
              </Match>
              <Match when={props.media.format === "NOVEL"}>
                <ProgressIncrement {...props} label="Volumes" repeatLabel="Rereads" progressKey="progressVolumes" maxProgressKey="volumes" />
              </Match>
              <Match when={props.media.type === "MANGA"}>
                <ProgressIncrement {...props} label="Chapters" repeatLabel="Rereads" progressKey="progress" maxProgressKey="chapters" />
              </Match>
            </Switch>
            <button class="edit" data-status={props.entry.status} onClick={() => props.onEdit()}>
              <MediaStatusIcon status={props.entry.status} />
              <span class="status">{formatUsersMediaStatus(props.entry.status, props.media.type.toLowerCase())}</span>
              <EditIcon scoped class="icon" />
              <Tooltip placements={["bottom", "top"]}>Edit list entry</Tooltip>
            </button>
          </div>
        </Show>
        <QuickScore {...props} />
      </Show>
    </div>
  );
}

async function saveEntry(variables) {
  const fetcher = createAnilistFetcher(queries.anilistMutateMedia, variables, AbortSignal.timeout(30_000));
  const res = await fetcherToFetch(fetcher);
  if (res.status !== 200) {
    addApplicationNotification({ type: "error", message: "Failed to save media changes", duration: 30_000 });
    return;
  }

  const json = await res.json();
  return json.data.SaveMediaListEntry;
}

function ProgressIncrement(props) {
  const [count, setCount] = createSignal(props.entry[props.progressKey] ?? 0);
  const max = () => props.media[props.maxProgressKey];

  const saveProgress = leadingAndTrailingDebounce(async progress => {
    const entry = await saveEntry({ mediaId: props.media.id, [props.progressKey]: progress });
    // Newer clicks are still waiting to be saved, so this response would move the progress back
    if (!entry || saveProgress.bufferSize() > 0) return;
    batch(() => {
      props.afterMutation?.(entry);
      storeGlobalEditedMedia(entry.mediaId, entry);
    });
  }, 250, 2);

  createEffect(on(() => props.entry[props.progressKey], progress => {
    if (saveProgress.bufferSize() === 0) setCount(progress ?? 0);
  }, { defer: true }));

  const canIncrement = () => !max() || count() < max();
  const value = () => (
    <span class="value">
      {numberCommas(count())}
      <Show when={count() < max()}>
        <span class="max">/{numberCommas(max())}</span>
      </Show>
    </span>
  );

  return (
    <Show when={canIncrement()} fallback={
      <>
        <div class="tile progress">
          <span class="caption">{props.label}</span>
          {value()}
        </div>
        <RepeatIncrement {...props} label={props.repeatLabel} />
      </>
    }>
      <button
        class="tile progress increment"
        aria-label={`Increase progress, ${props.label} ${count()}`}
        onClick={() => {
          const progress = count() + 1;
          setCount(progress);
          saveProgress(progress);
        }}
      >
        <span class="caption">{props.label}</span>
        {value()}
        <PlusIcon scoped class="plus" />
        <Tooltip placements={["bottom", "top"]}>Increase progress</Tooltip>
      </button>
    </Show>
  );
}

function RepeatIncrement(props) {
  const [count, setCount] = createSignal(props.entry.repeat ?? 0);

  let saveTimeout;
  const saveRepeat = repeat => {
    clearTimeout(saveTimeout);
    saveTimeout = setTimeout(async () => {
      saveTimeout = undefined;
      const entry = await saveEntry({ mediaId: props.media.id, repeat });
      if (!entry || repeat !== count()) return;
      batch(() => {
        props.afterMutation?.(entry);
        storeGlobalEditedMedia(entry.mediaId, entry);
      });
    }, REPEAT_SAVE_DELAY);
  };

  createEffect(on(() => props.entry.repeat, repeat => {
    if (saveTimeout === undefined) setCount(repeat ?? 0);
  }, { defer: true }));

  return (
    <button
      class="tile repeat increment"
      aria-label={`Increase ${props.label.toLowerCase()}, ${count()}`}
      onClick={() => {
        const repeat = count() + 1;
        setCount(repeat);
        saveRepeat(repeat);
      }}
    >
      <span class="caption">{props.label}</span>
      <span class="value">
        <RepeatIcon scoped class="repeat-icon" />
        {numberCommas(count())}
      </span>
      <PlusIcon scoped class="plus" />
      <Tooltip placements={["bottom", "top"]}>Increase {props.label.toLowerCase()}</Tooltip>
    </button>
  );
}

function QuickScore(props) {
  const [score, setScore] = createSignal(props.entry.score ?? 0);

  let saveTimeout;
  const saveScore = newScore => {
    clearTimeout(saveTimeout);
    saveTimeout = setTimeout(async () => {
      saveTimeout = undefined;
      const entry = await saveEntry({ mediaId: props.media.id, score: newScore });
      if (!entry || newScore !== score()) return;
      batch(() => {
        props.afterMutation?.(entry);
        storeGlobalEditedMedia(entry.mediaId, entry);
      });
    }, SCORE_SAVE_DELAY);
  };

  createEffect(on(() => props.entry.score, entryScore => {
    if (saveTimeout === undefined) setScore(entryScore ?? 0);
  }, { defer: true }));

  return (
    <div class="tile score">
      <span class="caption" aria-hidden="true">Score</span>
      <ScoreInput
        scoped
        compact
        class="score-input"
        id="media-page-quick-score"
        aria-label="Score"
        format={props.scoreFormat || "POINT_10_DECIMAL"}
        value={score()}
        onChange={newScore => {
          if (newScore === score()) return;
          setScore(newScore);
          saveScore(newScore);
        }}
      />
    </div>
  );
}

const SCORE_SAVE_DELAY = 1000;
const REPEAT_SAVE_DELAY = 500;
