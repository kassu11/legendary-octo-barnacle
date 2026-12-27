import { A } from "@solidjs/router";
import { createMemo, Match, Show, splitProps, Switch } from "solid-js";
import { capitalize, formatTitleToUrl, mediaUrl } from "@/utils/formatUtils.js";
import { CommentIcon, EditIcon, HeartIcon, InfoIcon, PlayIcon, PlusIcon, TrashIcon, UserIcon } from "@/assets/icons.jsx";
import { CreatedAt } from "@/components/CreatedAt.jsx";
import { Link } from "@/components/ui/Link.scoped.jsx";
import { MediaCard } from "@/components/media/MediaCard.scoped.jsx";
import { MediaQuickActions } from "@/components/media/MediaQuickActions.scoped.jsx";
import { UserHoverCard } from "@/components/user/UserHoverCard.scoped.jsx";
import { createHover } from "@/hooks/createHover";
import { mediaEditNewerThan, setMediaPageAnilistData } from "@/state/globalState.js";
import "./NotificationCard.scoped.css";

const userUrl = user => "/user/" + user.name;
const staffUrl = staff => "/ani/staff/" + staff.id + "/" + formatTitleToUrl(staff.name.userPreferred);
const characterUrl = character => "/ani/character/" + character.id + "/" + formatTitleToUrl(character.name.userPreferred);
const threadUrl = (thread, commentId) => "https://anilist.co/forum/thread/" + thread.id + (commentId ? "/comment/" + commentId : "");
const submissionStatus = status => capitalize(status.replaceAll("_", " ").toLowerCase());

const categories = {
  AIRING: "airing",
  ACTIVITY_MESSAGE: "comment",
  ACTIVITY_MENTION: "comment",
  ACTIVITY_REPLY: "comment",
  ACTIVITY_REPLY_SUBSCRIBED: "comment",
  ACTIVITY_LIKE: "like",
  ACTIVITY_REPLY_LIKE: "like",
  THREAD_COMMENT_REPLY: "comment",
  THREAD_SUBSCRIBED: "comment",
  THREAD_COMMENT_MENTION: "comment",
  THREAD_LIKE: "like",
  THREAD_COMMENT_LIKE: "like",
  FOLLOWING: "follow",
  FOLLOW_REQUEST: "follow",
  FOLLOW_REQUEST_ACCEPTED: "follow",
  RELATED_MEDIA_ADDITION: "addition",
  MEDIA_DATA_CHANGE: "change",
  MEDIA_MERGE: "change",
  MEDIA_DELETION: "deletion",
  MEDIA_SUBMISSION_UPDATE: "submission",
  STAFF_SUBMISSION_UPDATE: "submission",
  CHARACTER_SUBMISSION_UPDATE: "submission",
};

/**
 * Row card for one AniList notification
 * @param {Object} props
 * @param {Object} props.notification AniList notification
 * @param {string} props.type Notification type, decides what the card renders
 * @param {boolean} [props.showTime] Time since the notification was created
 * @param {boolean} [props.pinned] Notification is pinned to the top of the list by AniList
 */
export function NotificationCard(props) {
  const [local, scoping] = splitProps(props, ["notification", "type", "showTime", "pinned", "class"]);
  const category = () => categories[local.type];

  // Image and the link that covers the whole card
  const target = createMemo(() => {
    const notification = local.notification;
    if (notification.media) return { href: mediaUrl(notification.media), media: notification.media };
    if (notification.staff) return { href: staffUrl(notification.staff), image: notification.staff.image.large };
    if (notification.character) return { href: characterUrl(notification.character), image: notification.character.image.large };
    if (!notification.user) return {};
    if (notification.activityId) return { href: "/activity/" + notification.activityId, image: notification.user.avatar.large, avatar: true };
    if (notification.thread) return { href: threadUrl(notification.thread, notification.commentId), external: true, image: notification.user.avatar.large, avatar: true };
    return { href: userUrl(notification.user), image: notification.user.avatar.large, avatar: true };
  });

  const preloadMedia = () => {
    if (target().media) setMediaPageAnilistData({ data: { data: { Media: target().media } } });
  };

  const mediaListEntry = () => {
    const edit = mediaEditNewerThan(target().media.id, props.notification.modified);
    return edit === undefined ? target().media.mediaListEntry : edit;
  };
  const hover = createHover({ keepOpenOnClick: true });

  return (
    <article {...scoping} data-scope-root data-category={category()} classList={{ "notification-card": !local.class, [local.class]: !!local.class, "pinned": local.pinned }} ref={hover.triggerRef}>
      <Switch>
        <Match when={target().external}>
          <a class="card-link" href={target().href} target="_blank" rel="noreferrer" aria-label="Open notification" />
        </Match>
        <Match when={target().href}>
          <A scoped class="card-link" href={target().href} aria-label="Open notification" onClick={preloadMedia} />
        </Match>
      </Switch>
      <span class="category-icon">
        <Switch>
          <Match when={category() === "airing"}><PlayIcon scoped /></Match>
          <Match when={category() === "like"}><HeartIcon scoped /></Match>
          <Match when={category() === "comment"}><CommentIcon scoped /></Match>
          <Match when={category() === "follow"}><UserIcon scoped /></Match>
          <Match when={category() === "addition"}><PlusIcon scoped /></Match>
          <Match when={category() === "change"}><EditIcon scoped /></Match>
          <Match when={category() === "deletion"}><TrashIcon scoped /></Match>
          <Match when><InfoIcon scoped /></Match>
        </Switch>
      </span>
      <div class="image-container" classList={{ avatar: target().avatar }}>
        <Switch fallback={<div class="image-placeholder" />}>
          <Match when={target().media}>
            <MediaCard media={target().media} modified={props.notification.modified} hideTitle hoverCard />
          </Match>
          <Match when={target().avatar}>
            <A scoped class="image-link" href={userUrl(local.notification.user)} aria-label={local.notification.user.name}>
              <img src={target().image} alt="" />
              <UserHoverCard user={local.notification.user} />
            </A>
          </Match>
          <Match when={target().image}>
            <img src={target().image} alt="" />
          </Match>
        </Switch>
      </div>
      <div class="content">
        <p class="text">
          <NotificationText notification={local.notification} type={local.type} />
        </p>
        <Switch>
          <Match when={local.type === "MEDIA_MERGE" || local.type === "MEDIA_DATA_CHANGE" || local.type === "MEDIA_DELETION"}>
            <Show when={local.notification.reason}>
              <p class="details">{local.notification.reason}</p>
            </Show>
          </Match>
          <Match when={category() === "submission"}>
            <Show when={local.notification.notes}>
              <p class="details">{local.notification.notes}</p>
            </Show>
          </Match>
        </Switch>
      </div>
      <Show when={local.showTime || local.pinned}>
        <div class="meta">
          <Show when={local.pinned}>
            <span class="pinned-label">Pinned</span>
          </Show>
          <Show when={local.showTime}>
            <CreatedAt scoped class="time" createdAt={local.notification.createdAt} />
          </Show>
        </div>
      </Show>
      <Show when={target().media && hover.isActionsOpen()}>
        <MediaQuickActions scoped class="quick-actions" horizontal media={target().media} mediaListEntry={mediaListEntry()} status={mediaListEntry()?.status} fetchListEntry />
      </Show>
    </article>
  );
}

