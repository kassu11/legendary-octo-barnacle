import { batch, createEffect, createMemo, createSignal, Match, on, onCleanup, Show, Switch } from "solid-js";
import { createAnilistFetcher, fetcherToFetch } from "@/api/fetcherUtils.js";
import { queries } from "@/api/api.js";
import { addApplicationNotification } from "@/state/notifications.js";
import { storeGlobalEditedMedia } from "@/state/globalState.js";
import { leadingAndTrailingDebounce } from "@/utils/scheduleUtils.js";
import { formatUsersMediaStatus, numberCommas } from "@/utils/formatUtils.js";
import { CheckIcon, EditIcon, MinusIcon, PlusIcon, RepeatIcon } from "@/assets/icons.jsx";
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
        {/* Hidden instead of removed, so the increases stay undoable after visiting a sub page */}
        <div class="floating" classList={{ hidden: props.scoreOnly }}>
          <Switch>
            <Match when={props.media.type === "ANIME" && props.media.format === "MOVIE"}>
              <ProgressIncrement {...props} label="Movie" shortLabel="Movie" repeatLabel="Rewatches" progressKey="progress" maxProgressKey="episodes" />
            </Match>
            <Match when={props.media.type === "ANIME"}>
              <ProgressIncrement {...props} label="Episodes" shortLabel="Ep" repeatLabel="Rewatches" progressKey="progress" maxProgressKey="episodes" />
            </Match>
            <Match when={props.media.format === "NOVEL"}>
              <ProgressIncrement {...props} label="Volumes" shortLabel="Vol" repeatLabel="Rereads" progressKey="progressVolumes" maxProgressKey="volumes" />
            </Match>
            <Match when={props.media.type === "MANGA"}>
              <ProgressIncrement {...props} label="Chapters" shortLabel="Ch" repeatLabel="Rereads" progressKey="progress" maxProgressKey="chapters" />
            </Match>
          </Switch>
          <button class="edit" data-status={props.entry.status} onClick={() => props.onEdit()}>
            <MediaStatusIcon status={props.entry.status} />
            <span class="status">{formatUsersMediaStatus(props.entry.status, props.media.type.toLowerCase())}</span>
            <EditIcon scoped class="icon" />
            <Tooltip placements={["bottom", "top"]}>Edit list entry</Tooltip>
          </button>
        </div>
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
  const [progress, setProgress] = createSignal(props.entry[props.progressKey] ?? 0);
  const [repeat, setRepeat] = createSignal(props.entry.repeat ?? 0);
  // "progress" or "repeat" for each increase made on this media, only these can be undone
  const [increases, setIncreases] = createSignal([]);
  const [change, setChange] = createSignal();
  const mediaId = createMemo(() => props.media.id);
  createEffect(on(mediaId, () => batch(() => {
    setIncreases([]);
    setChange(undefined);
  }), { defer: true }));
  const [saved, setSaved] = createSignal(false);
  const max = () => props.media[props.maxProgressKey];
  const canIncrement = () => !max() || progress() < max();

  let savedTimeout;
  onCleanup(() => clearTimeout(savedTimeout));
  const afterSave = entry => {
    batch(() => {
      storeGlobalEditedMedia(entry.mediaId, entry);
      props.afterMutation?.(entry);
      setSaved(true);
    });
    clearTimeout(savedTimeout);
    savedTimeout = setTimeout(() => setSaved(false), SAVED_FEEDBACK_DURATION);
  };

  const saveProgress = leadingAndTrailingDebounce(async value => {
    const entry = await saveEntry({ mediaId: props.media.id, [props.progressKey]: value });
    // Newer clicks are still waiting to be saved, so this response would move the progress back
    if (!entry || saveProgress.bufferSize() > 0) return;
    afterSave(entry);
  }, 250, 2);

  let repeatSaveTimeout;
  const saveRepeat = value => {
    clearTimeout(repeatSaveTimeout);
    repeatSaveTimeout = setTimeout(async () => {
      repeatSaveTimeout = undefined;
      const entry = await saveEntry({ mediaId: props.media.id, repeat: value });
      if (!entry || value !== repeat()) return;
      afterSave(entry);
    }, REPEAT_SAVE_DELAY);
  };

  const applyChange = (key, amount) => {
    batch(() => {
      setChange({ amount });
      setSaved(false);
      if (key === "repeat") setRepeat(value => value + amount);
      else setProgress(value => value + amount);
    });
    if (key === "repeat") saveRepeat(repeat());
    else saveProgress(progress());
  };

  const increase = key => {
    setIncreases(list => [...list, key]);
    applyChange(key, 1);
  };

  const undo = () => {
    const key = increases().at(-1);
    setIncreases(list => list.slice(0, -1));
    applyChange(key, -1);
  };

  createEffect(on(() => props.entry[props.progressKey], value => {
    if (saveProgress.bufferSize() === 0) setProgress(value ?? 0);
  }, { defer: true }));

  createEffect(on(() => props.entry.repeat, value => {
    if (repeatSaveTimeout === undefined) setRepeat(value ?? 0);
  }, { defer: true }));

  const value = () => (
    <span class="value">
      {numberCommas(progress())}
      <Show when={progress() < max()}>
        <span class="max">/{numberCommas(max())}</span>
      </Show>
    </span>
  );

  const incrementBadge = () => (
    <span class="badge" aria-hidden="true">
      <Show when={saved()} fallback={<PlusIcon scoped class="icon" />}>
        <CheckIcon scoped class="icon saved-icon" />
      </Show>
    </span>
  );

  const changeBubble = () => (
    <Show when={change()} keyed>{currentChange => (
      <span class="change" classList={{ negative: currentChange.amount < 0 }} aria-hidden="true" onAnimationEnd={() => setChange(undefined)}>
        {currentChange.amount > 0 ? "+" : "−"}{Math.abs(currentChange.amount)}
      </span>
    )}</Show>
  );

  const undoLabel = () => increases().at(-1) === "repeat"
    ? `Undo, ${props.repeatLabel.toLowerCase()} back to ${numberCommas(repeat() - 1)}`
    : `Undo, ${props.label.toLowerCase()} back to ${numberCommas(progress() - 1)}`;

  return (
    <>
      <Show when={increases().length > 0}>
        <button class="undo" aria-label={undoLabel()} onClick={undo}>
          <MinusIcon scoped class="icon" />
          <Tooltip placements={["top", "bottom"]}>Undo the last increase</Tooltip>
        </button>
      </Show>
      <Show when={canIncrement()} fallback={
        <>
          <div class="tile progress">
            <span class="caption">{props.label}</span>
            {value()}
          </div>
          <button
            class="tile repeat increment"
            classList={{ saved: saved() }}
            aria-label={`Increase ${props.repeatLabel.toLowerCase()}, ${repeat()}`}
            onClick={() => increase("repeat")}
          >
            <span class="caption">{props.repeatLabel}</span>
            <span class="value">
              <RepeatIcon scoped class="repeat-icon" />
              {numberCommas(repeat())}
            </span>
            {incrementBadge()}
            {changeBubble()}
            <Tooltip placements={["bottom", "top"]}>Increase {props.repeatLabel.toLowerCase()}</Tooltip>
          </button>
        </>
      }>
        <button
          class="tile progress increment"
          classList={{ saved: saved() }}
          aria-label={`Increase progress, ${props.label} ${progress()}`}
          onClick={() => increase("progress")}
        >
          <span class="caption">{props.label}</span>
          <span class="short-caption" aria-hidden="true">{props.shortLabel}</span>
          {value()}
          {incrementBadge()}
          {changeBubble()}
          <Tooltip placements={["bottom", "top"]}>Increase progress</Tooltip>
        </button>
      </Show>
    </>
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
        storeGlobalEditedMedia(entry.mediaId, entry);
        props.afterMutation?.(entry);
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
const SAVED_FEEDBACK_DURATION = 1500;
