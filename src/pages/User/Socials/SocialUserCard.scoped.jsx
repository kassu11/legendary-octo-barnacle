import { A } from "@solidjs/router";
import { createSignal, Show } from "solid-js";
import { queries } from "@/api/api.js";
import { createAnilistFetcher, fetcherToFetch } from "@/api/fetcherUtils.js";
import { addApplicationNotification } from "@/state/notifications.js";
import { Tooltip } from "@/components/Tooltip.scoped.jsx";
import { CloseIcon } from "@/assets/icons.jsx";
import { profileColors } from "@/constants/profileColors.js";
import { UserHoverCard } from "@/components/user/UserHoverCard.scoped.jsx";
import { createHover } from "@/hooks/createHover.jsx";
import "./SocialUserCard.scoped.css";

/**
 * @param {Object} props
 * @param {Object} props.user Anilist user
 * @param {boolean} [props.unfollowButton] Button that unfollows the user, shown when hovering the card
 * @param {Function} [props.onUnfollow] Called after the user has been unfollowed
 */
export function SocialUserCard(props) {
  const [unfollowing, setUnfollowing] = createSignal(false);
  const hover = createHover({ keepOpenOnClick: true, ignoreStopPropagation: true });
  const profileColor = () => profileColors[props.user.options?.profileColor] || props.user.options?.profileColor;

  const unfollow = async e => {
    e.preventDefault();
    setUnfollowing(true);

    const fetcher = createAnilistFetcher(queries.anilistToggleFollow, { id: props.user.id }, AbortSignal.timeout(30_000));
    const res = await fetcherToFetch(fetcher);
    if (res?.status === 200) {
      const json = await res.json();
      // The mutation is a toggle, so only the response knows the new state
      if (!json.data.ToggleFollow.isFollowing) props.onUnfollow?.();
    } else {
      addApplicationNotification({ type: "error", message: "Unfollowing has failed", duration: 30_000 });
    }

    setUnfollowing(false);
  };

  return (
    <div data-scope-root ref={hover.triggerRef} classList={{ unfollowing: unfollowing(), "show-unfollow": hover.isActionsOpen() }} style={{ "--user-profile-color": profileColor() }}>
      <A scoped class="user-link" href={"/user/" + props.user.name}>
        <img class="avatar" src={props.user.avatar.large} alt="" loading="lazy" />
        <span class="name">{props.user.name}</span>
        <UserHoverCard user={props.user} />
      </A>
      <Show when={props.unfollowButton}>
        <button class="unfollow" aria-label={"Unfollow " + props.user.name} disabled={unfollowing()} onClick={unfollow}>
          <CloseIcon scoped />
          <Tooltip placements={["top", "bottom"]}>Unfollow</Tooltip>
        </button>
      </Show>
    </div>
  );
}
