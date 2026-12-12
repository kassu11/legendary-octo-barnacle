import { Link } from "@/components/ui/Link.scoped.jsx";
import { Button } from "@/components/ui/Button.scoped.jsx";
import { createHover, HoverPortal } from "@/hooks/createHover";
import { MediaHoverCard } from "./media/MediaHoverCard.scoped";
import { Switch, Show, Match, createSignal, mergeProps, For, createEffect } from "solid-js";
import { Markdown } from "./Markdown.scoped.jsx";
import "./Activity.scoped.css";
import { leadingAndTrailingDebounce } from "@/utils/scheduleUtils.js";
import { capitalize, mediaUrl } from "@/utils/formatUtils.js";
import { A } from "@solidjs/router";
import { Tooltip } from "./Tooltip.scoped";
import { Dynamic } from "solid-js/web"
import { queries } from "@/api/api.js";
import { asserts } from "@/utils/utils.js";
import { CreatedAt } from "./CreatedAt.jsx";
import { createAnilistFetcher, fetcherToFetch, sendAnilistFetcher } from "@/api/fetcherUtils.js";
import { addApplicationNotification } from "@/state/notifications";
import { createAbortController } from "@/utils/abortUtils.js";
import { addDeletedActivityId, authedUserId } from "@/state/globalState.js";
import { deleteFetcherValueFromStorage } from "@/utils/storageUtils.js";
import { TrashIcon } from "@/assets/icons.jsx";

function ActivityMediaLink(props) {
  const hover = createHover({ placements: ["right-start", "left-start", "bottom", "top"], offset: 12 });
  return (
    <>
      <Show when={props.cover} fallback={
        <Link ref={hover.triggerRef} href={mediaUrl(props.media)}>{props.media.title.userPreferred}</Link>
      }>
        <A scoped class="activity-media-link" ref={hover.triggerRef} href={mediaUrl(props.media)}>
          <img class="cover" src={props.media.coverImage.large} alt={props.media.title.userPreferred} />
        </A>
      </Show>
      <Show when={hover.isOpen()}>
        <HoverPortal>
          <MediaHoverCard media={props.media} ref={hover.floatingRef} />
        </HoverPortal>
      </Show>
    </>
  );
}

function ActivityProfile(props) {
  return (
    <div class="activity-profile-header">
      <A href={"/user/" + props.user.name}><img class="profile" src={props.user.avatar.large} alt={props.user.name} /></A>
      <Link href={"/user/" + props.user.name}>{props.user.name}</Link>
    </div>
  );
}

export function ActivityCard(props) {
  props = mergeProps({ hideProfile: false, small: false, wrapper: (p) => <div {...p} /> }, props);

  return (
    <Switch>
      <Match when={props.activity.type === "TEXT"}>
        <Dynamic scoped component={props.wrapper} class="activity-card-text">
          <div class="header">
            <ActivityProfile user={props.activity.user} />
            <CreatedAt scoped class="created-at" createdAt={props.activity.createdAt} />
          </div>
          <div class="content">
            <Markdown text={props.activity.text} />
          </div>
          <div class="footer">
            <Footer mutateCache={props.mutateCache} onDelete={props.onDelete} activity={props.activity}/>
          </div>
        </Dynamic>
      </Match>
      <Match when={props.activity.type === "ANIME_LIST" || props.activity.type === "MANGA_LIST"}>
        <Dynamic scoped component={props.wrapper} class="activity-card-media" classList={{small: props.small}}>
          <ActivityMediaLink cover media={props.activity.media} />
          <div class="main">
            <Show when={!props.hideProfile}>
              <ActivityProfile user={props.activity.user} />
            </Show>
            <p><MediaListTextContent {...props} /></p>
          </div>
          <div class="right">
            <CreatedAt scoped class="created-at" createdAt={props.activity.createdAt} />
            <Footer mutateCache={props.mutateCache} onDelete={props.onDelete} activity={props.activity}/>
          </div>
        </Dynamic>
      </Match>
      <Match when={props.activity.type === "MESSAGE"}>
        <Dynamic scoped component={props.wrapper}>message</Dynamic>
      </Match>
    </Switch>
  );
}

function MediaListTextContent(props) {
  return (
    <>
      {capitalize(props.activity.status)}{" "}
      <Show when={(props.activity.status.includes("episode") || props.activity.status.includes("chapter")) && props.activity.progress}>
        {props.activity.progress} of{" "}
      </Show>
      <ActivityMediaLink media={props.activity.media} />
    </>
  )
}

