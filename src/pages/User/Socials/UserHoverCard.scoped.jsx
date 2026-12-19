import { Show } from "solid-js";
import { formatTimeToDate, numberCommas } from "@/utils/formatUtils.js";
import { authUserData } from "@/state/globalState.js";
import { ImageLoader } from "@/components/media/ImageLoader.scoped";
import "./UserHoverCard.scoped.css";

const formatMeanScore = score => score ? score.toFixed(1) : "-";

/**
 * @param {Object} props
 * @param {Object} props.user Anilist user
 * @param {string} [props.profileColor] CSS color of the users profile
 * @param {Function} [props.ref]
 */
export function UserHoverCard(props) {
  const isViewer = () => props.user.id === authUserData()?.data.id;

  return (
    <div data-scope-root style={{ "--user-profile-color": props.profileColor }} ref={props.ref}>
      <ImageLoader scoped class="image-loader" waitBeforeFade={300} fadeIn src={props.user.bannerImage} />
      <div class="header">
        <img class="avatar" src={props.user.avatar.large} alt="" />
        <div class="identity">
          <p class="name">{props.user.name}</p>
          <Show when={props.user.createdAt}>
            <p class="joined">Joined {formatTimeToDate(props.user.createdAt * 1000)}</p>
          </Show>
          <Show when={isViewer() || props.user.isFollower || props.user.isFollowing || props.user.donatorTier > 0}>
            <ul class="badges">
              <Show when={isViewer()}>
                <li class="badge">You</li>
              </Show>
              <Show when={!isViewer() && props.user.isFollower}>
                <li class="badge">Follows you</li>
              </Show>
              <Show when={!isViewer() && props.user.isFollowing}>
                <li class="badge">Following</li>
              </Show>
              <Show when={props.user.donatorTier > 0}>
                <li class="badge donator" classList={{ "tier-2": props.user.donatorTier === 2, "tier-3": props.user.donatorTier >= 3 }}>
                  {props.user.donatorBadge || "Donator"}
                </li>
              </Show>
            </ul>
          </Show>
        </div>
      </div>
      <Show when={props.user.statistics}>
        <dl class="stats">
          <div class="stat">
            <dt>Anime</dt>
            <dd>{numberCommas(props.user.statistics.anime.count)}</dd>
          </div>
          <div class="stat">
            <dt>Days watched</dt>
            <dd>{(props.user.statistics.anime.minutesWatched / 60 / 24).toFixed(1)}</dd>
          </div>
          <div class="stat">
            <dt>Anime mean</dt>
            <dd>{formatMeanScore(props.user.statistics.anime.meanScore)}</dd>
          </div>
          <div class="stat">
            <dt>Manga</dt>
            <dd>{numberCommas(props.user.statistics.manga.count)}</dd>
          </div>
          <div class="stat">
            <dt>Chapters read</dt>
            <dd>{numberCommas(props.user.statistics.manga.chaptersRead)}</dd>
          </div>
          <div class="stat">
            <dt>Manga mean</dt>
            <dd>{formatMeanScore(props.user.statistics.manga.meanScore)}</dd>
          </div>
        </dl>
      </Show>
    </div>
  );
}
