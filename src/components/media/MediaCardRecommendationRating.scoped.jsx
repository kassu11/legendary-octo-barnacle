import { createSignal, Show } from "solid-js";
import "./MediaCardRecommendationRating.scoped.css";
import { createAnilistFetcher, fetcherToFetch } from "@/api/fetcherUtils";
import { queries } from "@/api/api";
import { token2 } from "@/state/globalState";
import { addApplicationNotification } from "@/state/notifications";
import { leadingAndTrailingDebounce } from "@/utils/scheduleUtils";
import { Tooltip } from "@/components/Tooltip.scoped";
import { ThumbDownIcon, ThumbUpIcon } from "@/assets/icons.jsx";
import { compactNumber } from "@/utils/formatUtils.js";

const ratingValue = userRating => {
  if (userRating === "RATE_UP") return 1;
  if (userRating === "RATE_DOWN") return -1;
  return 0;
};

/**
 * Recommendation rating at the bottom of a media card. Logged in users have like and dislike buttons
 * @param {Object} props
 * @param {Object} props.recommendation Anilist recommendation node with id, rating, userRating and mediaRecommendation
 * @param {number} [props.mediaId] AniList id of the media the recommendation was made for. Without it the rating has no buttons
 * @param {Function} [props.afterMutation] Called with the saved recommendation after the rating has been saved
 */
export function MediaCardRecommendationRating(props) {
  const [userRating, setUserRating] = createSignal(props.recommendation.userRating);
  const [rating, setRating] = createSignal(props.recommendation.rating);

  let savedUserRating = props.recommendation.userRating;
  const saveUserRating = leadingAndTrailingDebounce(async newUserRating => {
    if (newUserRating === savedUserRating) return;

    const fetcher = createAnilistFetcher(queries.anilistRateRecommendations, { rating: newUserRating, mediaId: props.mediaId, mediaRecommendationId: props.recommendation.mediaRecommendation.id }, AbortSignal.timeout(30_000));
    const res = await fetcherToFetch(fetcher);
    if (res.status !== 200) {
      addApplicationNotification({ type: "error", message: "Rating recommendation failed", duration: 30_000 });
      return;
    }

    savedUserRating = newUserRating;
    const json = await res.json();
    props.afterMutation?.(json.data.SaveRecommendation);
  }, 1000);

  const rate = clickedRating => {
    const previous = userRating();
    const next = previous === clickedRating ? "NO_RATING" : clickedRating;
    setRating(current => current - ratingValue(previous) + ratingValue(next));
    setUserRating(next);
    saveUserRating(next);
  };

  return (
    <div class="media-card-recommendation-rating">
      <Show when={token2() && props.mediaId}>
        <div class="buttons">
          <button class="rate-up" classList={{ active: userRating() === "RATE_UP" }} aria-label="Like recommendation" aria-pressed={userRating() === "RATE_UP"} onClick={() => rate("RATE_UP")}>
            <ThumbUpIcon scoped />
            <Tooltip placements={["bottom", "top"]}>Like recommendation</Tooltip>
          </button>
          <button class="rate-down" classList={{ active: userRating() === "RATE_DOWN" }} aria-label="Dislike recommendation" aria-pressed={userRating() === "RATE_DOWN"} onClick={() => rate("RATE_DOWN")}>
            <ThumbDownIcon scoped />
            <Tooltip placements={["bottom", "top"]}>Dislike recommendation</Tooltip>
          </button>
        </div>
      </Show>
      <span class="rating" classList={{ good: rating() > 0, average: rating() === 0 }}>
        <Show when={rating() > 0}>+</Show>
        {compactNumber(rating())}
      </span>
    </div>
  );
}