const activityLikesController = createAbortController();
function Footer(props) {
  const [isLiked, setIsLiked] = createSignal(props.activity.isLiked);
  const [likeCount, setLikeCount] = createSignal(props.activity.likeCount);
  const [showActivityLikeUserList, setShowActivityLikeUserList] = createSignal(false, { equals: false });

  const [activityLikesData, setActivityLikesData] = createSignal(undefined, { equals: false });
  let activityLikesFetcher;
  createEffect(() => {
    const { id } = props.activity;
    if (!id || !showActivityLikeUserList()) return;

    const signal = activityLikesController.abortAndRenew();

    activityLikesFetcher = createAnilistFetcher(queries.anilistGetActivityLikes, { id, type: "ACTIVITY" }, signal);

    sendAnilistFetcher(activityLikesFetcher, {
      name: "Anilist activity likes",
      onFetch: () => activityLikesController.disable(),
      setValue: (res, { fetcher: f }) => {
        if (f.cacheKey === activityLikesFetcher.cacheKey) setActivityLikesData(res.data.data.Page);
      }
    });
  });

  let serverIsLiked = props.activity.isLiked;
  const triggerLikeToggle = leadingAndTrailingDebounce(async (id, liked) => {
    if (liked !== serverIsLiked) {
      const fetcher = createAnilistFetcher(queries.anilistMutateToggleLike, { id, type: "ACTIVITY" }, AbortSignal.timeout(30_000));
      const res = await fetcherToFetch(fetcher);
      if (res.status === 200) {
        const json = await res.json();
        props.activity.likeCount = json.data.ToggleLike.likeCount;
        props.activity.isLiked = json.data.ToggleLike.isLiked;
        props.mutateCache(data => data);
        // This only triggers if cache had old like data in which case we want to update the visuals
        if (serverIsLiked === json.data.ToggleLike.isLiked) {
          setLikeCount(json.data.ToggleLike.likeCount);
          setIsLiked(json.data.ToggleLike.isLiked);
        }
        serverIsLiked = liked;
      } else {
        addApplicationNotification({ type: "error", message: "Liking activity failed", duration: 30_000 });
      }
    }
  }, 500);

  return (
    <>
      <button class="cp-activity-like" aria-pressed={isLiked()} classList={{active: isLiked()}} onMouseEnter={() => likeCount() && setShowActivityLikeUserList(true)} onClick={() => {
        setIsLiked(liked => {
          asserts.assertTruthy(typeof liked === "boolean");
          const change = Number(!liked) * 2 - 1;
          setLikeCount(v => v + change);
          triggerLikeToggle(props.activity.id, !liked);
          return !liked
        });
      }}>{isLiked() ? "Liked" : "Like"} {likeCount()}
        <Show when={showActivityLikeUserList() && activityLikesData()?.likes.length}>
          <Tooltip placements={["left", "right", "bottom"]}>
            <ol class="activity-like-list">
              <For each={activityLikesData().likes}>{user => (
                <li>
                  <img src={user.avatar.large} alt="Profile picture" />
                  {user.name}
                </li>
              )}</For>
            </ol>
          </Tooltip>
        </Show>
      </button>
      {/* <button>Reply {props.activity.replyCount}</button> */}
      <DeleteActivityButton onDelete={props.onDelete} activity={props.activity} />
    </>
  )
}

function DeleteActivityButton(props) {
  const [deleting, setDeleting] = createSignal(false);
  let dialog;

  const deleteActivity = async () => {
    const { activity, onDelete } = props;
    setDeleting(true);

    const fetcher = createAnilistFetcher(queries.anilistDeleteActivity, { id: activity.id }, AbortSignal.timeout(30_000));
    const res = await fetcherToFetch(fetcher).catch(() => null);
    const json = res?.status === 200 ? await res.json() : null;

    if (json?.data?.DeleteActivity?.deleted) {
      addDeletedActivityId(activity.id);
      // Route params are strings, so the id has to be a string here for the cache keys to match
      deleteFetcherValueFromStorage(createAnilistFetcher(queries.anilistActivityById, { id: "" + activity.id }));
      deleteFetcherValueFromStorage(createAnilistFetcher(queries.anilistActivityRepliedById, { id: "" + activity.id, page: 1 }));
      onDelete(activity.id);
    } else {
      setDeleting(false);
      addApplicationNotification({ type: "error", message: "Deleting activity failed", duration: 30_000 });
    }
  };

  return (
    <Show when={props.onDelete && props.activity.user.id === authedUserId()}>
      <button class="cp-activity-delete" aria-label="Delete activity" disabled={deleting()} onClick={() => dialog.showModal()}>
        <TrashIcon scoped />
        <Tooltip placements={["left", "right", "bottom"]}>Delete activity</Tooltip>
      </button>
      <dialog ref={elem => dialog = elem} class="activity-delete-dialog">
        <p>Are you sure you want to delete this activity?</p>
        <form method="dialog">
          <Button onClick={deleteActivity}>Delete</Button>
          <Button>Cancel</Button>
        </form>
      </dialog>
    </Show>
  );
}
