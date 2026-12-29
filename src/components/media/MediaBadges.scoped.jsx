import { createMemo, Show, splitProps } from "solid-js";
import "./MediaBadges.scoped.css";
import { RepeatIcon, StarIcon } from "@/assets/icons.jsx";
import { AdvancedScoresButton } from "./AdvancedScoresButton.scoped.jsx";
import { EntryNotesButton } from "./EntryNotesButton.scoped.jsx";
import { formatMediaStatus } from "@/utils/formatUtils";

const maxScores = { POINT_100: 100, POINT_10_DECIMAL: 10, POINT_10: 10, POINT_5: 5, POINT_3: 3 };

/**
 * Small info badges for the media cover. Every badge is opt-in.
 * Clicks go through the badges to the card, except for the notes and advanced scores buttons.
 *
 * @param {Object} props
 * @param {Object} props.media Anilist media
 * @param {Object} [props.entry] Users media list entry
 * @param {boolean} [props.showAdult] 18+ badge for adult media
 * @param {boolean} [props.showRepeats] Rewatch / reread count
 * @param {boolean} [props.showNotes] Users notes, opens the notes on click
 * @param {boolean} [props.showAdvancedScores] Users advanced scores, shown on hover and opened on click. Hidden when none of them are scored
 * @param {boolean} [props.showScore] Global average score
 * @param {boolean} [props.showScoreDelta] Difference between the entry score and the global average score, use with entry
 * @param {string} [props.scoreFormat] Score format of the entry owner, defaults to POINT_10_DECIMAL
 * @param {boolean} [props.showHaltedStatus] Media release status when it is on hiatus or cancelled
 */
export function MediaBadges(props) {
  const [local, scoping] = splitProps(props, ["media", "entry", "showAdult", "showRepeats", "showNotes", "showAdvancedScores", "showScore", "showScoreDelta", "scoreFormat", "showHaltedStatus", "class"]);

  // Unscored advanced score categories are stored as 0
  const advancedScores = createMemo(() => local.showAdvancedScores ? Object.entries(local.entry?.advancedScores ?? {}).filter(([, score]) => score > 0) : []);

  const scoreDelta = () => {
    if (!local.showScoreDelta || !local.entry?.score || !local.media?.averageScore) {
      return null;
    }

    const delta = local.entry.score * 100 / (maxScores[local.scoreFormat] ?? 10) - local.media.averageScore;
    return Math.round(delta) / 10;
  };

  return (
    <div {...scoping} data-scope-root classList={{ "media-badges": !local.class, [local.class]: !!local.class }}>
      <Show when={local.showAdult && local.media?.isAdult}>
        <div class="badge adult">18+</div>
      </Show>
      <Show when={local.showHaltedStatus && (local.media?.status === "HIATUS" || local.media?.status === "CANCELLED")}>
        <div classList={{ badge: true, hiatus: local.media.status === "HIATUS", cancelled: local.media.status === "CANCELLED" }}>{formatMediaStatus(local.media.status)}</div>
      </Show>
      <Show when={local.showRepeats && local.entry?.repeat}>
        <div class="badge">
          {local.entry.repeat}
          <RepeatIcon scoped />
        </div>
      </Show>
      <Show when={local.showNotes && local.entry?.notes}>
        <EntryNotesButton scoped class="badge notes" notes={local.entry.notes} />
      </Show>
      <Show when={advancedScores().length}>
        <AdvancedScoresButton scoped class="badge advanced-scores" scores={advancedScores()} scoreFormat={local.scoreFormat} />
      </Show>
      <Show when={local.showScore && local.media?.averageScore}>
        <div class="badge score">
          <StarIcon scoped />
          {Number((local.media.averageScore / 10).toFixed(2))}
        </div>
      </Show>
      <Show when={scoreDelta() !== null}>
        <div classList={{ "badge": true, "score-delta": true, "positive": scoreDelta() > 0, "negative": scoreDelta() < 0 }}>
          {(scoreDelta() > 0 ? "+" : "") + scoreDelta()}
        </div>
      </Show>
    </div>
  );
}
