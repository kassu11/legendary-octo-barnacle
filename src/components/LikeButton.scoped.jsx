import { createEffect, createMemo, createSignal, For, on, Show } from "solid-js";
import { HeartIcon } from "@/assets/icons.jsx";
import { queries } from "@/api/api.js";
import { createAnilistFetcher, fetcherToFetch, sendAnilistFetcher } from "@/api/fetcherUtils.js";
import { token2 } from "@/state/globalState.js";
import { addApplicationNotification } from "@/state/notifications.js";
import { createAbortController } from "@/utils/abortUtils.js";
import { leadingAndTrailingDebounce } from "@/utils/scheduleUtils.js";
import { asserts } from "@/utils/utils.js";
import { Tooltip } from "./Tooltip.scoped.jsx";
import "./LikeButton.scoped.css";

const likesController = createAbortController();

/**
 * Like button with the like count. Hovering it shows the users who have liked the item. Only logged in users can like
 *
 * @param {Object} props
 * @param {{ id: number, isLiked: boolean, likeCount: number }} props.item Its like values are updated when the like is saved
 * @param {"ACTIVITY" | "ACTIVITY_REPLY"} props.type
 * @param {() => void} props.mutateCache Called after the item has been updated
 */
export function LikeButton(props) {
  const [isLiked, setIsLiked] = createSignal(props.item.isLiked);
  const [likeCount, setLikeCount] = createSignal(props.item.likeCount);
  const [showLikeUserList, setShowLikeUserList] = createSignal(false, { equals: false });

  const [likesData, setLikesData] = createSignal(undefined, { equals: false });
  const itemId = createMemo(() => props.item.id);
  let likesFetcher;
  createEffect(() => {
    const id = itemId();
    if (!id || !showLikeUserList()) return;

    const signal = likesController.abortAndRenew();

    likesFetcher = createAnilistFetcher(queries.anilistGetActivityLikes, { id, type: props.type }, signal);

    sendAnilistFetcher(likesFetcher, {
      name: "Anilist likes",
      onFetch: () => likesController.disable(),
      setValue: (res, { fetcher: f }) => {
        if (f.cacheKey === likesFetcher.cacheKey) setLikesData(res.data.data.Page);
      }
    });
  });

  let serverIsLiked = props.item.isLiked;
  createEffect(on(() => props.item, item => {
    const hasUnsavedLike = isLiked() !== serverIsLiked;
    if (hasUnsavedLike) return;
    serverIsLiked = item.isLiked;
    setIsLiked(item.isLiked);
    setLikeCount(item.likeCount);
  }, { defer: true }));

  const triggerLikeToggle = leadingAndTrailingDebounce(async (id, liked) => {
    if (liked !== serverIsLiked) {
      const fetcher = createAnilistFetcher(queries.anilistMutateToggleLike, { id, type: props.type }, AbortSignal.timeout(30_000));
      const res = await fetcherToFetch(fetcher);
      if (res?.status === 200) {
        const json = await res.json();
        props.item.likeCount = json.data.ToggleLike.likeCount;
        props.item.isLiked = json.data.ToggleLike.isLiked;
        props.mutateCache();
        // This only triggers if cache had old like data in which case we want to update the visuals
        if (serverIsLiked === json.data.ToggleLike.isLiked) {
          setLikeCount(json.data.ToggleLike.likeCount);
          setIsLiked(json.data.ToggleLike.isLiked);
        }
        serverIsLiked = liked;
      } else {
        addApplicationNotification({ type: "error", message: "Liking failed", duration: 30_000 });
      }
    }
  }, 500);

  return (
    <button data-scope-root class="like-button" aria-pressed={isLiked()} aria-disabled={!token2()} aria-label={"Likes " + likeCount()} onMouseEnter={() => likeCount() && setShowLikeUserList(true)} onClick={() => {
      if (!token2()) return;
      setIsLiked(liked => {
        asserts.assertTruthy(typeof liked === "boolean");
        const change = Number(!liked) * 2 - 1;
        setLikeCount(v => v + change);
        triggerLikeToggle(props.item.id, !liked);
        return !liked;
      });
    }}>
      <HeartIcon scoped class="icon" />
      <Show when={likeCount()}>{likeCount()}</Show>
      <Show when={showLikeUserList() && likesData()?.likes.length}>
        <Tooltip placements={["left", "right", "bottom"]}>
          <ol class="like-list">
            <For each={likesData().likes}>{user => (
              <li>
                <img src={user.avatar.large} alt="" />
                {user.name}
              </li>
            )}</For>
          </ol>
        </Tooltip>
      </Show>
    </button>
  );
}
