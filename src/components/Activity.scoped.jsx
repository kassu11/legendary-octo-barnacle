import { Button } from "@/components/ui/Button.scoped.jsx";
import { createHover, HoverPortal } from "@/hooks/createHover";
import { MediaHoverCard } from "./media/MediaHoverCard.scoped";
import { UserHoverCard } from "./user/UserHoverCard.scoped.jsx";
import { Switch, Show, Match, createSignal, mergeProps, For, createEffect, createMemo, on } from "solid-js";
import { Markdown, StrictMarkdown } from "./Markdown.scoped.jsx";
import "./Activity.scoped.css";
import { leadingAndTrailingDebounce } from "@/utils/scheduleUtils.js";
import { capitalize, mediaUrl } from "@/utils/formatUtils.js";
import { A } from "@solidjs/router";
import { Tooltip } from "./Tooltip.scoped";
import { queries } from "@/api/api.js";
import { asserts } from "@/utils/utils.js";
import { CreatedAt } from "./CreatedAt.jsx";
import { createAnilistFetcher, fetcherToFetch, sendAnilistFetcher } from "@/api/fetcherUtils.js";
import { addApplicationNotification } from "@/state/notifications";
import { createAbortController } from "@/utils/abortUtils.js";
import { addDeletedActivityId, authedUserId, setMediaPageAnilistData } from "@/state/globalState.js";
import { deleteFetcherValueFromStorage } from "@/utils/storageUtils.js";
import { ArrowRightIcon, CommentIcon, HeartIcon, TrashIcon } from "@/assets/icons.jsx";

function ActivityMediaLink(props) {
  const hover = createHover({ placements: ["right-start", "left-start", "bottom", "top"], offset: 12 });
  const preloadMedia = () => setMediaPageAnilistData({ data: { data: { Media: props.media } } });
  return (
    <>
      <Show when={props.cover} fallback={
        <A scoped class="media-title line-clamp" ref={hover.triggerRef} href={mediaUrl(props.media)} onClick={preloadMedia}>{props.media.title.userPreferred}</A>
      }>
        <A scoped class="cover-link" ref={hover.triggerRef} href={mediaUrl(props.media)} tabIndex={-1} onClick={preloadMedia}>
          <img class="cover" src={props.media.coverImage.large} alt="" />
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
    <A scoped class="profile-link" href={"/user/" + props.user.name}>
      <img class="avatar" src={props.user.avatar.large} alt="" />
      <span class="name">{props.user.name}</span>
      <UserHoverCard user={props.user} />
    </A>
  );
}

// AniList gives the list status as text like "watched episode", "plans to read" or "rewatched"
function listStatus(status) {
  if (status.startsWith("rewatched") || status.startsWith("reread")) return "REPEATING";
  if (status.startsWith("watched") || status.startsWith("read")) return "CURRENT";
  if (status.startsWith("plans")) return "PLANNING";
  if (status.startsWith("paused")) return "PAUSED";
  if (status.startsWith("dropped")) return "DROPPED";
  if (status.startsWith("completed")) return "COMPLETED";
}