function NotificationText(props) {
  const userLink = () => <strong class="strong"><Link href={userUrl(props.notification.user)}>{props.notification.user.name}<UserHoverCard user={props.notification.user} /></Link></strong>;
  const mediaLink = () => (
    <strong class="strong">
      <Link href={mediaUrl(props.notification.media)} onClick={() => setMediaPageAnilistData({ data: { data: { Media: props.notification.media } } })}>
        {props.notification.media.title.userPreferred}
      </Link>
    </strong>
  );

  return (
    <Switch fallback={<>Unsupported notification type "{props.type}"</>}>
      <Match when={props.type === "AIRING"}>
        {props.notification.contexts[0]}
        <strong class="strong">{props.notification.episode}</strong>
        {props.notification.contexts[1]}
        {mediaLink()}
        {props.notification.contexts[2]}
      </Match>
      <Match when={props.type === "RELATED_MEDIA_ADDITION" || props.type === "MEDIA_DATA_CHANGE"}>
        {mediaLink()}
        {props.notification.context}
      </Match>
      <Match when={props.type === "MEDIA_MERGE"}>
        <strong class="strong">{props.notification.deletedMediaTitles?.join(", ")}</strong>
        {props.notification.context}
        {mediaLink()}
      </Match>
      <Match when={props.type === "MEDIA_DELETION"}>
        <strong class="strong">{props.notification.deletedMediaTitle}</strong>
        {props.notification.context}
      </Match>
      <Match when={props.type === "MEDIA_SUBMISSION_UPDATE"}>
        Your submission for{" "}
        <Show when={props.notification.media} fallback={<strong class="strong">{props.notification.submittedTitle}</strong>}>
          {mediaLink()}
        </Show>
        {" "}was <strong class="strong">{submissionStatus(props.notification.status)}</strong>.
      </Match>
      <Match when={props.type === "STAFF_SUBMISSION_UPDATE"}>
        Your submission for{" "}
        <Show when={props.notification.staff} fallback="a staff member">
          <strong class="strong"><Link href={staffUrl(props.notification.staff)}>{props.notification.staff.name.userPreferred}</Link></strong>
        </Show>
        {" "}was <strong class="strong">{submissionStatus(props.notification.status)}</strong>.
      </Match>
      <Match when={props.type === "CHARACTER_SUBMISSION_UPDATE"}>
        Your submission for{" "}
        <Show when={props.notification.character} fallback="a character">
          <strong class="strong"><Link href={characterUrl(props.notification.character)}>{props.notification.character.name.userPreferred}</Link></strong>
        </Show>
        {" "}was <strong class="strong">{submissionStatus(props.notification.status)}</strong>.
      </Match>
      <Match when={!props.notification.user}>
        {props.notification.context}
      </Match>
      <Match when={props.notification.thread !== undefined}>
        {userLink()}
        {props.notification.context}
        <Show when={props.notification.thread}>
          <strong class="strong"><Link external href={threadUrl(props.notification.thread)}>{props.notification.thread.title}</Link></strong>
        </Show>
      </Match>
      <Match when>
        {userLink()}
        {props.notification.context}
      </Match>
    </Switch>
  );
}
