import { Link } from "@/components/ui/Link.scoped.jsx";
import { useParams } from "@solidjs/router";
import {  createEffect, createSignal, For, Show, } from "solid-js";
import "./ActivityIndex.scoped.css";
import { ActivityEditor } from "@/components/ActivityEditor.scoped.jsx";
import { ActivityCard } from "@/components/Activity.scoped.jsx";
import { Markdown } from "@/components/Markdown.scoped.jsx";
import { CreatedAt } from "@/components/CreatedAt.jsx";
import { UserHoverCard } from "@/components/user/UserHoverCard.scoped.jsx";
import { createAnilistFetcher, sendAnilistFetcher } from "@/api/fetcherUtils.js";
import { queries } from "@/api/api.js";
import { createTimer } from "@/hooks/createTimer.js";
import { formatMSToString } from "@/utils/timeUtils.js";
import { createCleanUpAbortController } from "@/utils/abortUtils";
import { authedUserId, fetchLinkedEntries } from "@/state/globalState.js";
import { deleteFetcherValueFromStorage } from "@/utils/storageUtils.js";
import { createPageLoading } from "@/state/pageHeight";

export function ActivityPage() {
  const params = useParams();

  const [activityTime, startActivityTimer, stopActivityTimer] = createTimer();
  const [activityData, setActivityData] = createSignal(undefined, { equals: false });
  const [activityLoading, setActivityLoading] = createSignal(false);
  createPageLoading(() => activityLoading() && !activityData());
  const activityController = createCleanUpAbortController();
  let activityFetcher;
  createEffect(() => {
    const signal = activityController.abortAndRenew();

    activityFetcher = createAnilistFetcher(queries.anilistActivityById, { id: params.id }, signal);

    sendAnilistFetcher(activityFetcher, {
      name: "Anilist activity",
      onFetch: () => activityController.disable(),
      onStart: () => {
        startActivityTimer();
        setActivityLoading(true);
      },
      onStop: time => {
        stopActivityTimer(time);
        setActivityLoading(false);
      },
      setValue: (res, { fetcher: f }) => {
        if (f.cacheKey !== activityFetcher.cacheKey) return;
        fetchLinkedEntries([res.data.data.Activity.text ?? res.data.data.Activity.message]);
        setActivityData(res.data.data.Activity);
      }
    });
  });

  const [repliesTime, startRepliesTimer, stopRepliesTimer] = createTimer();
  const [repliesData, setRepliesData] = createSignal(undefined, { equals: false });
  const [repliesLoading, setRepliesLoading] = createSignal(false);
  createPageLoading(() => repliesLoading() && !repliesData());
  const repliesController = createCleanUpAbortController();
  let repliesFetcher;
  createEffect(() => {
    const signal = repliesController.abortAndRenew();

    repliesFetcher = createAnilistFetcher(queries.anilistActivityRepliedById, { id: params.id, page: 1}, signal);

    sendAnilistFetcher(repliesFetcher, {
      name: "Anilist replies",
      onFetch: () => repliesController.disable(),
      onStart: () => {
        startRepliesTimer();
        setRepliesLoading(true);
      },
      onStop: time => {
        stopRepliesTimer(time);
        setRepliesLoading(false);
      },
      setValue: (res, { fetcher: f }) => {
        if (f.cacheKey !== repliesFetcher.cacheKey) return;
        fetchLinkedEntries(res.data.data.Page.activityReplies.map(reply => reply.text));
        setRepliesData(res.data.data.Page);
      }
    });
  });

  const [deletedId, setDeletedId] = createSignal();
  const isDeleted = () => deletedId() === +params.id;

  const showPublishedReply = reply => {
    // The cached responses don't have the new reply
    const id = "" + reply.activityId;
    deleteFetcherValueFromStorage(createAnilistFetcher(queries.anilistActivityById, { id }));
    deleteFetcherValueFromStorage(createAnilistFetcher(queries.anilistActivityRepliedById, { id, page: 1 }));
    if (activityData()?.id !== reply.activityId) return;
    setActivityData(activity => ({ ...activity, replyCount: activity.replyCount + 1 }));
    if (repliesData()) setRepliesData(page => ({ ...page, activityReplies: [...page.activityReplies, reply] }));
  };

  document.title = "Activity - LOB";

  return (
    <div class="activity-page">
      {formatMSToString(activityTime())}
      <Show when={isDeleted()}>
        <p>This activity has been deleted</p>
      </Show>
      <Show when={activityData() && !isDeleted()}>
        <ActivityCard activity={activityData()} mutateCache={(e) => console.log("mutate", e)} onDelete={setDeletedId} />
        <Show when={authedUserId()}>
          <ActivityEditor label="Write a reply" replyTo={activityData().id} onPublish={showPublishedReply} />
        </Show>
      </Show>
      {formatMSToString(repliesTime())}
      <Show when={repliesData() && !isDeleted()}>
        <For each={repliesData().activityReplies}>{reply => (
          <div class="activity-message-card">
            <div class="header">
              <div class="message-card-profile-header">
                <img class="profile" src={reply.user.avatar.large} alt="Profile" />
                <Link href={"/user/" + reply.user.name}>
                  {reply.user.name}
                  <UserHoverCard user={reply.user} />
                </Link>
              </div>
              <CreatedAt createdAt={reply.createdAt} />
            </div>
            <div class="content">
              <Markdown text={reply.text} />
            </div>
          </div>
        )}</For>
      </Show>
    </div>
  )
}