export function ActivityCard(props) {
  props = mergeProps({ hideProfile: false }, props);
  const isList = () => props.activity.type === "ANIME_LIST" || props.activity.type === "MANGA_LIST";
  const isMessage = () => props.activity.type === "MESSAGE";

  return (
    <article data-scope-root class="activity-card" classList={{ list: isList(), "no-header": isList() && props.hideProfile }}>
      <Show when={isList()}>
        <ActivityMediaLink cover media={props.activity.media} />
      </Show>
      <div class="body">
        <Show when={!(isList() && props.hideProfile)}>
          <div class="header">
            <Switch>
              <Match when={isMessage()}>
                <ActivityProfile user={props.activity.messenger} />
                <Show when={!props.hideProfile && props.activity.user.name}>
                  <ArrowRightIcon scoped class="message-arrow" />
                  <ActivityProfile user={props.activity.user} />
                </Show>
              </Match>
              <Match when={!props.hideProfile}>
                <ActivityProfile user={props.activity.user} />
              </Match>
            </Switch>
            <Show when={props.activity.isPinned}>
              <span class="badge">Pinned</span>
            </Show>
            <Show when={props.activity.isPrivate}>
              <span class="badge private">Private</span>
            </Show>
          </div>
        </Show>
        <Switch>
          <Match when={isList()}>
            <p class="list-status">
              <span class="status" data-status={listStatus(props.activity.status)}>{capitalize(props.activity.status)}</span>
              <Show when={(props.activity.status.includes("episode") || props.activity.status.includes("chapter")) && props.activity.progress}>
                {" "}<span class="progress">{props.activity.progress}</span> of
              </Show>
            </p>
            <ActivityMediaLink media={props.activity.media} />
          </Match>
          <Match when={props.activity.type === "TEXT"}>
            <div class="content">
              <Show when={props.preview} fallback={<Markdown text={props.activity.text} />}>
                <StrictMarkdown text={props.activity.text} />
              </Show>
            </div>
          </Match>
          <Match when={isMessage()}>
            <div class="content">
              <Markdown text={props.activity.message} />
            </div>
          </Match>
        </Switch>
        <Show when={!props.preview}>
          <div class="footer">
            <CreatedAt scoped class="created-at" createdAt={props.activity.createdAt} />
            <div class="actions">
              <ActivityActions mutateCache={props.mutateCache} onDelete={props.onDelete} activity={props.activity} />
            </div>
          </div>
        </Show>
      </div>
    </article>
  );
}

const activityLikesController = createAbortController();
function ActivityActions(props) {
  const [isLiked, setIsLiked] = createSignal(props.activity.isLiked);
  const [likeCount, setLikeCount] = createSignal(props.activity.likeCount);
  const [showActivityLikeUserList, setShowActivityLikeUserList] = createSignal(false, { equals: false });

  const [activityLikesData, setActivityLikesData] = createSignal(undefined, { equals: false });
  const activityId = createMemo(() => props.activity.id);
  let activityLikesFetcher;
  createEffect(() => {
    const id = activityId();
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
  createEffect(on(() => props.activity, activity => {
    const hasUnsavedLike = isLiked() !== serverIsLiked;
    if (hasUnsavedLike) return;
    serverIsLiked = activity.isLiked;
    setIsLiked(activity.isLiked);
    setLikeCount(activity.likeCount);
  }, { defer: true }));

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
      <A scoped class="action" href={"/activity/" + props.activity.id} aria-label={"Replies " + props.activity.replyCount}>
        <CommentIcon scoped class="icon" />
        <Show when={props.activity.replyCount}>{props.activity.replyCount}</Show>
        <Tooltip placements={["bottom", "top"]}>Replies</Tooltip>
      </A>
      <button class="action like" aria-pressed={isLiked()} aria-label={"Likes " + likeCount()} onMouseEnter={() => likeCount() && setShowActivityLikeUserList(true)} onClick={() => {
        setIsLiked(liked => {
          asserts.assertTruthy(typeof liked === "boolean");
          const change = Number(!liked) * 2 - 1;
          setLikeCount(v => v + change);
          triggerLikeToggle(props.activity.id, !liked);
          return !liked;
        });
      }}>
        <HeartIcon scoped class="icon" />
        <Show when={likeCount()}>{likeCount()}</Show>
        <Show when={showActivityLikeUserList() && activityLikesData()?.likes.length}>
          <Tooltip placements={["left", "right", "bottom"]}>
            <ol class="activity-like-list">
              <For each={activityLikesData().likes}>{user => (
                <li>
                  <img src={user.avatar.large} alt="" />
                  {user.name}
                </li>
              )}</For>
            </ol>
          </Tooltip>
        </Show>
      </button>
      <DeleteActivityButton onDelete={props.onDelete} activity={props.activity} />
    </>
  );
}

function DeleteActivityButton(props) {
  const [deleting, setDeleting] = createSignal(false);
  let dialog;

  const canDelete = () => {
    const userId = authedUserId();
    return userId && (props.activity.user.id === userId || props.activity.messenger?.id === userId);
  };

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
    <Show when={props.onDelete && canDelete()}>
      <button class="action delete" aria-label="Delete activity" disabled={deleting()} onClick={() => dialog.showModal()}>
        <TrashIcon scoped class="icon" />
        <Tooltip placements={["bottom", "top"]}>Delete activity</Tooltip>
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
