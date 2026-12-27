import { A } from "@solidjs/router";
import { CreatedAt } from "@/components/CreatedAt.jsx";
import { LikeButton } from "@/components/LikeButton.scoped.jsx";
import { Markdown } from "@/components/Markdown.scoped.jsx";
import { UserHoverCard } from "@/components/user/UserHoverCard.scoped.jsx";
import "./ActivityReply.scoped.css";

export function ActivityReply(props) {
  return (
    <article data-scope-root class="activity-reply">
      <A scoped class="profile-link" href={"/user/" + props.reply.user.name}>
        <img class="avatar" src={props.reply.user.avatar.large} alt="" />
        <span class="name">{props.reply.user.name}</span>
        <UserHoverCard user={props.reply.user} />
      </A>
      <div class="content">
        <Markdown text={props.reply.text} />
      </div>
      <div class="footer">
        <CreatedAt scoped class="created-at" createdAt={props.reply.createdAt} />
        <LikeButton type="ACTIVITY_REPLY" item={props.reply} mutateCache={props.mutateCache} />
      </div>
    </article>
  );
}
