import { useParams } from "@solidjs/router";
import { createEffect, createSignal, For, Show } from "solid-js";
import "./ActivityIndex.scoped.css";
import { ActivityEditor } from "@/components/ActivityEditor.scoped.jsx";
import { ActivityCard } from "@/components/Activity.scoped.jsx";
import { ActivityReply } from "./ActivityReply.scoped.jsx";
import { createAnilistFetcher, sendAnilistFetcher } from "@/api/fetcherUtils.js";
import { queries } from "@/api/api.js";
import { createCleanUpAbortController } from "@/utils/abortUtils";
import { authedUserId, fetchLinkedEntries } from "@/state/globalState.js";
import { deleteFetcherValueFromStorage, setFetcherValueToStorage } from "@/utils/storageUtils.js";
import { createPageLoading } from "@/state/pageHeight";
import { setPageTitle } from "@/utils/setPageTitle";

export function ActivityPage() {
  const params = useParams();

  const [activityData, setActivityData] = createSignal(undefined, { equals: false });
  const [activityLoading, setActivityLoading] = createSignal(false);
  createPageLoading(() => activityLoading() && !activityData());
  const activityController = createCleanUpAbortController();
  let activityFetcher, activityResponse;
  createEffect(() => {
    const signal = activityController.abortAndRenew();

    activityFetcher = createAnilistFetcher(queries.anilistActivityById, { id: params.id }, signal);

    sendAnilistFetcher(activityFetcher, {
      name: "Anilist activity",
      onFetch: () => activityController.disable(),
      onStart: () => setActivityLoading(true),
      onStop: () => setActivityLoading(false),
      setValue: (res, { fetcher: f }) => {
        if (f.cacheKey !== activityFetcher.cacheKey) return;
        fetchLinkedEntries([res.data.data.Activity.text ?? res.data.data.Activity.message]);
        activityResponse = res;
        setActivityData(res.data.data.Activity);
      }
    });
  });

  const [repliesData, setRepliesData] = createSignal(undefined, { equals: false });
  const [repliesLoading, setRepliesLoading] = createSignal(false);
  createPageLoading(() => repliesLoading() && !repliesData());
  const repliesController = createCleanUpAbortController();
  let repliesFetcher, repliesResponse;
  createEffect(() => {
    const signal = repliesController.abortAndRenew();

    repliesFetcher = createAnilistFetcher(queries.anilistActivityRepliedById, { id: params.id, page: 1}, signal);

    sendAnilistFetcher(repliesFetcher, {
      name: "Anilist replies",
      onFetch: () => repliesController.disable(),
      onStart: () => setRepliesLoading(true),
      onStop: () => setRepliesLoading(false),
      setValue: (res, { fetcher: f }) => {
        if (f.cacheKey !== repliesFetcher.cacheKey) return;
        fetchLinkedEntries(res.data.data.Page.activityReplies.map(reply => reply.text));
        repliesResponse = res;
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

  const saveActivityCache = () => {
    activityResponse.data.data.Activity = activityData();
    setFetcherValueToStorage(activityResponse);
  };

  const saveRepliesCache = () => {
    repliesResponse.data.data.Page = repliesData();
    setFetcherValueToStorage(repliesResponse);
  };

  setPageTitle("Activity - LOB");

  return (
    <div class="activity-page">
      <h1>Activity</h1>
      <Show when={isDeleted()}>
        <p class="empty">This activity has been deleted</p>
      </Show>
      <Show when={activityData() && !isDeleted()}>
        <ActivityCard activity={activityData()} mutateCache={saveActivityCache} onDelete={setDeletedId} />
        <section class="replies">
          <h2>
            Replies
            <Show when={activityData().replyCount}>
              {" "}<span class="count">{activityData().replyCount}</span>
            </Show>
          </h2>
          <Show when={authedUserId()}>
            <ActivityEditor label="Write a reply" replyTo={activityData().id} onPublish={showPublishedReply} />
          </Show>
          <Show when={repliesData()}>
            <ol class="reply-list">
              <For each={repliesData().activityReplies} fallback={<li class="empty">No replies yet</li>}>{reply => (
                <li>
                  <ActivityReply reply={reply} mutateCache={saveRepliesCache} />
                </li>
              )}</For>
            </ol>
          </Show>
        </section>
      </Show>
    </div>
  );
}
